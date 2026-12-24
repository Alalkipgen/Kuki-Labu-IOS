// The Theme screen's names for Android's styles, and the reader layouts' names.
import { READER_LAYOUTS } from '../../models/readerLocalSettings.ts';
import type { StyleName } from '../../models/uiStyles.ts';
import { strings } from '../../strings.gen.ts';

const key = (style: StyleName) => `web_style_${style.toLowerCase() as Lowercase<StyleName>}` as const;
export const styleLabel = (style: StyleName): string => strings[key(style)];
export const styleSubtitle = (style: StyleName): string => strings[`${key(style)}_subtitle`];

// The lyrics page layouts, as the Look sheet names them.
type Layout = (typeof READER_LAYOUTS)[number];
export const layoutLabel = (layout: string): string => {
  const known = READER_LAYOUTS.find((item) => item === layout) ?? 'CARDED';
  return strings[`web_layout_${known.toLowerCase() as Lowercase<Layout>}`];
};
