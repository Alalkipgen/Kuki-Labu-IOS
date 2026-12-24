import { defineConfig } from 'vitest/config';
// The themes plugin only (virtual:kl-specs for the customized look, W-138), not the app build's.
import { themes } from './vite.themes.ts';

export default defineConfig({ plugins: [themes], test: { include: ['tests/vitest/**/*.test.ts'] } });
