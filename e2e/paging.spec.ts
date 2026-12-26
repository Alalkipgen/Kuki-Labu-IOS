// Android's CategoryPager on the web (docs/DESIGN.md §5, W-137): Library books, Search filters and
// Saved tabs follow a sideways drag; the left edge, controls and vertical drags are left alone.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

// A height inside `area` where a drag starting at `x` lands on page content, not a control.
async function freeY(area: Locator, x: number): Promise<number> {
  return area.evaluate((node, at) => {
    const box = node.getBoundingClientRect();
    for (let y = box.top + 8; y < Math.min(box.bottom, innerHeight - 90); y += 6) {
      const hit = document.elementFromPoint(at, y);
      if (hit && node.contains(hit) && !hit.closest('input, textarea, select, button, label, summary, [contenteditable], a:not([data-row])')) return y;
    }
    throw new Error('no free spot');
  }, x);
}
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up();
}

// A synthetic touch pointer event at a point; every touch has its own pointerId, as on iOS.
async function touch(page: Page, id: number, type: string, x: number, y: number): Promise<void> {
  await page.evaluate(([id, type, x, y]) => {
    document.elementFromPoint(x, y)?.dispatchEvent(new PointerEvent(type, {
      pointerId: id, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0,
      buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true,
    }));
  }, [id, type, x, y] as const);
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  const left = viewport.width * 0.85, right = viewport.width * 0.2;
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
      await installFixture(page);
    });

    test('Library pages between books, from rows but not the edge, controls or vertical drags', async ({ page }) => {
      await page.goto('/');
      const library = page.locator('.library'), list = library.locator('.list');
      const book = (name: string) => library.getByRole('button', { name, exact: true });
      await expect(book('Houbungla')).toHaveAttribute('aria-pressed', 'true');
      // A drag over a hymn row turns the page and never opens the row.
      const row = list.locator('a[data-row]').first();
      const y = (await row.boundingBox())!.y + 20;
      await drag(page, { x: left, y }, { x: right, y });
      await expect(book('Ladeilhen')).toHaveAttribute('aria-pressed', 'true');
      await expect(list.locator('a[data-row]').first()).toHaveAttribute('href', '/reader/ladeilhen/1');
      await expect(page).toHaveURL(/\/$/);
      await drag(page, { x: left, y }, { x: right, y });
      await expect(book('Lachom')).toHaveAttribute('aria-pressed', 'true');
      // The last book has no next page; the drag springs back.
      await drag(page, { x: left, y }, { x: right, y });
      await expect(book('Lachom')).toHaveAttribute('aria-pressed', 'true');
      await drag(page, { x: right, y }, { x: left, y });
      await expect(book('Ladeilhen')).toHaveAttribute('aria-pressed', 'true');
      // iOS keeps the left edge for its back swipe.
      await drag(page, { x: 10, y }, { x: viewport.width * 0.9, y });
      await expect(book('Ladeilhen')).toHaveAttribute('aria-pressed', 'true');
      // A drag that starts on a button stays the button's.
      const sort = library.getByRole('button', { name: strings.library_sort_by_title });
      const box = (await sort.boundingBox())!;
      await drag(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, { x: 0, y: box.y + box.height / 2 });
      await expect(book('Ladeilhen')).toHaveAttribute('aria-pressed', 'true');
      await expect(sort).toHaveAttribute('aria-pressed', 'false');
      // A mostly vertical drag scrolls instead.
      await drag(page, { x: viewport.width / 2, y: y + 60 }, { x: viewport.width / 2 - 20, y: y - 40 });
      await expect(book('Ladeilhen')).toHaveAttribute('aria-pressed', 'true');
      await expect(page).toHaveURL(/\/$/);
      // A plain tap still opens the row.
      await list.locator('a[data-row]').first().click();
      await expect(page).toHaveURL(/\/reader\/ladeilhen\/1$/);
    });

    test('a touch whose release the page never hears leaves later drags working', async ({ page }) => {
      const lost = async (y: number) => {
        const nav = (await page.locator('nav').first().boundingBox())!;
        await touch(page, 1, 'pointerdown', left, y);
        await touch(page, 1, 'pointerup', nav.x + nav.width / 2, nav.y + nav.height / 2);
      };
      const swipe = async (y: number) => {
        await touch(page, 2, 'pointerdown', left, y);
        for (let step = 1; step <= 8; step++) await touch(page, 2, 'pointermove', left + (right - left) * step / 8, y);
        await touch(page, 2, 'pointerup', right, y);
      };
      await page.goto('/');
      const library = page.locator('.library'), list = library.locator('.list');
      const book = (name: string) => library.getByRole('button', { name, exact: true });
      await expect(book('Houbungla')).toHaveAttribute('aria-pressed', 'true');
      let y = (await list.locator('a[data-row]').first().boundingBox())!.y + 20;
      await lost(y);
      await swipe(y);
      await expect(book('Ladeilhen')).toHaveAttribute('aria-pressed', 'true');
      await page.goto('/saved');
      const tab = (name: string) => page.getByRole('tab', { name });
      await expect(tab(strings.favourites_title)).toHaveAttribute('aria-selected', 'true');
      // The panel fills in after the tab shows, so look for a free spot until there is one.
      await expect(async () => { y = await freeY(page.locator('#saved-panel'), left); }).toPass();
      await lost(y);
      await swipe(y);
      await expect(tab(strings.setlists_title)).toHaveAttribute('aria-selected', 'true');
    });

    test('Search pages between its book filters', async ({ page }) => {
      await page.goto('/search');
      const filter = page.getByRole('group', { name: strings.search_book_filter });
      const chip = (name: string) => filter.getByRole('button', { name, exact: true });
      await expect(chip(strings.search_book_all)).toHaveAttribute('aria-pressed', 'true');
      const content = page.locator('.content');
      const y = await freeY(content, left);
      await drag(page, { x: left, y }, { x: right, y });
      await expect(chip('Houbungla')).toHaveAttribute('aria-pressed', 'true');
      await drag(page, { x: left, y }, { x: right, y });
      await expect(chip('Ladeilhen')).toHaveAttribute('aria-pressed', 'true');
      await drag(page, { x: right, y }, { x: left, y });
      await expect(chip('Houbungla')).toHaveAttribute('aria-pressed', 'true');
      await drag(page, { x: 12, y }, { x: viewport.width * 0.9, y });
      await expect(chip('Houbungla')).toHaveAttribute('aria-pressed', 'true');
    });

    test('Saved pages between Favourites, Setlists and History', async ({ page }) => {
      await page.goto('/saved');
      const tab = (name: string) => page.getByRole('tab', { name });
      const panel = page.locator('#saved-panel');
      await expect(tab(strings.favourites_title)).toHaveAttribute('aria-selected', 'true');
      let y = 0;
      await expect(async () => { y = await freeY(panel, left); }).toPass();
      await drag(page, { x: left, y }, { x: right, y });
      await expect(tab(strings.setlists_title)).toHaveAttribute('aria-selected', 'true');
      y = await freeY(panel, left);
      await drag(page, { x: left, y }, { x: right, y });
      await expect(tab(strings.history_title)).toHaveAttribute('aria-selected', 'true');
      y = await freeY(panel, right);
      await drag(page, { x: right, y }, { x: left, y });
      await expect(tab(strings.setlists_title)).toHaveAttribute('aria-selected', 'true');
    });
  });
}
