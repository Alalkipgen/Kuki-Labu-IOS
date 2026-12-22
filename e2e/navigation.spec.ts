// Tabs and the screen over them (docs/DESIGN.md §2), on the built app in WebKit.
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // The Home Screen app; a browser tab gets the install guide.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true }));
});

test('tabs switch without piling up history', async ({ page }) => {
  await page.goto('/');
  const bar = page.getByRole('navigation');
  await expect(bar.getByRole('link', { name: 'Library' })).toHaveAttribute('aria-current', 'page');
  await bar.getByRole('link', { name: 'Search' }).click();
  await expect(page).toHaveURL('/search');
  await expect(page.getByRole('heading', { level: 1, name: 'Search' })).toBeVisible();
  await bar.getByRole('link', { name: 'Saved' }).click();
  await expect(bar.getByRole('link', { name: 'Saved' })).toHaveAttribute('aria-current', 'page');
  expect(await page.evaluate(() => history.length)).toBe(2); // about:blank and the app
});

test('a reader link opens over the tabs and Back returns to the Library', async ({ page }) => {
  await page.goto('/reader/houbungla/1');
  await expect(page.getByRole('navigation')).toBeHidden();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('navigation')).toBeVisible();
});

test.describe('outside the Home Screen app', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => false }));
  });

  test('a browser tab shows the install guide without the tabs', async ({ page }) => {
    await page.goto('/search');
    await expect(page.getByRole('heading', { name: 'Add Kuki Labu to your Home Screen' })).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(0);
  });
});
