// The Theme screen's names for Android's styles.
import type { StyleName } from '../../models/uiStyles.ts';
import { strings } from '../../strings.gen.ts';

const key = (style: StyleName) => `web_style_${style.toLowerCase() as Lowercase<StyleName>}` as const;
export const styleLabel = (style: StyleName): string => strings[key(style)];
export const styleSubtitle = (style: StyleName): string => strings[`${key(style)}_subtitle`];
