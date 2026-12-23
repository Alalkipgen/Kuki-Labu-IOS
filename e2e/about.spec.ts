import { expect, test } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`About and offline licences at ${viewport.width}x${viewport.height}`, async ({ page, context }) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFixture(page); await page.goto('/settings');
    await page.getByRole('button', { name: strings.settings_about, exact: true }).click();
    let dialog = page.getByRole('dialog', { name: strings.settings_about });
    await expect(dialog).toBeVisible(); await expect(dialog).toContainText(strings.app_name);
    await expect(dialog).toContainText('1.0.3');
    const source = dialog.getByRole('link', { name: strings.about_source_code });
    const privacy = dialog.getByRole('link', { name: strings.about_privacy_policy });
    await expect(source).toHaveAttribute('href', 'https://github.com/Alalkipgen/Kuki-Labu');
    await expect(privacy).toHaveAttribute('href', 'https://alalkipgen.github.io/Kuki-Labu/privacy.html');
    await expect(source).toHaveAttribute('rel', 'noopener noreferrer'); await expect(privacy).toHaveAttribute('rel', 'noopener noreferrer');
    const box = await source.boundingBox(); expect(box).not.toBeNull(); expect(box!.height).toBeGreaterThanOrEqual(44);
    await context.setOffline(true);
    await dialog.getByRole('button', { name: strings.licences_title }).click();
    dialog = page.getByRole('dialog', { name: strings.licences_sheet_title }); await expect(dialog).toBeVisible();
    for (const label of [strings.licence_apache, strings.licence_ofl, strings.web_licence_svelte, strings.web_licence_fflate]) {
      await dialog.getByRole('button', { name: label, exact: false }).click();
      const text = page.locator('dialog pre'); await expect(text).toBeVisible(); expect((await text.textContent())!.length).toBeGreaterThan(500);
      await page.getByRole('button', { name: strings.licences_back_to_list }).click();
      dialog = page.getByRole('dialog', { name: strings.licences_sheet_title });
    }
    await dialog.getByRole('button', { name: strings.licences_back_to_about }).click();
    dialog = page.getByRole('dialog', { name: strings.settings_about }); await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: strings.settings_close }).click();
    await expect(page.getByRole('button', { name: strings.settings_about, exact: true })).toBeFocused();
    await page.getByRole('button', { name: strings.settings_about, exact: true }).click();
    dialog = page.getByRole('dialog', { name: strings.settings_about });
    const openBook = dialog.getByRole('button', { name: /^See .+ in the Library$/ }).first();
    await expect(openBook).toBeVisible(); await openBook.click();
    await expect(page.getByRole('link', { name: strings.tab_library, exact: true })).toHaveAttribute('aria-current', 'page');
  });
}
