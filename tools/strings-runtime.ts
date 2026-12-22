export type StringKey = keyof typeof strings;
type Argument = string | number;

function format(template: string, args: Argument[]): string {
  let next = 0;
  return template.replace(/%(?:(\d+)\$)?([sd%])/g, (_whole, position: string | undefined, kind: string) => {
    if (kind === '%') return '%';
    const value = args[position ? Number(position) - 1 : next++];
    if (value === undefined || (kind === 'd' && (typeof value !== 'number' || !Number.isInteger(value)))) {
      throw new Error('Invalid string format argument');
    }
    return String(value);
  });
}

export function formatString(key: StringKey, ...args: Argument[]): string {
  const value = strings[key];
  if (typeof value !== 'string') throw new Error('Expected a string resource');
  return format(value, args);
}

export function formatPlural(key: StringKey, count: number, ...args: Argument[]): string {
  const value = strings[key];
  if (typeof value === 'string') throw new Error('Expected a plural resource');
  const forms = value as Record<string, string>;
  const form = new Intl.PluralRules('en').select(count);
  return format(forms[form] ?? forms.other, args.length ? args : [count]);
}
