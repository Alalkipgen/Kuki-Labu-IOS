// Production search gate (docs/AUDIT.md, W-64): the built search screen, holding the synthetic
// fixture, shows Android's golden top-3 for every query.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { installFixture, fixtureData } from './audit-ui-fixture.mjs';
import { assembleCorpus } from '../src/domain/packContent.ts';
import { searchIgnoringSpaces } from '../src/domain/searchService.ts';
import { expectedSearchTopThree } from './audit-search-expectation.mjs';

const golden = readFileSync(new URL('../.upstream/android/fixtures/test-data/golden-search.tsv', import.meta.url), 'utf8')
  .split(/\r?\n/).filter((line) => line && !line.startsWith('#') && !line.startsWith('query\t'))
  .map((line) => {
    const [query, expected = ''] = line.split('\t');
    return { query, expected: expected.split(',').map((item) => item.trim()).filter(Boolean) };
  });

test('production search shows the Android golden top-3', async ({ page }) => {
  test.setTimeout(120_000);
  expect(golden.length).toBeGreaterThan(0);
  const { meta, rows } = await fixtureData();
  const { records } = assembleCorpus(rows);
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
    // The golden set specifies exact hits only. If fewer than three exist, Android may also
    // show the independently vector-tested no-space matches after those exact hits.
    const excluded = expected.map((key) => { const [bookId, number] = key.split('/'); return { bookId, number: Number(number) }; });
    const compact = expected.length < 3 ? searchIgnoringSpaces(records, query, meta.normalization, null, excluded)
      .map(({ summary }) => `${summary.bookId}/${summary.number}`) : [];
    expect(shown, query).toEqual(expectedSearchTopThree(expected, compact));
  }
});
