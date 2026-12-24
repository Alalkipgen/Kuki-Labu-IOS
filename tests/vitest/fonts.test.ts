// Fonts on demand (W-128): Android's preset names, the built files and the document loader.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FONT_PRESETS, FONT_WEIGHTS, fontPreset } from '../../src/models/fonts.ts';
import { createFontLoader, useFont } from '../../src/platform/fonts.ts';
import { FAMILIES, FILES, glyphText } from '../../tools/build-fonts.mjs';

afterEach(() => vi.unstubAllGlobals());

describe('font presets', () => {
  it('reads stored names as Android does', () => {
    expect([null, undefined, 'SANS', 'SERIF', 'SYSTEM_SANS', 'DM_SANS', 'COMIC', 7].map(fontPreset))
      .toEqual(['INTER', 'INTER', 'INTER', 'LORA', 'ROBOTO', 'DM_SANS', 'INTER', 'INTER']);
  });

  it('has the built files under names the font transport accepts', () => {
    expect(FAMILIES).toEqual(FONT_PRESETS.map((preset) => preset.toLowerCase()));
    expect(FILES).toHaveLength(FONT_PRESETS.length * FONT_WEIGHTS.length);
    for (const file of FILES) expect(`${file}.woff2`).toMatch(/^[a-z][a-z0-9_]{0,40}_(?:regular|medium|semibold|bold)\.woff2$/);
  });

  it('keeps the Thadou letters, the flat and sharp, and the sol-fa marks', () => {
    for (const character of 'AZaz’ʼ♭♯ₗ₂') expect(glyphText()).toContain(character);
  });
});

describe('font loader', () => {
  function fakeDocument() {
    const added: { family: string; weight: string }[] = [];
    const properties = new Map<string, string>();
    vi.stubGlobal('FontFace', class {
      constructor(readonly family: string, readonly source: ArrayBuffer, readonly descriptors: { weight: string }) {}
      get weight() { return this.descriptors.weight; }
      load() { return Promise.resolve(this); }
    });
    vi.stubGlobal('document', {
      fonts: { add: (face: { family: string; weight: string }) => added.push({ family: face.family, weight: face.weight }) },
      documentElement: { style: {
        setProperty: (name: string, value: string) => properties.set(name, value),
        removeProperty: (name: string) => properties.delete(name),
      } },
    });
    return { added, properties };
  }

  it('adds a preset only when all four weights are in, and reads it once', async () => {
    const { added } = fakeDocument();
    const read = vi.fn(async (name: string) => {
      if (name === 'roboto_bold.woff2') throw new Error('offline');
      return new ArrayBuffer(4);
    });
    const load = createFontLoader(read);
    await expect(load('ROBOTO', () => {})).rejects.toThrow('offline');
    expect(added).toEqual([]);
    const progress: number[] = [];
    await load('DM_SANS', (done) => progress.push(done));
    await load('DM_SANS', () => {});
    await load('INTER', () => {});
    expect(progress).toEqual([1, 2, 3, 4]);
    expect(added).toEqual(['400', '500', '600', '700'].map((weight) => ({ family: 'kl_dm_sans', weight })));
    expect(read).toHaveBeenCalledTimes(8);
    expect(read).toHaveBeenLastCalledWith('dm_sans_bold.woff2');
  });

  it('puts the chosen family before Inter, and Inter needs none', () => {
    const { properties } = fakeDocument();
    useFont('LORA');
    expect(properties.get('--kl-font')).toBe('kl_lora, Inter');
    useFont('INTER');
    expect(properties.has('--kl-font')).toBe(false);
  });
});
