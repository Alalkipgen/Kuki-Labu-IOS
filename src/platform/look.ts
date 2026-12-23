// The look on <html>: data-style picks the style's CSS rule (an unknown name falls back to :root),
// and localStorage mirrors it for the next first paint (index.html boot script; W-123).
import { LOOK_STORAGE_KEYS } from '../theme/tokens.ts';

export function applyLook(style: string | null, theme: string | null): void {
  const root = document.documentElement;
  root.dataset.style = style || 'LIQUID_GLASS';
  root.dataset.theme = theme || 'SYSTEM';
  try {
    localStorage.setItem(LOOK_STORAGE_KEYS.style, root.dataset.style);
    localStorage.setItem(LOOK_STORAGE_KEYS.theme, root.dataset.theme);
  } catch { /* Private browsing may refuse storage; the look still applies now. */ }
}
