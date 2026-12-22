import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// The app. The service worker is a second build (vite.sw.config.ts), run after this one.
export default defineConfig({
  plugins: [svelte()],
  build: { target: 'safari15.4' },
});
