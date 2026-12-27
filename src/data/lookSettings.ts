// Stored look: Android's `ui_style` and `theme` names, unparsed, so restores keep unknown values.
import { hasCustomizations, keptAcrossPresets, parseOverrides, serializeOverrides, type UiVariantOverrides } from '../domain/uiVariants.ts';
import { styleName, type PickUndo, type StyleName } from '../models/uiStyles.ts';
import { transact } from './db.ts';

const text = (value: unknown) => typeof value === 'string' ? value : null;

export async function readLook(db: IDBDatabase): Promise<{ style: string | null; theme: string | null; overrides: UiVariantOverrides }> {
  const requests = await transact(db, 'settings', 'readonly', (tx) => {
    const store = tx.objectStore('settings');
    return { style: store.get('ui_style'), theme: store.get('theme'), overrides: store.get('ui_variant_overrides') };
  });
  return { style: text(requests.style.result), theme: text(requests.theme.result), overrides: parseOverrides(text(requests.overrides.result)) };
}

// The Customizer's Apply (Android's setVariantOverrides): no customization stores nothing.
export async function saveOverrides(db: IDBDatabase, overrides: UiVariantOverrides): Promise<void> {
  await transact(db, 'settings', 'readwrite', (tx) => {
    const store = tx.objectStore('settings');
    if (hasCustomizations(overrides)) store.put(serializeOverrides(overrides), 'ui_variant_overrides');
    else store.delete('ui_variant_overrides');
  });
}

// A few choices changed in one transaction (the Aa sheet, Show & hide's Home switches): a second
// change never reads the overrides before the first is written.
export async function patchOverrides(db: IDBDatabase, patch: UiVariantOverrides): Promise<void> {
  await transact(db, 'settings', 'readwrite', (tx) => {
    const store = tx.objectStore('settings'), saved = store.get('ui_variant_overrides');
    saved.onsuccess = () => {
      const next = { ...parseOverrides(text(saved.result)), ...patch };
      if (hasCustomizations(next)) store.put(serializeOverrides(next), 'ui_variant_overrides');
      else store.delete('ui_variant_overrides');
    };
  });
}

// Android's selectPresetStyle, then DYNAMIC → SYSTEM, in one transaction. A new style resets the
// customizations that do not carry across styles; only then is there something to undo.
export async function pickStyle(db: IDBDatabase, chosen: StyleName): Promise<PickUndo | null> {
  let undo: PickUndo | null = null;
  await transact(db, 'settings', 'readwrite', (tx) => {
    const store = tx.objectStore('settings');
    const style = store.get('ui_style'), theme = store.get('theme'), overrides = store.get('ui_variant_overrides');
    overrides.onsuccess = () => {
      const current = text(style.result), saved = text(overrides.result);
      const wasDynamic = theme.result === 'DYNAMIC';
      if (wasDynamic) store.put('SYSTEM', 'theme');
      if (styleName(current) === chosen) return;
      const before = parseOverrides(saved), kept = keptAcrossPresets(before);
      if (serializeOverrides(kept) !== serializeOverrides(before)) undo = { style: current, overrides: saved, wasDynamic };
      store.put(chosen, 'ui_style');
      if (hasCustomizations(kept)) store.put(serializeOverrides(kept), 'ui_variant_overrides');
      else store.delete('ui_variant_overrides');
    };
  });
  return undo;
}

export async function undoPick(db: IDBDatabase, undo: PickUndo): Promise<void> {
  await transact(db, 'settings', 'readwrite', (tx) => {
    const store = tx.objectStore('settings');
    for (const [key, value] of [['ui_style', undo.style], ['ui_variant_overrides', undo.overrides]] as const) {
      if (value === null) store.delete(key); else store.put(value, key);
    }
    if (undo.wasDynamic) store.put('DYNAMIC', 'theme');
  });
}
