/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import { themeCss } from '../../src/theme/css.ts';
import { styleTokens } from '../../src/theme/tokens.gen.ts';
import { cssColor, LOOK_STORAGE_KEYS, UI_STYLES } from '../../src/theme/tokens.ts';

describe('theme CSS', () => {
  const rules = themeCss().split('\n');

  it('has a default rule and one rule per Android style', () => {
    expect(rules).toHaveLength(UI_STYLES.length + 1);
    expect(rules[0]!.startsWith(':root{')).toBe(true);
    UI_STYLES.forEach((style, i) => expect(rules[i + 1]!.startsWith(`:root[data-style="${style}"]{`)).toBe(true));
  });

  it('takes colours and sizes from the tokens, as rgba() without color-mix()', () => {
    const neo = rules[UI_STYLES.indexOf('NEO_BRUTAL') + 1]!;
    const { spec } = styleTokens.NEO_BRUTAL;
    expect(neo).toContain(`--kl-bg:${cssColor(spec.canvasBg)};`);
    expect(neo).toContain(`--kl-radius-card:${spec.cardRadius}px`);
    expect(themeCss()).not.toMatch(/color-mix|#[0-9a-f]{8}\b|undefined|NaN/i);
  });

  it('is chosen by the inline boot script, which reads the mirrored look keys', () => {
    for (const key of Object.values(LOOK_STORAGE_KEYS)) expect(indexHtml).toContain(`localStorage.getItem('${key}')`);
    expect(indexHtml).toContain("root.dataset.style = style || 'LIQUID_GLASS'");
    expect(indexHtml).toContain(`content="${cssColor(styleTokens.LIQUID_GLASS.spec.canvasBg)}"`);
  });
});
