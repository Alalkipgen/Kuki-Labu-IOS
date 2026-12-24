import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { buildFonts, FILES, FONT_DIR } from './tools/build-fonts.mjs';
import { themes } from './vite.themes.ts';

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

// Build-time only: ordinary CI and preview builds have no production trust.
const left = process.env.WEB_KEY_HALF_LEFT, right = process.env.WEB_KEY_HALF_RIGHT;
if (Boolean(left) !== Boolean(right)) throw new Error('Both web key halves are required');
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;
const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
if (!parts || parts.slice(1).some((part: string) => Number(part) > 99)) throw new Error('Invalid web version');
const webTrust = left && right ? {
  publicKey: readFileSync(new URL('./upstream/keys/web-signing.pub', import.meta.url), 'utf8').trim(),
  left, right, appVersion: Number(parts[1]) * 10000 + Number(parts[2]) * 100 + Number(parts[3]),
} : null;
if (webTrust && (Buffer.from(left!, 'base64').length !== 32 || Buffer.from(right!, 'base64').length !== 32)) {
  throw new Error('Invalid web key halves');
}

// The app. The service worker is a second build (vite.sw.config.ts), run after this one.
export default defineConfig({
  plugins: [themes, fonts, svelte(), homeScreenIcon()],
  define: { __WEB_TRUST__: JSON.stringify(webTrust) },
  build: { target: 'safari15.4' },
});
