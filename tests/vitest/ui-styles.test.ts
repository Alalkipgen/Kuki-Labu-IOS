// The Theme screen's style facts match the tokens, and a pick behaves as Android's selectPresetStyle.
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { openDatabase, transact, userSchema } from '../../src/data/db.ts';
import { pickStyle, undoPick } from '../../src/data/lookSettings.ts';
import { defaults, parseOverrides, serializeOverrides } from '../../src/domain/uiVariants.ts';
import { BARE_BADGE, PREVIEW_SHAPE, STYLE_NAMES, styleName } from '../../src/models/uiStyles.ts';
import { styleTokens } from '../../src/theme/tokens.gen.ts';
import { UI_STYLES } from '../../src/theme/tokens.ts';

const open = () => openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
const put = (db: IDBDatabase, values: Record<string, string>) => transact(db, 'settings', 'readwrite', (tx) => {
  for (const [key, value] of Object.entries(values)) tx.objectStore('settings').put(value, key);
});
const read = async (db: IDBDatabase) => {
  const requests = await transact(db, 'settings', 'readonly', (tx) => {
    const store = tx.objectStore('settings');
    return { style: store.get('ui_style'), theme: store.get('theme'), overrides: store.get('ui_variant_overrides') };
  });
  return { style: requests.style.result, theme: requests.theme.result, overrides: requests.overrides.result };
};

describe('ui styles', () => {
  it('lists the token styles in order with their shapes and badges', () => {
    expect([...STYLE_NAMES]).toEqual(UI_STYLES);
    const shapes = { EDITORIAL_FLAT: 'flat', BRUTAL: 'brutal', CYBER_CUT: 'cut' } as Record<string, string>;
    for (const style of STYLE_NAMES) {
      const spec = styleTokens[style].spec;
      expect(PREVIEW_SHAPE[style], style).toBe(shapes[spec.surfaceKind]);
      expect(BARE_BADGE.includes(style), style).toBe(spec.badgeBg.startsWith('#00'));
    }
    expect(styleName('NOT_A_STYLE')).toBe('LIQUID_GLASS');
  });

  it('resets customizations on a new style and undoes exactly', async () => {
    const db = await open();
    const stored = serializeOverrides({ ...defaults(), readerLayout: 'CENTERED', listDensity: 'COZY' });
    await put(db, { theme: 'DYNAMIC', ui_variant_overrides: stored });
    const undo = await pickStyle(db, 'NEO_BRUTAL');
    expect(undo).toEqual({ style: null, overrides: stored, wasDynamic: true });
    const after = await read(db);
    expect([after.style, after.theme]).toEqual(['NEO_BRUTAL', 'SYSTEM']);
    expect(parseOverrides(after.overrides)).toEqual({ ...defaults(), listDensity: 'COZY' });
    await undoPick(db, undo!);
    expect(await read(db)).toEqual({ style: undefined, theme: 'DYNAMIC', overrides: stored });
    db.close();
  });

  it('offers no undo for the current style or when nothing is reset', async () => {
    const db = await open();
    const stored = serializeOverrides({ ...defaults(), readerLayout: 'CENTERED' });
    await put(db, { ui_style: 'SOFT_CLAY', ui_variant_overrides: stored });
    expect(await pickStyle(db, 'SOFT_CLAY')).toBeNull();
    expect((await read(db)).overrides).toBe(stored);
    await put(db, { ui_variant_overrides: serializeOverrides(defaults()) });
    expect(await pickStyle(db, 'NORDIC_ZEN')).toBeNull();
    expect(await read(db)).toEqual({ style: 'NORDIC_ZEN', theme: undefined, overrides: undefined });
    db.close();
  });
});
