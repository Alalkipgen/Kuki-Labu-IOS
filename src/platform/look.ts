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

// A customized look (W-138) as inline declarations on <html>, over the style's rule, with the list
// and slider choices as data attributes; mirrored for the boot script, with the icon pack for the
// first render (W-139). The chosen font stays.
export const CUSTOM_LOOK_KEY = 'kl.look_custom';
export function applyCustomLook(css: string, list: string, slider: string, pack: string): void {
  const root = document.documentElement, style = root.style;
  for (const name of Array.from(style)) if (name !== '--kl-font') style.removeProperty(name);
  for (const part of css ? css.split(';') : []) {
    const at = part.indexOf(':');
    if (at > 0) style.setProperty(part.slice(0, at), part.slice(at + 1));
  }
  root.dataset.list = list;
  root.dataset.slider = slider;
  try {
    if (css || list !== 'ONE_PANEL' || slider !== 'SLIM_MINIMAL' || pack !== 'ROUNDED') localStorage.setItem(CUSTOM_LOOK_KEY, JSON.stringify({ css, list, slider, pack }));
    else localStorage.removeItem(CUSTOM_LOOK_KEY);
  } catch { /* The look still applies now. */ }
}
export function mirroredIconPack(): unknown {
  try { return JSON.parse(localStorage.getItem(CUSTOM_LOOK_KEY) || 'null')?.pack; } catch { return undefined; }
}
