// The stored look, as drawn on <html>: Settings and the Theme screen show it (W-126), and screens
// draw the Customizer's choices from its overrides (W-138).
import { defaults, type UiVariantOverrides } from '../domain/uiVariants.ts';

class Look {
  style = $state<string | null>(null);
  theme = $state<string | null>(null);
  overrides = $state.raw<UiVariantOverrides>(defaults());
  // The stored look has been read once: Home's cards wait for it, so a hidden one never flashes.
  ready = $state(false);
  // App text size in percent, as drawn on <html> (W-148).
  textScale = $state(100);
}

export const look = new Look();
