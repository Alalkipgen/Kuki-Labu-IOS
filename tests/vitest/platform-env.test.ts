// Environment detection (docs/DESIGN.md §8). User agents are shortened real shapes.
import { describe, expect, it } from 'vitest';
import { detectBrowser, detectDisplayMode, supportsHomeScreenWakeLock, type EnvSource } from '../../src/platform/env.ts';

const WEBKIT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const SAFARI = `${WEBKIT} Version/17.0 Mobile/15E148 Safari/604.1`;
const source = (userAgent: string, standalone?: boolean, displayStandalone = false): EnvSource => ({
  navigator: { userAgent, standalone },
  matchMedia: (query) => ({ matches: displayStandalone && query === '(display-mode: standalone)' }),
});

describe('environment detection', () => {
  it.each([
    ['Safari', SAFARI],
    ['Chrome on iOS', `${WEBKIT} CriOS/120.0 Mobile/15E148 Safari/604.1`],
    ['Edge on iOS', `${WEBKIT} EdgiOS/120.0 Mobile/15E148 Safari/605.1.15`],
    ['Firefox on iOS', `${WEBKIT} FxiOS/121.0 Mobile/15E148 Safari/605.1.15`],
    ['Android Chrome', 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'],
    ['desktop Safari', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'],
  ])('treats %s as a browser tab', (_name, userAgent) => {
    expect(detectDisplayMode(source(userAgent))).toBe('browser');
  });

  it.each([
    ['Facebook', `${WEBKIT} Mobile/15E148 [FBAN/FBIOS;FBAV/440.0]`],
    ['Messenger', `${WEBKIT} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/440.0]`],
    ['Instagram', `${WEBKIT} Mobile/15E148 Instagram 312.0 (iPhone14,5)`],
    ['Line, which also says Safari', `${SAFARI} Line/13.20.0`],
    ['WeChat', `${WEBKIT} Mobile/15E148 MicroMessenger/8.0`],
    ['Facebook on Android', 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/440.0]'],
    ['an unnamed iOS web view', `${WEBKIT} Mobile/15E148`],
  ])('gates %s as an in-app browser', (_name, userAgent) => {
    expect(detectDisplayMode(source(userAgent))).toBe('inApp');
  });

  // The Home Screen web app has no "Safari/" token, so the standalone check must come first.
  it('recognizes the Home Screen app by either standalone signal', () => {
    expect(detectDisplayMode(source(`${WEBKIT} Mobile/15E148`, true))).toBe('homeScreen');
    expect(detectDisplayMode(source(SAFARI, undefined, true))).toBe('homeScreen');
    expect(detectDisplayMode(source(`${WEBKIT} Mobile/15E148`, false))).toBe('inApp');
  });

  it('falls back to a browser tab when nothing is known', () => {
    expect(detectDisplayMode({})).toBe('browser');
  });
});

describe('browser detection for the install steps', () => {
  it.each([
    ['safari', SAFARI],
    ['chrome', `${WEBKIT} CriOS/120.0 Mobile/15E148 Safari/604.1`],
    ['edge', `${WEBKIT} EdgiOS/120.0 Mobile/15E148 Safari/605.1.15`],
    ['firefox', `${WEBKIT} FxiOS/121.0 Mobile/15E148 Safari/605.1.15`],
    ['safari', ''],
  ] as const)('recognizes %s', (browser, userAgent) => {
    expect(detectBrowser(source(userAgent))).toBe(browser);
  });
});


describe('Home Screen wake lock support', () => {
  it('requires a supported iOS version, Home Screen mode and API', () => {
    const at = (version: string, standalone = true, api: unknown = {}): EnvSource => ({
      navigator: { standalone, wakeLock: api, userAgent: `Mozilla/5.0 (iPhone; CPU iPhone OS ${version} like Mac OS X)` },
    });
    expect(supportsHomeScreenWakeLock(at('18_3'))).toBe(false);
    expect(supportsHomeScreenWakeLock(at('18_4'))).toBe(true);
    expect(supportsHomeScreenWakeLock(at('19_0'))).toBe(true);
    expect(supportsHomeScreenWakeLock(at('18_4', false))).toBe(false);
    expect(supportsHomeScreenWakeLock(at('18_4', true, null))).toBe(false);
    expect(supportsHomeScreenWakeLock({ navigator: { standalone: true, wakeLock: {}, userAgent: 'unknown' } })).toBe(false);
  });
});
