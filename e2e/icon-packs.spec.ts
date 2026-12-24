// Android's icon packs (AppIcons.kt, W-139): picked on the Customizer's Icons tab, they swap the tab
// bar, the Search field and the favourite hearts at once, after a reload, offline and from a backup.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { defaults, serializeOverrides } from '../src/domain/uiVariants.ts';
import { iconPath, packIcon, type PackRole } from '../src/theme/iconPacks.ts';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

const drawn = (icon: Locator) => icon.locator('path').getAttribute('d');
const tabIcon = (page: Page, path: string) => page.locator(`nav a[href="${path}"] svg`);
const PACK_NAMES: Record<string, string> = {
  ROUNDED: strings.web_icons_rounded, OUTLINED: strings.web_icons_outlined, FILLED: strings.web_icons_filled,
  SHARP: strings.web_icons_sharp, WORSHIP_CLASSIC: strings.web_icons_worship_classic, PLAYFUL_POP: strings.web_icons_playful_pop,
};

// The tab bar on Settings: Settings is the selected tab and shows the filled twin.
async function expectTabs(page: Page, pack: string): Promise<void> {
  const tabs: [string, PackRole][] = [['/', 'library'], ['/search', 'search'], ['/saved', 'saved'], ['/settings', 'settings']];
  for (const [path, role] of tabs) {
    await expect.poll(() => drawn(tabIcon(page, path)), `${pack} ${role}`).toBe(iconPath(packIcon(pack, role, role === 'settings')));
  }
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
      await installFixture(page);
    });

    test('the Icons tab previews every pack; Apply swaps the icons at once and keeps them after a reload and offline', async ({ page, context }) => {
      await page.goto('/settings');
      await expectTabs(page, 'ROUNDED');
      await page.goto('/settings/style-customizer');
      const screen = page.locator('.customizer');
      await screen.locator('.tabs').getByRole('button', { name: strings.customizer_tab_icons, exact: true }).click();
      const group = screen.getByRole('radiogroup', { name: strings.customizer_icon_pack });
      await expect(group.getByRole('radio')).toHaveCount(6);
      // Each tile draws its own Library, Search, favourite and Settings icons.
      for (const [pack, name] of Object.entries(PACK_NAMES)) {
        const icons = group.getByRole('radio', { name }).locator('.pack svg');
        await expect(icons).toHaveCount(4);
        const roles: PackRole[] = ['library', 'search', 'favourite', 'settings'];
        for (const [index, role] of roles.entries()) expect(await drawn(icons.nth(index)), `${pack} ${role}`).toBe(iconPath(packIcon(pack, role, role === 'favourite')));
      }
      await expect(group.getByRole('radio', { name: strings.web_icons_rounded })).toHaveAttribute('aria-checked', 'true');
      const sacred = group.getByRole('radio', { name: strings.web_icons_worship_classic });
      await sacred.click();
      await expect(sacred).toHaveAttribute('aria-checked', 'true');
      await screen.getByRole('button', { name: strings.customizer_apply, exact: true }).click();
      await expect(screen.getByRole('button', { name: strings.customizer_apply, exact: true })).toBeDisabled();
      await screen.getByRole('button', { name: strings.reader_back }).click();
      await expect(page).toHaveURL(/\/settings$/);
      await expectTabs(page, 'WORSHIP_CLASSIC');
      // The Search field and the favourite hearts follow the pack too.
      await page.goto('/search');
      await expect.poll(() => drawn(page.locator('form.field svg').first())).toBe(iconPath('travelExplore'));
      await page.goto('/saved');
      await expect.poll(() => drawn(page.locator('.empty .heart svg'))).toBe(iconPath('volunteerActivism'));
      await page.goto('/settings');
      await page.reload();
      await expectTabs(page, 'WORSHIP_CLASSIC');
      // Offline, from the service worker: the pack is still drawn.
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
        if (navigator.serviceWorker.controller) return;
        await new Promise((done) => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
      });
      await context.setOffline(true);
      const reload = await page.reload();
      expect(reload?.fromServiceWorker()).toBe(true);
      await expectTabs(page, 'WORSHIP_CLASSIC');
      await context.setOffline(false);
    });

    test('a restored backup brings its icon pack back, hearts included', async ({ page }) => {
      await page.goto('/settings');
      await expectTabs(page, 'ROUNDED');
      const overrides = serializeOverrides({ ...defaults(), iconPack: 'PLAYFUL_POP' });
      const backup = JSON.stringify({ app: 'kuki-labu', format: 1, createdAt: 0, settings: { ui_variant_overrides: overrides } });
      await page.getByLabel(strings.settings_backup_restore).setInputFiles({ name: 'icons.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
      const sheet = page.getByRole('dialog', { name: strings.backup_restore_title });
      await sheet.getByRole('button', { name: strings.backup_restore_action, exact: true }).click();
      await expectTabs(page, 'PLAYFUL_POP');
      await page.goto('/reader/houbungla/39');
      const add = page.getByRole('button', { name: strings.reader_fav_add });
      await expect.poll(() => drawn(add)).toBe(iconPath('kidStar'));
      await add.click();
      const remove = page.getByRole('button', { name: strings.reader_fav_remove });
      await expect(remove).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => drawn(remove)).toBe(iconPath('kidStarFilled'));
      await page.goto('/settings/style-customizer');
      const screen = page.locator('.customizer');
      await screen.locator('.tabs').getByRole('button', { name: strings.customizer_tab_icons, exact: true }).click();
      await expect(screen.getByRole('radio', { name: strings.web_icons_playful_pop })).toHaveAttribute('aria-checked', 'true');
    });
  });
}
