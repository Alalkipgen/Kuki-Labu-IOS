<script lang="ts">
  // A reader layout drawn as a mini page: the Aa sheet's layout cards and the Customizer's tiles.
  let { value }: { value: string } = $props();
</script>

<span class="sketch {value.toLowerCase()}" aria-hidden="true"><i></i><i></i><i></i></span>

<style>
  .sketch {
    display: flex;
    flex-direction: column;
    gap: 4px;
    box-sizing: border-box;
    width: 100%;
    height: 40px;
    padding: 7px 8px;
    border-radius: 8px;
    background: var(--kl-accent-soft);
  }
  .sketch i {
    height: 4px;
    width: 80%;
    border-radius: 2px;
    background: var(--kl-on-surface-variant);
    opacity: 0.55;
  }
  .sketch i:first-child {
    width: 45%;
    background: var(--kl-accent);
    opacity: 1;
  }
  .centered,
  .apple_glow,
  .minimal_zen,
  .stage_pro {
    align-items: center;
  }
  .spotify_full,
  .stage_pro {
    background: #0f172a;
  }
  /* Paper: #fef3c7 on a white tile, a muted gold on a dark style's tile instead of a bright block. */
  .book_page,
  .manuscript {
    background: rgba(252, 223, 104, 0.37);
  }
</style>
