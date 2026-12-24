import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { themeCss } from './src/theme/css.ts';
import { buildFonts, FILES, FONT_DIR } from './tools/build-fonts.mjs';

// The 20 styles as CSS, generated from the tokens at build time.
const themes: Plugin = {
  name: 'kl-themes',
  resolveId: (id) => (id === 'virtual:kl-themes.css' ? id : undefined),
  load: (id) => (id === 'virtual:kl-themes.css' ? themeCss() : undefined),
};

// The Home Screen icon is Android's Lyre artwork, fetched at the pin and never committed (W-63).
const icon = new URL('./.upstream/android/docs/brand/kuki-labu-lyre-512.png', import.meta.url);
function homeScreenIcon(): Plugin {
  return {
    name: 'home-screen-icon',
    apply: 'build',
    generateBundle() {
      if (!existsSync(icon)) this.error('the Android icon is missing: run npm run upstream:fetch');
      this.emitFile({ type: 'asset', fileName: 'icons/icon-512.png', source: readFileSync(icon) });
    },
  };
}

// Android's fonts (W-128). Inter is part of the shell; the other presets are served from /fonts/
// and downloaded only when chosen, so they are left out of the precached assets.
const fonts: Plugin = {
  name: 'kl-fonts',
  buildStart: buildFonts,
  resolveId: (id) => (id === 'virtual:kl-fonts.css' ? join(FONT_DIR, 'inter.css') : undefined),
  generateBundle() {
    for (const file of FILES.filter((name) => !name.startsWith('inter_'))) {
      this.emitFile({ type: 'asset', fileName: `fonts/${file}.woff2`, source: readFileSync(join(FONT_DIR, `${file}.woff2`)) });
    }
  },
};

// The app. The service worker is a second build (vite.sw.config.ts), run after this one.
export default defineConfig({
  plugins: [themes, fonts, svelte(), homeScreenIcon()],
  build: { target: 'safari15.4' },
});
