// The stored look, as drawn on <html>: Settings and the Theme screen show it (W-126), and screens
// draw the Customizer's choices from its overrides (W-138).
import { defaults, type UiVariantOverrides } from '../domain/uiVariants.ts';

class Look {
  style = $state<string | null>(null);
  theme = $state<string | null>(null);
  overrides = $state.raw<UiVariantOverrides>(defaults());
}

export const look = new Look();
