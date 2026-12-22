// Production search gate (docs/AUDIT.md, W-64): the built search screen, holding the synthetic
// fixture, shows Android's golden top-3 for every query.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { installFixture } from './audit-ui-fixture.mjs';

const golden = readFileSync(new URL('../.upstream/android/fixtures/test-data/golden-search.tsv', import.meta.url), 'utf8')
  .split(/\r?\n/).filter((line) => line && !line.startsWith('#') && !line.startsWith('query\t'))
  .map((line) => {
    const [query, expected = ''] = line.split('\t');
    return { query, expected: expected.split(',').map((item) => item.trim()).filter(Boolean) };
  });

test('production search shows the Android golden top-3', async ({ page }) => {
  test.setTimeout(120_000);
  expect(golden.length).toBeGreaterThan(0);
  await installFixture(page);
  await page.goto('/search');
  const box = page.getByRole('searchbox');
  const results = page.locator('[data-search-results]');
  for (const { query, expected } of golden) {
    await box.fill(query);
    // Set together with the rows it belongs to, so stale results are never compared.
    await expect(results, query).toHaveAttribute('data-query', query);
    const shown = await results.locator('[data-entry]')
      .evaluateAll((rows) => rows.slice(0, 3).map((row) => row.getAttribute('data-entry')));
    expect(shown, query).toEqual(expected);
  }
});
