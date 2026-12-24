// The Look sheet names every reader layout, and a stored layout it does not know reads as Carded.
import { describe, expect, it } from 'vitest';
import { READER_LAYOUTS } from '../../src/models/readerLocalSettings.ts';
import { strings } from '../../src/strings.gen.ts';
import { layoutLabel } from '../../src/ui/components/styleLabels.ts';

describe('layoutLabel', () => {
  it('gives each reader layout its own name', () => {
    const names = READER_LAYOUTS.map(layoutLabel);
    expect(names.every((name) => name.length > 0)).toBe(true);
    expect(new Set(names).size).toBe(READER_LAYOUTS.length);
    expect(layoutLabel('CENTERED')).toBe(strings.web_layout_centered);
  });
  it('falls back to Carded for an unknown value', () => {
    expect(layoutLabel('NOT_A_LAYOUT')).toBe(strings.web_layout_carded);
  });
});
