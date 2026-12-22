// Origin guard (W-12): a production build downloads hymns only on the permanent origin (W-3).
// The caller passes window.location and the build mode.
export const PERMANENT_HOST = 'kuki-labu.pages.dev';
export interface OriginParts { protocol: string; hostname: string; port: string }

export function downloadsAllowed(location: OriginParts, production: boolean): boolean {
  return !production ||
    (location.protocol === 'https:' && location.hostname === PERMANENT_HOST && location.port === '');
}
