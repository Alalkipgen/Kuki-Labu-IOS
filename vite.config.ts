import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { themeCss } from './src/theme/css.ts';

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

// The app. The service worker is a second build (vite.sw.config.ts), run after this one.
export default defineConfig({
  plugins: [themes, svelte(), homeScreenIcon()],
  build: { target: 'safari15.4' },
});
