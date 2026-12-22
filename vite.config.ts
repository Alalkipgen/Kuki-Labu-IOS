import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { themeCss } from './src/theme/css.ts';

// The 20 styles as CSS, generated from the tokens at build time.
const themes: Plugin = {
  name: 'kl-themes',
  resolveId: (id) => (id === 'virtual:kl-themes.css' ? id : undefined),
  load: (id) => (id === 'virtual:kl-themes.css' ? themeCss() : undefined),
};

// The app. The service worker is a second build (vite.sw.config.ts), run after this one.
export default defineConfig({
  plugins: [themes, svelte()],
  build: { target: 'safari15.4' },
});
