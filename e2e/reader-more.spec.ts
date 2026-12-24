// The reader's ⋮ sheet as on Android (docs/DESIGN.md §6, W-137): Add to setlist, Add to collection,
// Lyric card, Share text, Copy, Share chords and Import chords.
import { expect, test, type Page } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

type Probe = { shared: string[]; copied: string[]; mode: 'ok' | 'abort' | 'none' };
const probe = (page: Page) => page.evaluate(() => (window as unknown as { __probe: Probe }).__probe);
const setMode = (page: Page, mode: Probe['mode']) => page.evaluate((value) => { (window as unknown as { __probe: Probe }).__probe.mode = value; }, mode);

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`More options shares, copies and adds to setlists and collections at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.addInitScript(() => {
      const probe: Probe = { shared: [], copied: [], mode: 'ok' };
      (window as unknown as { __probe: Probe }).__probe = probe;
      Object.defineProperty(Navigator.prototype, 'share', { configurable: true, get: () => probe.mode === 'none' ? undefined : async (data: ShareData) => {
        if (probe.mode === 'abort') throw new DOMException('Share cancelled', 'AbortError');
        probe.shared.push(data.text ?? '');
      } });
      Object.defineProperty(Navigator.prototype, 'clipboard', { configurable: true, get: () => ({ writeText: async (text: string) => { probe.copied.push(text); } }) });
    });
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFixture(page); await page.goto('/reader/houbungla/39');
    const title = (await page.locator('article h1').first().textContent())!.trim();
    const open = async () => { await page.getByRole('button', { name: strings.reader_more_options }).click(); return page.getByRole('dialog', { name: strings.reader_more_options }); };

    // The sheet: the hymn, then every Android row at least 48 px tall.
    let sheet = await open();
    await expect(sheet.getByText(title, { exact: true })).toBeVisible();
    for (const name of [strings.reader_add_to_setlist, strings.reader_add_to_collection, strings.reader_lyric_card, strings.reader_share, strings.reader_copy, strings.reader_share_chords]) {
      const row = sheet.getByRole('button', { name, exact: true });
      await row.scrollIntoViewIfNeeded();
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    }
    await expect(sheet.getByLabel(strings.reader_import_chords)).toHaveAttribute('type', 'file');

    // Share text: the number, title and first verse; a dismissed share sheet is not an error.
    await sheet.getByRole('button', { name: strings.reader_share }).click();
    await expect(sheet).toBeHidden();
    await expect.poll(async () => (await probe(page)).shared.length).toBe(1);
    expect((await probe(page)).shared[0]).toMatch(new RegExp(`^39\\. .+\\n\\n.+`));
    await setMode(page, 'abort');
    await (await open()).getByRole('button', { name: strings.reader_share }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByText(strings.web_share_text_failed)).toHaveCount(0);

    // Copy: the whole hymn, confirmed with Copied.
    await (await open()).getByRole('button', { name: strings.reader_copy }).click();
    await expect(page.getByRole('status').filter({ hasText: strings.reader_copied })).toBeVisible();
    const copied = (await probe(page)).copied[0];
    expect(copied.startsWith('39. ')).toBe(true);
    expect(copied).toContain('\n\n1\n');
    // No share sheet: Share text copies instead.
    await setMode(page, 'none');
    await (await open()).getByRole('button', { name: strings.reader_share }).click();
    await expect.poll(async () => (await probe(page)).copied.length).toBe(2);

    // Add to setlist: none yet, so the name field is open; then ✓ Added and not tappable.
    await (await open()).getByRole('button', { name: strings.reader_add_to_setlist }).click();
    sheet = page.getByRole('dialog', { name: strings.reader_add_to_setlist });
    await expect(sheet.getByText(strings.setlists_empty_title)).toBeVisible();
    await sheet.getByLabel(strings.setlists_name_label).fill('Sunday');
    await sheet.getByRole('button', { name: strings.setlists_create }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: 'Added to Sunday' })).toBeVisible();
    await (await open()).getByRole('button', { name: strings.reader_add_to_setlist }).click();
    await expect(sheet.getByText(strings.reader_in_setlist, { exact: true })).toBeVisible();
    await expect(sheet.getByRole('button', { name: /Sunday/ })).toHaveCount(0);
    await sheet.getByRole('button', { name: strings.setlists_new }).click();
    await sheet.getByLabel(strings.setlists_name_label).fill('Youth night');
    await sheet.getByRole('button', { name: strings.setlists_create }).click();
    await (await open()).getByRole('button', { name: strings.reader_add_to_setlist }).click();
    await expect(sheet.getByText(strings.reader_in_setlist, { exact: true })).toHaveCount(2);
    await sheet.getByRole('button', { name: strings.jump_close }).click();

    // Add to collection: a new one holds the hymn and fills the heart; checkboxes leave the sheet open.
    const heart = page.getByRole('button', { name: strings.reader_fav_remove });
    await expect(heart).toHaveCount(0);
    await (await open()).getByRole('button', { name: strings.reader_add_to_collection }).click();
    sheet = page.getByRole('dialog', { name: strings.reader_add_to_collection });
    await expect(sheet.getByText(strings.collections_hint)).toBeVisible();
    await sheet.getByLabel(strings.setlists_name_label).fill('Christmas');
    await sheet.getByRole('button', { name: strings.setlists_create }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Added to Christmas' })).toBeVisible();
    await expect(heart).toHaveAttribute('aria-pressed', 'true');
    await (await open()).getByRole('button', { name: strings.reader_add_to_collection }).click();
    const box = sheet.getByRole('checkbox', { name: /Christmas/ });
    await expect(box).toBeChecked();
    await box.click();
    await expect(box).not.toBeChecked();
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: strings.collections_new }).click();
    await sheet.getByLabel(strings.setlists_name_label).fill('christmas ');
    await expect(sheet.getByRole('alert')).toHaveText(strings.collection_name_taken);
    await expect(sheet.getByRole('button', { name: strings.setlists_create })).toBeDisabled();
  });
}
