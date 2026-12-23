// Environment detection (docs/DESIGN.md §8): Home Screen app, in-app browser or browser tab.
// The one module that reads the user agent; feature detection stays everywhere else (W-59).
export type DisplayMode = 'homeScreen' | 'inApp' | 'browser';

export interface EnvSource {
  navigator?: { userAgent?: string; standalone?: boolean; wakeLock?: unknown };
  matchMedia?: (query: string) => { matches: boolean };
}

// Apps whose own browser cannot add to the Home Screen: Facebook and Messenger, Instagram, Line,
// WeChat, Snapchat, TikTok and X.
const IN_APP_TOKENS = /\b(?:FBAN|FBAV|FB_IAB|FB4A|FBIOS|Instagram|Line\/|MicroMessenger|Snapchat|musical_ly|BytedanceWebview|Twitter)/;
const IOS_DEVICE = /\b(?:iPhone|iPad|iPod)\b/;
// Safari, Chrome, Edge and Firefox on iOS all say "Safari/"; a bare in-app web view does not.
const FULL_BROWSER = /\bSafari\//;

export function detectDisplayMode(source: EnvSource = globalThis as EnvSource): DisplayMode {
  // navigator.standalone is Safari's own flag; the media query covers every other engine.
  if (source.navigator?.standalone === true || source.matchMedia?.('(display-mode: standalone)').matches) {
    return 'homeScreen';
  }
  const userAgent = source.navigator?.userAgent ?? '';
  if (IN_APP_TOKENS.test(userAgent)) return 'inApp';
  return IOS_DEVICE.test(userAgent) && !FULL_BROWSER.test(userAgent) ? 'inApp' : 'browser';
}

// Which browser a tab is in, for the install guide's steps: each keeps Share somewhere else.
export type Browser = 'safari' | 'chrome' | 'edge' | 'firefox';

export function detectBrowser(source: EnvSource = globalThis as EnvSource): Browser {
  const userAgent = source.navigator?.userAgent ?? '';
  if (/\bCriOS\//.test(userAgent)) return 'chrome';
  if (/\bEdgiOS\//.test(userAgent)) return 'edge';
  return /\bFxiOS\//.test(userAgent) ? 'firefox' : 'safari';
}

// Screen Wake Lock in Home Screen apps is reliable only from iOS 18.4 onward.
// Fail closed when the iOS version is not reported (including iPad desktop-style user agents).
export function supportsHomeScreenWakeLock(source: EnvSource = globalThis as EnvSource): boolean {
  if (detectDisplayMode(source) !== 'homeScreen' || !source.navigator?.wakeLock) return false;
  const match = /\bCPU (?:iPhone )?OS (\d+)_(\d+)/.exec(source.navigator.userAgent ?? '');
  return !!match && (Number(match[1]) > 18 || (Number(match[1]) === 18 && Number(match[2]) >= 4));
}
