// Android's Style Customizer on the web (docs/DESIGN.md §3, W-138): tiles change a draft drawn in
// place, Apply saves it for every screen and reload, Reset offers Undo, and leaving asks first.
import { expect, test, type Page } from '@playwright/test';
import { defaults, serializeOverrides } from '../src/domain/uiVariants.ts';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

const rootVar = (page: Page, name: string) => page.evaluate((key) => getComputedStyle(document.documentElement).getPropertyValue(key).trim(), name);
const draftVar = (page: Page, name: string) => page.locator('.customizer').evaluate((node, key) => getComputedStyle(node).getPropertyValue(key).trim(), name);
// A colour as the browser draws it, whether written as hex or rgba().
const drawn = (page: Page, colour: string) => page.evaluate((value) => {
  const probe = document.createElement('i');
  probe.style.color = value;
  document.body.append(probe);
  const result = getComputedStyle(probe).color;
  probe.remove();
  return result;
}, colour);

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
      await installFixture(page);
    });

    test('Settings opens it; a tile changes the draft, Apply draws it everywhere and after a reload', async ({ page }) => {
      await page.goto('/settings');
      const before = await rootVar(page, '--kl-accent');
      const row = page.getByRole('button', { name: strings.settings_customize_theme }), pill = row.locator('.pill');
      await expect(pill).toHaveCount(0);
      await row.click();
      await expect(page).toHaveURL(/\/settings\/style-customizer$/);
      const screen = page.locator('.customizer');
      await expect(screen.getByRole('heading', { name: strings.customizer_title })).toBeVisible();
      const apply = screen.getByRole('button', { name: strings.customizer_apply, exact: true });
      await expect(apply).toBeDisabled();
      const teal = screen.getByRole('radio', { name: strings.web_accent_teal });
      await teal.click();
      await expect(teal).toHaveAttribute('aria-checked', 'true');
      // The draft is drawn on the screen itself; nothing else changes before Apply.
      await expect.poll(() => draftVar(page, '--kl-accent')).not.toBe(before);
      expect(await rootVar(page, '--kl-accent')).toBe(before);
      await expect(screen.locator('header')).toContainText(strings.settings_custom_badge);
      await apply.click();
      await expect(apply).toBeDisabled();
      await expect.poll(() => rootVar(page, '--kl-accent')).not.toBe(before);
      const after = await rootVar(page, '--kl-accent');
      // Nothing unapplied: back leaves without asking.
      await screen.getByRole('button', { name: strings.reader_back }).click();
      await expect(page).toHaveURL(/\/settings$/);
      await expect(pill).toHaveText(strings.settings_custom_badge);
      await page.reload();
      expect(await rootVar(page, '--kl-accent')).toBe(after);
      await expect(pill).toHaveText(strings.settings_custom_badge);
      await page.goto('/settings/style-customizer');
      await expect(page.locator('.customizer').getByRole('radio', { name: strings.web_accent_teal })).toHaveAttribute('aria-checked', 'true');
      // Reset draws the style's own look at once, though the page under it is still customized (W-140).
      await page.locator('.customizer').getByRole('button', { name: strings.customizer_reset, exact: true }).click();
      const plain = await drawn(page, before);
      await expect.poll(async () => drawn(page, await draftVar(page, '--kl-accent'))).toBe(plain);
      expect(await rootVar(page, '--kl-accent')).toBe(after);
    });

    test('a restored backup brings its customizations back', async ({ page }) => {
      await page.goto('/settings');
      const before = await rootVar(page, '--kl-accent');
      const overrides = serializeOverrides({ ...defaults(), accentColor: 'CORAL', lyricsHeaderStyle: 'CLASSIC' });
      const backup = JSON.stringify({ app: 'kuki-labu', format: 1, createdAt: 0, settings: { ui_variant_overrides: overrides } });
      await page.getByLabel(strings.settings_backup_restore).setInputFiles({ name: 'look.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
      const sheet = page.getByRole('dialog', { name: strings.backup_restore_title });
      await sheet.getByRole('button', { name: strings.backup_restore_action, exact: true }).click();
      await expect.poll(() => rootVar(page, '--kl-accent')).not.toBe(before);
      await expect(page.getByRole('button', { name: strings.settings_customize_theme }).locator('.pill')).toHaveText(strings.settings_custom_badge);
      await page.goto('/reader/houbungla/39');
      await expect(page.locator('article[data-header="CLASSIC"]')).toBeVisible();
    });

    test('the Theme screen opens it; tabs follow taps and swipes; Reset offers Undo; leaving asks first', async ({ page }) => {
      await page.goto('/settings/ui-style-studio');
      const before = await rootVar(page, '--kl-accent');
      await page.locator('.studio').getByRole('button', { name: strings.settings_customize_theme }).click();
      const screen = page.locator('.customizer'), tabs = screen.locator('.tabs');
      const tab = (name: string) => tabs.getByRole('button', { name, exact: true });
      await expect(tab(strings.customizer_tab_surface)).toHaveAttribute('aria-pressed', 'true');
      // A sideways drag over the cards turns the tab.
      const head = (await screen.locator('.card h2').first().boundingBox())!;
      const y = head.y + head.height / 2;
      await page.mouse.move(viewport.width * 0.85, y); await page.mouse.down();
      await page.mouse.move(viewport.width * 0.2, y, { steps: 8 }); await page.mouse.up();
      await expect(tab(strings.customizer_tab_sliders)).toHaveAttribute('aria-pressed', 'true');
      await expect(screen.getByRole('radiogroup', { name: strings.customizer_list_density })).toBeVisible();
      await tab(strings.customizer_tab_lyrics).click();
      await expect(tab(strings.customizer_tab_lyrics)).toHaveAttribute('aria-pressed', 'true');
      await screen.getByRole('radio', { name: strings.header_classic }).click();
      await tab(strings.customizer_tab_surface).click();
      await screen.getByRole('radio', { name: strings.web_accent_violet }).click();
      // Reset clears the theme picks, keeps the lyrics ones, and offers Undo.
      await screen.getByRole('button', { name: strings.customizer_reset, exact: true }).click();
      const note = screen.getByRole('status');
      await expect(note).toContainText(strings.theme_customizations_reset);
      await expect(screen.getByRole('radio', { name: strings.web_accent_violet })).toHaveAttribute('aria-checked', 'false');
      await note.getByRole('button', { name: strings.undo }).click();
      await expect(screen.getByRole('radio', { name: strings.web_accent_violet })).toHaveAttribute('aria-checked', 'true');
      await expect(note).toBeHidden();
      // Unapplied picks: back asks; Keep editing stays, Discard leaves without saving.
      await screen.getByRole('button', { name: strings.reader_back }).click();
      const sheet = page.getByRole('dialog', { name: strings.customizer_discard_title });
      await expect(sheet).toContainText(strings.customizer_discard_body);
      await sheet.getByRole('button', { name: strings.customizer_keep_editing }).last().click();
      await expect(sheet).toBeHidden();
      await expect(page).toHaveURL(/\/settings\/style-customizer$/);
      await screen.getByRole('button', { name: strings.reader_back }).click();
      await sheet.getByRole('button', { name: strings.customizer_discard_action, exact: true }).click();
      await expect(page).toHaveURL(/\/settings\/ui-style-studio$/);
      expect(await rootVar(page, '--kl-accent')).toBe(before);
      await page.goto('/reader/houbungla/39');
      await expect(page.locator('article[data-header="COMPACT"]')).toBeVisible();
    });

    test('browser Back with unapplied picks asks; Keep editing keeps the draft, Discard leaves', async ({ page }) => {
      await page.goto('/settings');
      const before = await rootVar(page, '--kl-accent');
      await page.getByRole('button', { name: strings.settings_customize_theme }).click();
      const screen = page.locator('.customizer'), teal = screen.getByRole('radio', { name: strings.web_accent_teal });
      await teal.click();
      await expect(teal).toHaveAttribute('aria-checked', 'true');
      // Back (browser or Android) puts the entry back and asks instead of dropping the draft.
      await page.goBack();
      const sheet = page.getByRole('dialog', { name: strings.customizer_discard_title });
      await expect(sheet).toContainText(strings.customizer_discard_body);
      await expect(page).toHaveURL(/\/settings\/style-customizer$/);
      await sheet.getByRole('button', { name: strings.customizer_keep_editing }).last().click();
      await expect(sheet).toBeHidden();
      await expect(teal).toHaveAttribute('aria-checked', 'true');
      await expect(screen.getByRole('button', { name: strings.customizer_apply, exact: true })).toBeEnabled();
      // Asked again, Discard leaves once, to the screen it came from, without saving.
      await page.goBack();
      await sheet.getByRole('button', { name: strings.customizer_discard_action, exact: true }).click();
      await expect(page).toHaveURL(/\/settings$/);
      await expect(screen).toHaveCount(0);
      await expect(sheet).toHaveCount(0);
      expect(await rootVar(page, '--kl-accent')).toBe(before);
      // Nothing is trapped: Forward reopens a fresh Customizer whose Back leaves at once.
      await page.goForward();
      await expect(screen.getByRole('radio', { name: strings.web_accent_teal })).toHaveAttribute('aria-checked', 'false');
      await page.goBack();
      await expect(page).toHaveURL(/\/settings$/);
      await expect(sheet).toHaveCount(0);
    });

    test('every tab fits the width with full-size targets', async ({ page }) => {
      await page.goto('/settings/style-customizer');
      const screen = page.locator('.customizer');
      for (const name of [strings.customizer_tab_surface, strings.customizer_tab_sliders, strings.customizer_tab_icons, strings.customizer_tab_lyrics]) {
        await screen.locator('.tabs').getByRole('button', { name, exact: true }).click();
        await expect(screen.getByRole('radio').first()).toBeVisible();
        const drawn = await page.evaluate(() => ({
          fits: document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.customizer .card')].every((card) => card.scrollWidth <= card.clientWidth + 1),
          small: [...document.querySelectorAll<HTMLElement>('.customizer button, .customizer input')].filter((node) => {
            const box = node.getBoundingClientRect();
            return box.width > 0 && (box.height < 44 || box.width < 44);
          }).map((node) => node.textContent || node.getAttribute('aria-label')),
        }));
        expect(drawn, name).toEqual({ fits: true, small: [] });
        if (name !== strings.customizer_tab_lyrics) continue;
        // Lyrics page layout: all ten layouts as two-column tiles, each drawn as the Aa sheet draws it.
        const layouts = screen.locator('.card').filter({ hasText: strings.customizer_lyrics_page_layout });
        await expect(layouts.getByRole('radio')).toHaveCount(10);
        await expect(layouts.locator('.sketch')).toHaveCount(10);
      }
    });
  });
}

for (const width of [320, 375]) {
  test(`Lyrics page layout tiles: ten sketches, two columns, nothing clipped at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 }); await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFixture(page);
    await page.goto('/settings/style-customizer');
    const screen = page.locator('.customizer');
    await screen.locator('.tabs').getByRole('button', { name: strings.customizer_tab_lyrics, exact: true }).click();
    const tiles = screen.locator('.card').filter({ hasText: strings.customizer_lyrics_page_layout }).getByRole('radio');
    await expect(tiles).toHaveCount(10);
    const drawn = await tiles.evaluateAll((items) => items.map((tile) => {
      const box = tile.getBoundingClientRect(), sketch = tile.querySelector('.sketch')!.getBoundingClientRect();
      const clipped = [...tile.querySelectorAll('*')].some((node) => node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).overflow !== 'visible');
      return { left: Math.round(box.left), right: box.right, sketch: sketch.width > 0 && sketch.right <= box.right + 0.5, clipped };
    }));
    expect(new Set(drawn.map((tile) => tile.left)).size).toBe(2);
    expect(drawn.every((tile) => tile.right <= width && tile.sketch && !tile.clipped)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
