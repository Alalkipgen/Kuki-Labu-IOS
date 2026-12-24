<script lang="ts">
  // A decorative symbol: the control around it names it. Icon pack symbols draw the same way (W-139).
  import { iconPath, type IconName } from '../../theme/iconPacks.ts';

  let { name }: { name: IconName } = $props();
</script>

<svg viewBox="0 -960 960 960" width="24" height="24" aria-hidden="true" focusable="false">
  <path d={iconPath(name)} fill="currentColor" />
</svg>
