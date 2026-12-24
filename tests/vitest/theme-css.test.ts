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
    UI_STYLES.forEach((style, i) => expect(rules[i + 1]!.startsWith(`:root[data-style="${style}"],[data-preview="${style}"]{`)).toBe(true));
  });

  it('takes colours and sizes from the tokens, as rgba() without color-mix()', () => {
    const neo = rules[UI_STYLES.indexOf('NEO_BRUTAL') + 1]!;
    const { spec } = styleTokens.NEO_BRUTAL;
    expect(neo).toContain(`--kl-bg:${cssColor(spec.canvasBg)};`);
    expect(neo).toContain(`--kl-radius-card:${spec.cardRadius}px`);
    expect(themeCss()).not.toMatch(/color-mix|#[0-9a-f]{8}\b|undefined|NaN/i);
  });

  it('gives all styles verse badge colors and shapes', () => {
    for (const rule of rules) {
      expect(rule).toContain('--reader-verse-fill:');
      expect(rule).toContain('--reader-verse-ink:');
      expect(rule).toContain('--reader-verse-radius:');
      expect(rule).toContain('--reader-split-badge-fill:');
      expect(rule).toContain('--reader-split-badge-ink:');
    }
    expect(rules[UI_STYLES.indexOf('NOTHING_SWISS') + 1]).toContain('--reader-verse-radius:3px');
    expect(rules[UI_STYLES.indexOf('NEO_BRUTAL') + 1]).toContain('--reader-verse-radius:5px');
    expect(rules[UI_STYLES.indexOf('CYBERPUNK_SYNTH') + 1]).toContain('--reader-verse-clip:polygon(');
  });

  it('derives Apple Glow stops from each Android style', () => {
    UI_STYLES.forEach((style, i) => {
      const spec = styleTokens[style].spec, rule = rules[i + 1]!;
      const rgb = [3, 5, 7].map((n) => parseInt(spec.colors.primary.slice(n, n + 2), 16)).join(', ');
      expect(rule).toContain(`--kl-page-base:${cssColor(spec.canvasBg)};`);
      expect(rule).toContain(`--kl-apple-glow-top:rgba(${rgb}, ${spec.isDark ? 0.22 : 0.14});`);
      expect(rule).toContain(`--kl-apple-glow-bottom:rgba(168, 85, 247, ${spec.isDark ? 0.18 : 0.1});`);
    });
  });

  it('draws Android\'s backdrop, glass surfaces and floating dock per style', () => {
    UI_STYLES.forEach((style, i) => {
      const spec = styleTokens[style].spec, rule = rules[i + 1]!;
      const glass = spec.surfaceKind === 'GLASS';
      expect(rule).toMatch(/--kl-backdrop:[^;]*rgba\(/);
      expect(rule).toContain(`--kl-blur:${glass ? `blur(${spec.glassBlurRadius}px) saturate(160%)` : 'none'};`);
      expect(rule).toContain(`--kl-glass:${glass ? 'linear-gradient(' : cssColor(spec.cardBg)}`);
      expect(rule).toContain(spec.dockKind === 'FLAT_EDITORIAL' ? '--kl-dock-margin:0px;' : '--kl-dock-margin:24px;');
    });
    const mesh = rules[UI_STYLES.indexOf('LIQUID_GLASS') + 1]!;
    expect(mesh).toContain(`radial-gradient(circle 65vw at 14% 8%,${cssColor(styleTokens.LIQUID_GLASS.spec.decor.meshOrbs[0])},`);
    expect(mesh).toContain('--kl-radius-dock:999px;');
    expect(rules[0]).toBe(`:root{${mesh.slice(mesh.indexOf('{') + 1)}`);
  });

  it('is chosen by the inline boot script, which reads the mirrored look keys', () => {
    for (const key of Object.values(LOOK_STORAGE_KEYS)) expect(indexHtml).toContain(`localStorage.getItem('${key}')`);
    expect(indexHtml).toContain("root.dataset.style = style || 'LIQUID_GLASS'");
    expect(indexHtml).toContain(`content="${cssColor(styleTokens.LIQUID_GLASS.spec.canvasBg)}"`);
  });
});
