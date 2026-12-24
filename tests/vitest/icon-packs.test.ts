// Android's six icon packs (AppIcons.kt, W-139): each pack's tab icons and favourite, outlined with a
// filled twin, drawn from a path; the choice is kept by the saved look and by backups.
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { exportBackup, restoreBackup } from '../../src/data/backupIO.ts';
import { openDatabase, userSchema } from '../../src/data/db.ts';
import { readLook, saveOverrides } from '../../src/data/lookSettings.ts';
import { parse } from '../../src/domain/backup.ts';
import { defaults, variantChoices } from '../../src/domain/uiVariants.ts';
import { iconPath, packIcon, packSymbols, type PackRole } from '../../src/theme/iconPacks.ts';
import { symbols } from '../../src/theme/icons.ts';

const open = () => openDatabase(userSchema, new IDBFactory() as unknown as globalThis.IDBFactory);
const ROLES: PackRole[] = ['library', 'search', 'saved', 'settings', 'favourite'];
// AppIcons.kt's appIconSetFor: Library, Search, Saved and Settings tabs, then the favourite.
const ANDROID: Record<string, string[]> = {
  ROUNDED: ['menuBook', 'search', 'bookmark', 'settings', 'favorite'],
  OUTLINED: ['autoStories', 'manageSearch', 'bookmarkHeart', 'tune', 'favorite'],
  FILLED: ['book2', 'explore', 'bookmarks', 'gridView', 'favorite'],
  SHARP: ['libraryBooks', 'findInPage', 'bookmarkAdded', 'dashboard', 'star'],
  WORSHIP_CLASSIC: ['church', 'travelExplore', 'collectionsBookmark', 'settingsHeart', 'volunteerActivism'],
  PLAYFUL_POP: ['album', 'savedSearch', 'libraryMusic', 'palette', 'kidStar'],
};

describe('icon packs', () => {
  it('give every pack Android\'s tab icons and favourite, outlined with a filled twin', () => {
    expect(variantChoices('iconPack')).toEqual(Object.keys(ANDROID));
    for (const [pack, names] of Object.entries(ANDROID)) {
      expect(ROLES.map((role) => packIcon(pack, role))).toEqual(names);
      expect(ROLES.map((role) => packIcon(pack, role, true))).toEqual(names.map((name) => `${name}Filled`));
    }
  });

  it('draw every pack icon from a Material Symbols path', () => {
    const path = /^[Mm][0-9MmLlHhVvCcSsQqTtAaZz.,\s-]+$/;
    for (const pack of Object.keys(ANDROID)) {
      for (const role of ROLES) {
        for (const filled of [false, true]) {
          const name = packIcon(pack, role, filled);
          expect(iconPath(name), `${pack} ${name}`).toMatch(path);
          expect(iconPath(name)).toBe(name in symbols ? symbols[name as keyof typeof symbols] : packSymbols[name as keyof typeof packSymbols]);
        }
      }
    }
    // The default pack stays inline in icons.ts; the pack table adds only the other packs' symbols.
    for (const name of Object.keys(packSymbols)) expect(name in symbols, name).toBe(false);
  });

  it('fall back to the default pack for a missing or unknown name', () => {
    for (const pack of [null, undefined, '', 'NEON', 'constructor', 7]) {
      expect(ROLES.map((role) => packIcon(pack, role))).toEqual(ANDROID.ROUNDED);
    }
    expect(packIcon(defaults().iconPack, 'library', true)).toBe('menuBookFilled');
  });

  it('keep the chosen pack in the saved look and through a backup', async () => {
    const db = await open();
    await saveOverrides(db, { ...defaults(), iconPack: 'PLAYFUL_POP' });
    const backup = parse(await exportBackup(db, 100));
    if (backup.kind !== 'ok') throw new Error('invalid export');
    const restored = await open();
    await restoreBackup(restored, backup.contents, 100, () => 'id');
    const { overrides } = await readLook(restored);
    expect(overrides.iconPack).toBe('PLAYFUL_POP');
    expect(packIcon(overrides.iconPack, 'settings', true)).toBe('paletteFilled');
    db.close(); restored.close();
  });
});
