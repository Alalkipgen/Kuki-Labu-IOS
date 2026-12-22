import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// Scaffold: build an existing pure domain module until the app shell is implemented.
export default defineConfig({
  plugins: [svelte()],
  build: {
    target: 'safari15.4',
    lib: { entry: 'src/domain/normalize.ts', formats: ['es'], fileName: 'normalize' },
  },
});
