#!/usr/bin/env node
// Android's font TTFs (fetched at the pin) as WOFF2 with the app's glyphs, into .upstream/fonts/
// (docs/DESIGN.md §4, W-128). The app build runs this; the output is never committed.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import subsetFont from 'subset-font';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, '.upstream/android/app/src/main/res/font');
export const FONT_DIR = join(root, '.upstream/fonts');

// Android's FontPreset families; src/models/fonts.ts lists the same ones.
export const FAMILIES = ['inter', 'plus_jakarta_sans', 'dm_sans', 'roboto', 'poppins', 'lora',
  'merriweather', 'playfair_display', 'lexend', 'jetbrains_mono', 'manrope', 'space_grotesk', 'outfit',
  'nunito', 'montserrat', 'open_sans', 'source_serif_4', 'libre_baskerville', 'fraunces', 'ibm_plex_sans'];
export const WEIGHTS = { regular: 400, medium: 500, semibold: 600, bold: 700 };
export const FILES = FAMILIES.flatMap((family) => Object.keys(WEIGHTS).map((weight) => `${family}_${weight}`));

// Latin with the Thadou letters and combining marks, punctuation, sub- and superscripts (sol-fa),
// ♭ ♯ and the app's other symbols. A character a font lacks falls back to the system font.
const RANGES = [[0x20, 0x7e], [0xa0, 0x24f], [0x2b0, 0x36f], [0x1e00, 0x1eff], [0x2000, 0x206f],
  [0x2070, 0x209f], [0x20a0, 0x20c0], [0x2116, 0x2116], [0x2122, 0x2122], [0x2160, 0x2188],
  [0x2190, 0x21ff], [0x2212, 0x2212], [0x22ee, 0x22ee], [0x25a0, 0x25ff], [0x2660, 0x266f],
  [0x26f6, 0x26f6], [0x2715, 0x2715]];
export const glyphText = () => RANGES.flatMap(([from, to]) =>
  Array.from({ length: to - from + 1 }, (_, index) => String.fromCodePoint(from + index))).join('');

// The precached default font: Vite hashes these into assets/ like any other stylesheet file.
const interCss = () => Object.entries(WEIGHTS).map(([name, weight]) =>
  `@font-face { font-family: Inter; font-style: normal; font-weight: ${weight}; font-display: swap; `
  + `src: url('./inter_${name}.woff2') format('woff2'); }\n`).join('');

export async function buildFonts() {
  if (!existsSync(source)) throw new Error('the Android fonts are missing: run npm run upstream:fetch');
  mkdirSync(FONT_DIR, { recursive: true });
  const text = glyphText();
  const hash = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url)))
    .update(readFileSync(join(root, 'package-lock.json')));
  const inputs = FILES.map((file) => readFileSync(join(source, `${file}.ttf`)));
  for (const bytes of inputs) hash.update(bytes);
  const stamp = hash.digest('hex');
  const stampFile = join(FONT_DIR, 'stamp');
  const outputs = [...FILES.map((file) => `${file}.woff2`), 'inter.css'];
  if (existsSync(stampFile) && readFileSync(stampFile, 'utf8') === stamp
    && outputs.every((name) => existsSync(join(FONT_DIR, name)))) return;
  for (const [index, file] of FILES.entries()) {
    writeFileSync(join(FONT_DIR, `${file}.woff2`), await subsetFont(inputs[index], text, { targetFormat: 'woff2' }));
  }
  writeFileSync(join(FONT_DIR, 'inter.css'), interCss());
  writeFileSync(stampFile, stamp);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await buildFonts();
  console.log(`${FILES.length} font files in ${FONT_DIR}`);
}
