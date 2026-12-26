// The router: tabs replace the history entry, screens opened over a tab push one, so Back returns
// to the tab the reader came from (docs/DESIGN.md §2).
import { parseRoute, TAB_PATHS, type Route, type Tab } from './routes.ts';

class Router {
  route = $state.raw<Route>({ screen: 'library' });
  // The tab under an open screen; a reader opened from a link sits over the Library.
  tab = $state<Tab>('library');
  // A screen with unsaved work (the Customizer's draft) can hold browser and Android Back, as
  // Android's BackHandler: the popped entry is put back and the screen asks instead.
  #hold: (() => boolean) | null = null;
  #entry: { state: unknown; path: string } = { state: null, path: '/' };

  start(): void {
    this.#show();
    globalThis.addEventListener('popstate', () => {
      if (this.#hold?.()) history.pushState(this.#entry.state, '', this.#entry.path);
      else this.#show();
    });
  }

  // Set while a screen has work to lose; null lets Back leave again (Discard, unmount).
  hold(ask: (() => boolean) | null): void {
    this.#hold = ask;
  }

  openTab(tab: Tab): void {
    history.replaceState(null, '', TAB_PATHS[tab]);
    this.#show();
  }

  open(path: string): void {
    history.pushState({ kl: true }, '', path);
    this.#show();
  }

  replace(path: string): void {
    history.replaceState(history.state, '', path);
    this.#show();
  }

  back(): void {
    // Only step back through entries this app pushed; a deep link has none.
    if (history.state?.kl) history.back();
    else this.openTab(this.tab);
  }

  #show(): void {
    this.#entry = { state: history.state, path: location.pathname + location.search };
    this.route = parseRoute(location.pathname, location.search);
    if (this.route.screen === 'studio' || this.route.screen === 'customizer') this.tab = 'settings';
    else if (this.route.screen !== 'reader') this.tab = this.route.screen;
  }
}

export const router = new Router();
