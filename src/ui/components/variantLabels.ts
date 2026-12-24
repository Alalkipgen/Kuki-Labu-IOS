// The Customizer's names for Android's variant options (strings/web.xml, W-138).
import { strings } from '../../strings.gen.ts';

const named = (key: string): string => {
  const value = (strings as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : '';
};
export const optionLabel = (group: string, value: string): string => named(`web_${group}_${value.toLowerCase()}`) || value;
export const optionSubtitle = (group: string, value: string): string => named(`web_${group}_${value.toLowerCase()}_subtitle`);
// A list number in its badge style (HymnNumberBadge) and the top bar number (TopBarNumber).
const two = (n: number): string => String(n).padStart(2, '0');
export const badgeNumber = (kind: string | null, n: number): string => (kind === 'MONOSPACE_TAG' ? `[${two(n)}]` : kind === 'TYPO_ONLY' ? two(n) : String(n));
export const topNumber = (kind: string, n: number): string => (kind === 'SWISS_MONO' ? `[ ${two(n)} ]` : kind === 'MINIMAL_SLASH' ? two(n) : String(n));
