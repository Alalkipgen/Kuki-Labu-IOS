// The stored look, as drawn on <html>: Settings and the Theme screen show it (W-126).
class Look {
  style = $state<string | null>(null);
  theme = $state<string | null>(null);
}

export const look = new Look();
