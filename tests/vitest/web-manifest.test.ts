// Web manifest and Home Screen tags (W-63): the app installs as a standalone app at "/".
/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import html from '../../index.html?raw';
import manifestText from '../../public/manifest.webmanifest?raw';
import { strings } from '../../src/strings.gen.ts';

const manifest = JSON.parse(manifestText);

describe('web manifest', () => {
  it('opens a standalone app named as on Android', () => {
    expect(manifest).toMatchObject({ id: '/', start_url: '/', scope: '/', display: 'standalone',
      name: strings.app_name, short_name: strings.app_name });
  });
  it('is linked from the page with the same Home Screen icon', () => {
    const [icon] = manifest.icons;
    expect(icon).toEqual({ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' });
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain(`<link rel="apple-touch-icon" href="${icon.src}" />`);
    expect(html).toContain(`<meta name="apple-mobile-web-app-title" content="${strings.app_name}" />`);
  });
});
