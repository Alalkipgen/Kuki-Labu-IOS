import { expect, test } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { styleTokens } from '../src/theme/tokens.gen.ts';
import { cssColor, UI_STYLES } from '../src/theme/tokens.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

test('a restored look is drawn at once and survives a reload', async ({ page }) => {
  await installFixture(page); await page.goto('/settings');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-style', 'LIQUID_GLASS');
  const backup = JSON.stringify({ app: 'kuki-labu', format: 1, createdAt: 0, settings: { ui_style: 'NEO_BRUTAL', theme: 'DYNAMIC' } });
  await page.getByLabel(strings.settings_backup_restore).setInputFiles({ name: 'look.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  const sheet = page.getByRole('dialog', { name: strings.backup_restore_title });
  await sheet.getByRole('button', { name: strings.backup_restore_action, exact: true }).click();
  await expect(html).toHaveAttribute('data-style', 'NEO_BRUTAL');
  await expect(html).toHaveAttribute('data-theme', 'DYNAMIC');
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--kl-bg').trim());
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', await background());
  await page.reload();
  await expect(html).toHaveAttribute('data-style', 'NEO_BRUTAL');
  await expect(html).toHaveAttribute('data-theme', 'DYNAMIC');
});

test('every style draws its own tokens without sideways scrolling', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 480 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await installFixture(page); await page.goto('/settings');
  for (const style of UI_STYLES) {
    await page.evaluate((value) => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user'); open.onerror = () => reject(open.error);
      open.onsuccess = () => { const db = open.result, tx = db.transaction('settings', 'readwrite');
        tx.objectStore('settings').put(value, 'ui_style');
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => reject(tx.error);
      };
    }), style);
    await page.goto('/reader/houbungla/39');
    await expect(page.locator('html')).toHaveAttribute('data-style', style);
    await expect(page.locator('[data-line]').first()).toBeVisible();
    // The stylesheet writes opaque colours as hex, so compare the parsed colours.
    const drawn = await page.evaluate((expected) => {
      const parsed = (value: string) => { const probe = document.createElement('i'); probe.style.color = value; return probe.style.color; };
      return {
        bg: parsed(getComputedStyle(document.documentElement).getPropertyValue('--kl-bg').trim()) === parsed(expected),
        meta: parsed(document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? '') === parsed(expected),
        fits: document.documentElement.scrollWidth <= window.innerWidth + 1,
      };
    }, cssColor(styleTokens[style].spec.canvasBg));
    expect(drawn, style).toEqual({ bg: true, meta: true, fits: true });
  }
});
