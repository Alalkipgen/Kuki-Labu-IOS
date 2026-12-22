// library (docs/DESIGN.md §5) on the built app with the synthetic fixture.
import { expect, test } from '@playwright/test';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

test('books, both sorts and opening a hymn', async ({ page }) => {
  await installFixture(page);
  await page.goto('/');
  const library = page.locator('.library');
  await expect(library.getByRole('link').first()).toHaveAttribute('href', '/reader/houbungla/1');
  await library.getByRole('button', { name: 'Ladeilhen' }).click();
  await expect(library.getByRole('link').first()).toHaveAttribute('href', '/reader/ladeilhen/1');
  await library.getByRole('button', { name: 'Sort by title' }).click();
  await expect(library.getByRole('button', { name: 'Sort by title' })).toHaveAttribute('aria-pressed', 'true');
  await library.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/reader\/ladeilhen\/\d+$/);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(library.getByRole('button', { name: 'Ladeilhen' })).toHaveAttribute('aria-pressed', 'true');
});
