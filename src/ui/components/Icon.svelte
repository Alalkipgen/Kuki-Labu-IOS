<script lang="ts">
  // A decorative symbol: the control around it names it.
  import { symbols, type SymbolName } from '../../theme/icons.ts';

  let { name }: { name: SymbolName } = $props();
</script>

<svg viewBox="0 -960 960 960" width="24" height="24" aria-hidden="true" focusable="false">
  <path d={symbols[name]} fill="currentColor" />
</svg>
