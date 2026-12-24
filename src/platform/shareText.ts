// Plain text to the system share sheet (Android's ACTION_SEND chooser). Called straight from the
// tap so iOS keeps the user activation it needs; a dismissed sheet is not an error.
export type TextShare = 'shared' | 'cancelled' | 'unsupported';

export async function shareText(text: string, share: Navigator['share'] | undefined = globalThis.navigator?.share?.bind(globalThis.navigator)): Promise<TextShare> {
  if (typeof share !== 'function') return 'unsupported';
  try { await share({ text }); return 'shared'; }
  catch (error) { if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'; throw error; }
}
