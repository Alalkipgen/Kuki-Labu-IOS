<script lang="ts">
  // The bottom bar (docs/DESIGN.md §2 and §10): a <nav> with aria-current on the open tab.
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
      <span class="pill"><Icon name={icons[tab][selected ? 1 : 0]} /></span>
      <span>{strings[`tab_${tab}`]}</span>
    </a>
  {/each}
</nav>

<style>
  nav {
    display: flex;
    justify-content: space-around;
    padding: 4px env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    border-top: 1px solid var(--kl-nav-border);
    background: var(--kl-nav-bg);
  }
  a {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-height: 56px;
    justify-content: center;
    color: var(--kl-nav-inactive-tint);
    font-size: 12px;
    text-decoration: none;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .pill {
    display: flex;
    padding: 2px 16px;
    border-radius: 999px;
  }
  a[aria-current='page'] {
    color: var(--kl-nav-active-tint);
    font-weight: 600;
  }
  a[aria-current='page'] .pill {
    background: var(--kl-nav-active-bg);
  }
</style>
