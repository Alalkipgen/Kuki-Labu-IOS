// The themes plugin, apart from vite.config.ts so Vitest loads it without the font builder: the 20
// styles as CSS, generated from the tokens at build time, and the specs a customized look is drawn
// from at run time (W-138).
import type { Plugin } from 'vite';
import { runtimeSpecs, themeCss } from './src/theme/css.ts';

const virtual: Record<string, () => string> = { 'virtual:kl-themes.css': themeCss, 'virtual:kl-specs': runtimeSpecs };
export const themes: Plugin = {
  name: 'kl-themes',
  resolveId: (id) => (id in virtual ? id : undefined),
  load: (id) => virtual[id]?.(),
};
