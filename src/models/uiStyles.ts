// Android's 20 style names in enum order, without the token tables, and the few facts the Theme
// cards need that CSS variables cannot say (W-126; checked against the tokens in Vitest).
export const STYLE_NAMES = ['LIQUID_GLASS', 'M3_EXPRESSIVE', 'LINEAR_DARK', 'NOTHING_SWISS', 'BENTO_VIBRANT', 'SPATIAL_GLASS',
  'SOFT_CLAY', 'NEO_BRUTAL', 'NORDIC_ZEN', 'AMOLED_MINT', 'MINIMAL_MONO', 'SPOTIFY_TEAL', 'IOS_AURA_PASTEL', 'SAKURA_BLUSH',
  'FOREST_BOTANICAL', 'ROYAL_GOLD_VELVET', 'SUNSET_EMBER', 'KINDLE_EINK', 'CYBERPUNK_SYNTH', 'RETRO_Y2K'] as const;
export type StyleName = typeof STYLE_NAMES[number];
// An unknown or missing stored name is drawn as Liquid Glass, as on Android.
export const styleName = (stored: string | null): StyleName => STYLE_NAMES.find((name) => name === stored) ?? 'LIQUID_GLASS';

export const PREVIEW_SHAPE: Readonly<Partial<Record<StyleName, 'flat' | 'brutal' | 'cut'>>> =
  { NORDIC_ZEN: 'flat', KINDLE_EINK: 'flat', NEO_BRUTAL: 'brutal', AMOLED_MINT: 'cut', CYBERPUNK_SYNTH: 'cut' };
// Styles whose badge has no fill; the card's badge dot uses the badge text colour.
export const BARE_BADGE: readonly StyleName[] = ['NORDIC_ZEN', 'MINIMAL_MONO', 'SPOTIFY_TEAL', 'ROYAL_GOLD_VELVET', 'KINDLE_EINK'];

// What a pick replaced, as stored, so "Customizations reset · Undo" can put it back.
export interface PickUndo { style: string | null; overrides: string | null; wasDynamic: boolean }
