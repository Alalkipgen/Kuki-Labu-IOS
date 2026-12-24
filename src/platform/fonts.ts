// Reading fonts in the document (docs/DESIGN.md §4): a chosen preset's four weights become one
// family, put before Inter through --kl-font. Inter is the stylesheet's own default.
import { FONT_WEIGHTS, type FontPreset } from '../models/fonts.ts';

const family = (preset: FontPreset): string => `kl_${preset.toLowerCase()}`;

export function createFontLoader(read: (name: string) => Promise<ArrayBuffer>) {
  const added = new Set<FontPreset>();
  // Applies nothing until all four weights are in, so a failure leaves the current font alone.
  return async (preset: FontPreset, progress: (done: number) => void): Promise<void> => {
    if (preset === 'INTER' || added.has(preset)) return;
    let done = 0;
    const faces = await Promise.all(FONT_WEIGHTS.map(async ([name, weight]) => {
      const face = new FontFace(family(preset), await read(`${preset.toLowerCase()}_${name}.woff2`), { weight });
      await face.load();
      progress(++done);
      return face;
    }));
    for (const face of faces) document.fonts.add(face);
    added.add(preset);
  };
}

export function useFont(preset: FontPreset): void {
  const style = document.documentElement.style;
  if (preset === 'INTER') style.removeProperty('--kl-font');
  else style.setProperty('--kl-font', `${family(preset)}, Inter`);
}
