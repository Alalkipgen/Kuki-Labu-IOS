import { describe, expect, it } from 'vitest';
import { parseRoute, TAB_PATHS, TABS } from '../../src/state/routes.ts';

describe('routes', () => {
  it('opens each tab at its path', () => {
    for (const tab of TABS) expect(parseRoute(TAB_PATHS[tab])).toEqual({ screen: tab });
    expect(parseRoute('/settings/style-customizer')).toEqual({ screen: 'customizer' });
    expect(parseRoute('/settings/style-customizer/')).toEqual({ screen: 'customizer' });
    expect(parseRoute('/settings/style-customizer/x')).toEqual({ screen: 'settings' });
    expect(parseRoute('/settings/ui-style-studio')).toEqual({ screen: 'studio' });
  });

  it('reads the reader route with an optional setlist run', () => {
    expect(parseRoute('/reader/houbungla/93')).toEqual({ screen: 'reader', bookId: 'houbungla', number: 93, setlist: null });
    expect(parseRoute('/reader/lachom/4', '?setlist=7')).toMatchObject({ screen: 'reader', setlist: 7 });
    expect(parseRoute('/reader/lachom/4', '?setlist=x')).toMatchObject({ setlist: null });
  });

  it('opens the Library for anything else', () => {
    for (const path of ['/reader/houbungla/0', '/reader/houbungla/1x', '/reader/a%2Fb/1', '/searching', '/nowhere']) {
      expect(parseRoute(path)).toEqual({ screen: 'library' });
    }
  });
});
