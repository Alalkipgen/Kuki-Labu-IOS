import { expect, test } from '@playwright/test';
import { formatString, strings } from '../src/strings.gen.ts';
import { installFixture } from '../tools/audit-ui-fixture.mjs';

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`lyric card draws, remembers its look and downloads at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => false }));
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    await installFixture(page); await page.goto('/reader/houbungla/39');
    const open = async () => {
      await page.getByRole('button', { name: strings.reader_more_options }).click();
      await page.getByRole('dialog').getByRole('button', { name: strings.reader_lyric_card }).click();
    };
    await open();
    const sheet = page.getByRole('dialog', { name: strings.reader_lyric_card });
    const image = sheet.getByRole('img');
    await expect(image).toBeVisible();
    const size = () => image.evaluate((node: HTMLImageElement) => node.decode().then(() => [node.naturalWidth, node.naturalHeight]));
    expect(await size()).toEqual([1080, 1350]);
    await expect(sheet.getByText(strings.web_card_hold_to_save)).toBeVisible();
    const story = sheet.getByRole('button', { name: formatString('lyric_card_size_option', '9:16', strings.lyric_card_story) });
    await story.click();
    await expect.poll(async () => (await image.count()) ? size() : []).toEqual([1080, 1920]);
    const paper = sheet.getByRole('button', { name: strings.lyric_card_colour_parchment });
    expect((await paper.boundingBox())!.width).toBeGreaterThanOrEqual(43.5);
    await paper.click();
    await sheet.getByRole('button', { name: strings.reader_chorus }).click();
    await expect(image).toHaveAttribute('alt', formatString('lyric_card_preview', strings.reader_chorus, strings.lyric_card_colour_parchment, '9:16'));
    expect(await sheet.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    const download = page.waitForEvent('download');
    const share = sheet.getByRole('button', { name: strings.reader_share_image });
    await expect(share).toBeEnabled(); await share.click();
    expect((await download).suggestedFilename()).toBe('kuki_labu_card.png');
    await page.reload();
    await open();
    await expect(paper).toHaveAttribute('aria-pressed', 'true');
    await expect(story).toHaveAttribute('aria-pressed', 'true');
  });
}

test('the card goes to the iOS share sheet and a cancel is quiet', async ({ page }) => {
  await page.addInitScript(() => {
    const shared: string[] = [];
    Object.assign(window, { shared });
    Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: (data: { files: File[] }) => {
      shared.push(`${data.files[0].name} ${data.files[0].type}`);
      return Promise.reject(new DOMException('cancel', 'AbortError'));
    } });
  });
  await installFixture(page); await page.goto('/reader/houbungla/39');
  await page.getByRole('button', { name: strings.reader_more_options }).click();
  await page.getByRole('dialog').getByRole('button', { name: strings.reader_lyric_card }).click();
  const share = page.getByRole('button', { name: strings.reader_share_image });
  await expect(share).toBeEnabled(); await share.click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual(['kuki_labu_card.png image/png']);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
