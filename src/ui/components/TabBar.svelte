<script lang="ts">
  // The bottom bar (docs/DESIGN.md §2 and §10): a <nav> with aria-current on the open tab, floating
  // over the screens as Android's dock.
  import { look } from '../../state/look.svelte.ts';
  import { router } from '../../state/router.svelte.ts';
  import { TAB_PATHS, TABS, type Tab } from '../../state/routes.ts';
  import { strings } from '../../strings.gen.ts';
  import type { SymbolName } from '../../theme/icons.ts';
  import Icon from './Icon.svelte';

  const icons: Record<Tab, [SymbolName, SymbolName]> = {
    library: ['menuBook', 'menuBookFilled'],
    search: ['search', 'searchFilled'],
    saved: ['bookmark', 'bookmarkFilled'],
    settings: ['settings', 'settingsFilled'],
  };

  function open(event: MouseEvent, tab: Tab): void {
    event.preventDefault();
    router.openTab(tab);
  }
</script>

<nav>
  {#each TABS as tab (tab)}
    {@const selected = router.tab === tab}
    <a href={TAB_PATHS[tab]} aria-current={selected ? 'page' : undefined} onclick={(event) => open(event, tab)}>
      <Icon name={icons[tab][selected ? 1 : 0]} />
      <span class={{ unseen: look.overrides.dockStyle === 'ICON_ONLY' }}>{strings[`tab_${tab}`]}</span>
    </a>
  {/each}
</nav>

<style>
  /* Android's floating dock (W-132): a glass pill above the home indicator; flat-dock styles
     (Nordic Zen, Kindle) set the margins to zero for a full-width bar. */
  nav {
    position: absolute;
    z-index: 2;
    right: calc(env(safe-area-inset-right) + var(--kl-dock-margin));
    bottom: var(--kl-dock-lift);
    left: calc(env(safe-area-inset-left) + var(--kl-dock-margin));
    display: flex;
    gap: 2px;
    padding: 4px 6px calc(4px + var(--kl-dock-foot));
    border: 0 solid var(--kl-nav-border);
    border-width: var(--kl-dock-edge);
    border-radius: var(--kl-radius-dock);
    background: var(--kl-nav-bg);
    box-shadow: var(--kl-dock-shadow, var(--kl-shadow));
    -webkit-backdrop-filter: var(--kl-dock-blur, var(--kl-blur));
    backdrop-filter: var(--kl-dock-blur, var(--kl-blur));
  }
  a {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-width: 0;
    min-height: 50px;
    border-radius: var(--kl-radius-dock-item);
    color: var(--kl-nav-inactive-tint);
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
    text-decoration: none;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  a :global(svg) {
    width: 22px;
    height: 22px;
  }
  span {
    max-width: 100%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  a[aria-current='page'] {
    background: var(--kl-nav-active-bg);
    color: var(--kl-nav-active-tint);
    font-weight: 600;
  }
</style>
