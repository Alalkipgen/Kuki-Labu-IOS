<script lang="ts">
  // install-guide (docs/DESIGN.md §8): a browser tab explains Add to Home Screen. No hymns are
  // downloaded here, since a tab does not share storage with the Home Screen app.
  import { app } from '../../state/app.svelte.ts';
  import { strings } from '../../strings.gen.ts';

  const share = $derived({
    safari: strings.web_install_share_safari,
    chrome: strings.web_install_share_chrome,
    edge: strings.web_install_share_menu,
    firefox: strings.web_install_share_menu,
  }[app.browser]);
</script>

<main>
  <h1>{strings.app_name}</h1>
  <h2>{strings.web_install_title}</h2>
  <p>{strings.web_install_body}</p>
  <ol>
    <li>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2" fill="none" stroke="currentColor" stroke-width="2" />
      </svg>
      <span>{share}</span>
    </li>
    <li>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M4 4h16v16H4zM12 8v8M8 12h8" fill="none" stroke="currentColor" stroke-width="2" />
      </svg>
      <span>{strings.web_install_add}</span>
    </li>
    <li>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M4 11l8-7 8 7M6 10v10h12V10" fill="none" stroke="currentColor" stroke-width="2" />
      </svg>
      <span>{strings.web_install_open}</span>
    </li>
  </ol>
  <p class="note">{strings.web_install_web_app}</p>
</main>

<style>
  main {
    max-width: 480px;
    margin: 0 auto;
    padding: calc(env(safe-area-inset-top) + 24px) calc(env(safe-area-inset-right) + 20px)
      calc(env(safe-area-inset-bottom) + 24px) calc(env(safe-area-inset-left) + 20px);
  }
  h1 {
    font-size: 1.75rem;
  }
  h2 {
    font-size: 1.25rem;
  }
  ol {
    list-style: none;
    padding: 0;
  }
  li {
    display: flex;
    gap: 12px;
    align-items: center;
    margin-bottom: 12px;
    padding: 12px 16px;
    border: var(--kl-card-border-width) solid var(--kl-card-border);
    border-radius: var(--kl-radius-card);
    background: var(--kl-card-bg);
  }
  svg {
    flex: none;
    color: var(--kl-accent);
  }
  .note {
    color: var(--kl-on-surface-variant);
  }
</style>
