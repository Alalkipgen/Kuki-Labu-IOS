// Routes (docs/DESIGN.md §2). Unknown or later-phase paths open the closest tab.
export const TABS = ['library', 'search', 'saved', 'settings'] as const;
export type Tab = (typeof TABS)[number];
export const TAB_PATHS: Readonly<Record<Tab, string>> = { library: '/', search: '/search', saved: '/saved', settings: '/settings' };

export const STUDIO_PATH = '/settings/ui-style-studio';
export const CUSTOMIZER_PATH = '/settings/style-customizer';

export type Route =
  | { screen: Tab }
  | { screen: 'studio' }
  | { screen: 'customizer' }
  | { screen: 'reader'; bookId: string; number: number; setlist: number | null };

const READER = /^\/reader\/([a-z0-9_-]+)\/([1-9]\d{0,4})\/?$/i;
const positive = (value: string | null): number | null => (value && /^[1-9]\d{0,9}$/.test(value) ? Number(value) : null);

export function parseRoute(pathname: string, search = ''): Route {
  const reader = READER.exec(pathname);
  if (reader) {
    return { screen: 'reader', bookId: reader[1]!, number: Number(reader[2]),
      setlist: positive(new URLSearchParams(search).get('setlist')) };
  }
  if (pathname === STUDIO_PATH || pathname === `${STUDIO_PATH}/`) return { screen: 'studio' };
  if (pathname === CUSTOMIZER_PATH || pathname === `${CUSTOMIZER_PATH}/`) return { screen: 'customizer' };
  const tab = TABS.find((name) => name !== 'library' && (pathname === TAB_PATHS[name] || pathname.startsWith(`${TAB_PATHS[name]}/`)));
  return { screen: tab ?? 'library' };
}
