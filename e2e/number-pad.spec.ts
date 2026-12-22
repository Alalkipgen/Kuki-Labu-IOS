// number-jump keypad (docs/DESIGN.md §5) on the built app with the synthetic fixture.
import { expect, test } from '@playwright/test';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

test('type a number, see its title, open it', async ({ page }) => {
  await installFixture(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Go to hymn number' }).click();
  const sheet = page.getByRole('dialog', { name: 'Hymn number' });
  const open = sheet.getByRole('button', { name: 'Open' });
  await expect(open).toBeDisabled();
  for (const digit of ['9', '9', '9']) await sheet.getByRole('button', { name: digit, exact: true }).click();
  await expect(sheet.getByText('No hymn 999')).toBeVisible();
  await sheet.getByRole('button', { name: 'Delete digit' }).click({ delay: 700 });
  await sheet.getByRole('button', { name: '2', exact: true }).click();
  await expect(sheet.getByText('Houbungla · Hymn 2')).toBeVisible();
  await sheet.getByRole('button', { name: 'Ladeilhen' }).click();
  await expect(sheet.getByText('Ladeilhen · Hymn 2')).toBeVisible();
  await open.click();
  await expect(page).toHaveURL(/\/reader\/ladeilhen\/2$/);
  await expect(sheet).toHaveCount(0);
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Go to hymn number' }).click();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
});
