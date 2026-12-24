// Reader checks use the pinned synthetic fixture only.
import { expect, test, type Page } from '@playwright/test';
import { display } from '../src/domain/titleCase.ts';
import { foldedChorusPreview } from '../src/state/reading.ts';
import { formatString, strings } from '../src/strings.gen.ts';
import { fixtureData, installFixture } from '../tools/audit-ui-fixture.mjs';

async function setFullChorus(page: Page, value: boolean) {
  await page.evaluate((setting) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('kuki-user');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction('settings', 'readwrite');
      transaction.objectStore('settings').put(setting, 'repeat_chorus_full');
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onabort = () => reject(transaction.error);
    };
  }), value);
}

test('opens a fixture entry and returns to the library', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
  expect(entry).toBeTruthy();
  const song = songs.get(entry!.songId)!;
  await installFixture(page);
  await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
  await expect(page.locator('article').getByRole('heading', { level: 1 })).toHaveText(display(song.title));
  await expect(page.locator(`[data-line=${JSON.stringify(song.verses[0][0])}]`).first()).toBeVisible();
  await page.getByRole('button', { name: strings.reader_back }).click();
  await expect(page).toHaveURL('/');
});

test('a missing entry gives a local load error', async ({ page }) => {
  await installFixture(page);
  await page.goto('/reader/synthetic/99999');
  await expect(page.getByRole('alert')).toContainText('synthetic 99999');
});

test('repeated fixture choruses are full by default', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const entry = rows.entries.find((item) => {
    const song = songs.get(item.songId);
    return song?.chorus?.length && song.verses.length > 1 && song.chorusAfterEachVerse;
  });
  expect(entry).toBeTruthy();
  const song = songs.get(entry!.songId)!;
  await installFixture(page);
  await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
  await expect(page.locator('section.chorus')).toHaveCount(song.verses.length);
  await expect(page.getByRole('button', { name: strings.reader_chorus_show })).toHaveCount(0);
});

test('repeated fixture choruses expand and fold', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const entry = rows.entries.find((item) => {
    const song = songs.get(item.songId);
    return song?.chorus?.length && song.verses.length > 1 && song.chorusAfterEachVerse;
  });
  expect(entry).toBeTruthy();
  await installFixture(page);
  await setFullChorus(page, false);
  await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
  const show = page.getByRole('button', { name: strings.reader_chorus_show }).first();
  await expect(show).toBeVisible();
  await show.click();
  const fold = page.getByRole('button', { name: strings.reader_chorus_fold }).first();
  await expect(fold).toBeVisible();
  await fold.click();
  await expect(page.getByRole('button', { name: strings.reader_chorus_show }).first()).toBeVisible();
});

test('reader header formats synthetic metadata and honors the solfa setting', async ({ page }) => {
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.evaluate((songId) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('kuki-hymns');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('songs', 'readwrite');
      const store = tx.objectStore('songs');
      const get = store.get(songId);
      get.onsuccess = () => store.put({ ...get.result, work: { ...get.result.work, tune: 'ZUB', meter: '8.8', scripture: 'X 1' }, solfa: 'Doh is Bb, la' });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }), entry.songId);
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  await expect(page.getByText(`${formatString('reader_tune', 'ZUB')} · 8.8 · X 1`)).toBeVisible();
  await expect(page.getByText('Doh is B♭ · la')).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('kuki-user');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('settings', 'readwrite');
      tx.objectStore('settings').put(false, 'show_solfa');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }));
  await page.reload();
  await expect(page.getByText('Doh is B♭ · la')).toHaveCount(0);
  await expect(page.getByText(`${formatString('reader_tune', 'ZUB')} · 8.8 · X 1`)).toBeVisible();
});

test('reader applies Android text size and line spacing settings', async ({ page }) => {
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  const verse = page.locator('section.verse').first();
  await expect(verse).toHaveCSS('font-size', '16px');
  await expect(verse).toHaveCSS('line-height', '24px');
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('kuki-user');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('settings', 'readwrite');
      const settings = tx.objectStore('settings');
      settings.put(3, 'reader_text_step'); settings.put(2, 'reader_line_height_step');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }));
  await page.reload();
  await expect(verse).toHaveCSS('font-size', '26px');
  await expect.poll(() => verse.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight))).toBeCloseTo(46.8, 0);
});

test('reader applies the saved Android page tint and ink', async ({ page }) => {
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('kuki-user');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('settings', 'readwrite');
      tx.objectStore('settings').put(5, 'reader_background');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }));
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  await expect(page.locator('article.page')).toHaveCSS('color', 'rgb(248, 250, 252)');
  await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(15, 23, 42)');
  await expect(page.getByRole('button', { name: strings.reader_back })).toHaveCSS('color', 'rgb(248, 250, 252)');
});

test('a route change shows the latest requested entry', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const first = rows.entries[0];
  const second = rows.entries.find((item) => item.songId !== first.songId);
  expect(second).toBeTruthy();
  await installFixture(page);
  await page.goto(`/reader/${first.bookId}/${first.number}`);
  await page.evaluate((path) => {
    history.pushState({ kl: true }, '', path);
    dispatchEvent(new PopStateEvent('popstate'));
  }, `/reader/${second!.bookId}/${second!.number}`);
  await expect(page.locator('article').getByRole('heading', { level: 1 })).toHaveText(display(songs.get(second!.songId)!.title));
});

test('the reader number opens the existing keypad', async ({ page }) => {
  const { rows } = await fixtureData();
  const songs = new Map(rows.songs.map((song) => [song.id, song]));
  const first = rows.entries[0];
  const next = rows.entries.find((item) => item.bookId === first.bookId && item.number !== first.number);
  expect(next).toBeTruthy();
  await installFixture(page);
  await page.goto(`/reader/${first.bookId}/${first.number}`);
  await page.getByRole('button', { name: formatString('reader_number_go_to', first.number) }).click();
  const dialog = page.getByRole('dialog', { name: strings.jump_number_title });
  for (const digit of String(next!.number)) await dialog.getByRole('button', { name: digit, exact: true }).click();
  await dialog.getByRole('button', { name: strings.jump_open }).click();
  await expect(page).toHaveURL(`/reader/${next!.bookId}/${next!.number}`);
  await expect(page.locator('article').getByRole('heading', { level: 1 })).toHaveText(display(songs.get(next!.songId)!.title));
});

test('adjacent buttons follow book number order and Back returns to the tab', async ({ page }) => {
  const { rows } = await fixtureData();
  const first = rows.entries.find((item) => rows.entries.some((other) => other.bookId === item.bookId && other.number > item.number));
  expect(first).toBeTruthy();
  const next = rows.entries.filter((item) => item.bookId === first!.bookId && item.number > first!.number).sort((a, b) => a.number - b.number)[0];
  await installFixture(page);
  await page.goto('/');
  await page.evaluate((path) => { history.pushState({ kl: true }, '', path); dispatchEvent(new PopStateEvent('popstate')); }, `/reader/${first!.bookId}/${first!.number}`);
  await page.getByRole('button', { name: formatString('reader_next_number', next!.number) }).click();
  await expect(page).toHaveURL(`/reader/${next!.bookId}/${next!.number}`);
  await page.getByRole('button', { name: formatString('reader_prev_number', first!.number) }).click();
  await expect(page).toHaveURL(`/reader/${first!.bookId}/${first!.number}`);
  await page.getByRole('button', { name: strings.reader_back }).click();
  await expect(page).toHaveURL('/');
});

test('reader holds and releases the supported wake lock', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'userAgent', { configurable: true, get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X)' });
    const state = { requested: 0, released: 0 };
    Object.assign(window, { wakeTest: state });
    Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => ({
      request: async () => {
        state.requested++;
        const lock = new EventTarget() as EventTarget & { released: boolean; release: () => Promise<void> };
        lock.released = false;
        lock.release = async () => { lock.released = true; state.released++; lock.dispatchEvent(new Event('release')); };
        return lock;
      },
    }) });
  });
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  await expect.poll(() => page.evaluate(() => (window as unknown as { wakeTest: { requested: number } }).wakeTest.requested)).toBe(1);
  await page.getByRole('button', { name: strings.reader_back }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { wakeTest: { released: number } }).wakeTest.released)).toBe(1);
});


test('focus mode hides reader chrome, wakes its exit control and restores navigation', async ({ page }) => {
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  await page.getByRole('button', { name: strings.reader_focus_enter }).click();
  const exit = page.getByRole('button', { name: strings.reader_focus_exit });
  await expect(exit).toBeVisible();
  await expect(page.getByRole('button', { name: strings.reader_back })).toHaveCount(0);
  await expect(page.locator('.autoscroll')).toBeHidden();
  await expect(exit).toHaveClass(/dim/, { timeout: 5000 });
  await page.locator('article.page h1').click();
  await expect(exit).not.toHaveClass(/dim/);
  await exit.click();
  await expect(page.getByRole('button', { name: strings.reader_back })).toBeVisible();
  await page.locator('article.page h1').dblclick();
  await expect(exit).toBeVisible();
  await page.locator('article.page h1').dblclick();
  await expect(exit).toHaveCount(0);
});

test('auto-scroll persists its duration and pauses on a page touch', async ({ page }) => {
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.evaluate((songId) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('kuki-hymns');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const tx = request.result.transaction('songs', 'readwrite'), store = tx.objectStore('songs');
      const get = store.get(songId);
      get.onsuccess = () => store.put({ ...get.result, verses: Array.from({ length: 30 }, (_, i) => [`Synthetic line ${i}`]) });
      tx.oncomplete = () => { request.result.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }), entry.songId);
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  // This hymn's time is set in the Aa sheet; the idle dock is ♥ · ⏮ · ▶ · ⏭ · focus.
  const reading = page.getByRole('dialog', { name: strings.reader_sheet_reading });
  const time = reading.getByRole('slider', { name: strings.reader_autoscroll_this_hymn });
  await page.getByRole('button', { name: strings.reader_settings }).click();
  await reading.getByRole('button', { name: formatString('reader_autoscroll_faster', 10) }).click();
  await expect(time).toHaveValue('140');
  await expect(reading.getByText('2:20', { exact: true })).toBeVisible();
  await expect(page.locator('.autoscroll .status')).toHaveText(formatString('reader_autoscroll_total', '2:20'));
  await page.reload();
  await expect(page.locator('.autoscroll .status')).toHaveText(formatString('reader_autoscroll_total', '2:20'));
  await page.getByRole('button', { name: strings.reader_settings }).click();
  await expect(time).toHaveValue('140');
  await reading.getByRole('button', { name: strings.reader_close }).click();
  await page.getByRole('button', { name: strings.reader_autoscroll_play }).click();
  await expect(page.getByRole('button', { name: strings.reader_autoscroll_pause })).toBeVisible();
  const main = page.locator('.screen main');
  await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.locator('article.page h1').dispatchEvent('pointerdown');
  await expect(page.getByRole('button', { name: strings.reader_autoscroll_resume_play })).toBeVisible();
  await page.getByRole('button', { name: strings.reader_autoscroll_stop }).click();
  await page.getByRole('button', { name: strings.reader_settings }).click();
  await reading.getByRole('button', { name: formatString('reader_autoscroll_reset', '2:30') }).click();
  await expect(time).toHaveValue('150');
  await expect(page.locator('.autoscroll .status')).toHaveText(formatString('reader_autoscroll_total', '2:30'));
});

test('auto-scroll pauses a countdown and resumes with reduced-motion jumps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.evaluate((songId) => Promise.all([
    new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-hymns');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('songs', 'readwrite'), store = tx.objectStore('songs');
        const get = store.get(songId);
        get.onsuccess = () => store.put({ ...get.result, verses: Array.from({ length: 40 }, (_, i) => [`Fixture line ${i}`]) });
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }),
    new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite'), store = tx.objectStore('settings');
        store.put(30, 'auto_scroll_duration_sec'); store.put(5, 'auto_scroll_delay_sec');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }),
  ]), entry.songId);
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  const main = page.locator('.screen main');
  await page.getByRole('button', { name: strings.reader_autoscroll_play }).click();
  await expect(page.getByText(formatString('reader_autoscroll_starting', 5))).toBeVisible();
  expect(await main.evaluate((el) => el.scrollTop)).toBe(0);
  await page.locator('article.page h1').click();
  await page.getByRole('button', { name: strings.reader_autoscroll_resume_play }).click();
  await expect.poll(() => main.evaluate((el) => el.scrollTop), { timeout: 8000 }).toBeGreaterThan(40);
});

test('auto-scroll countdown clamps a delayed animation frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { rows } = await fixtureData();
  const entry = rows.entries[0];
  await installFixture(page);
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('kuki-user');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('settings', 'readwrite');
      tx.objectStore('settings').put(5, 'auto_scroll_delay_sec');
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }));
  await page.goto(`/reader/${entry.bookId}/${entry.number}`);
  const play = page.getByRole('button', { name: strings.reader_autoscroll_play });
  await expect(play).toBeVisible();
  await page.evaluate(() => {
    let callback: FrameRequestCallback | undefined;
    Object.assign(window, { testFrame: (now: number) => { const next = callback; callback = undefined; if (!next) return false; next(now); return true; } });
    window.requestAnimationFrame = (next) => { callback = next; return 1; };
    window.cancelAnimationFrame = () => {};
  });
  await play.dispatchEvent('click');
  await expect(page.getByText(formatString('reader_autoscroll_starting', 5))).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { testFrame: (now: number) => boolean }).testFrame(1000))).toBe(true);
  expect(await page.evaluate(() => (window as unknown as { testFrame: (now: number) => boolean }).testFrame(7000))).toBe(true);
  await expect(page.getByText(formatString('reader_autoscroll_starting', 5))).toBeVisible();
});

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`reader navigation stays clickable above auto-scroll at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { rows } = await fixtureData();
    const first = rows.entries.find((item) => rows.entries.some((other) => other.bookId === item.bookId && other.number > item.number));
    expect(first).toBeTruthy();
    const next = rows.entries.filter((item) => item.bookId === first!.bookId && item.number > first!.number).sort((a, b) => a.number - b.number)[0];
    await installFixture(page);
    await page.evaluate((songId) => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-hymns');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('songs', 'readwrite'), store = tx.objectStore('songs');
        const get = store.get(songId);
        get.onsuccess = () => store.put({ ...get.result, verses: Array.from({ length: 20 }, (_, i) => [`Synthetic line ${i}`]) });
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }), first!.songId);
    await page.goto(`/reader/${first!.bookId}/${first!.number}`);
    const main = page.locator('.screen main');
    const nextButton = page.getByRole('button', { name: formatString('reader_next_number', next.number) });
    await expect(nextButton).toBeVisible();
    await expect(page.locator('.autoscroll')).toBeVisible();
    // At the end of a long page, the last lyric remains clear of the unified dock.
    await main.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    const bounds = await main.evaluate((el) => {
      const lines = el.querySelectorAll<HTMLElement>('section.verse .line');
      const dock = el.querySelector<HTMLElement>('.autoscroll')!;
      return { lineBottom: lines[lines.length - 1].getBoundingClientRect().bottom, dockTop: dock.getBoundingClientRect().top };
    });
    expect(bounds.lineBottom).toBeLessThanOrEqual(bounds.dockTop + 1);
    const buttons = await page.locator('.autoscroll button').evaluateAll((items) => items.map((button) => {
      const r = button.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { width: r.width, height: r.height, hit: button.contains(hit) };
    }));
    expect(buttons.every((button) => button.width >= 44 && button.height >= 44 && button.hit)).toBe(true);
    await nextButton.click();
    await expect(page).toHaveURL(`/reader/${next.bookId}/${next.number}`);
    await page.getByRole('button', { name: formatString('reader_prev_number', first!.number) }).click();
    await expect(page).toHaveURL(`/reader/${first!.bookId}/${first!.number}`);
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`stored centered layout aligns synthetic reader content at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
    expect(entry).toBeTruthy();
    await installFixture(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"CENTERED"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    const article = page.locator('article.page');
    await expect(article).toHaveClass(/centered/);
    await expect(article.locator('h1')).toHaveCSS('text-align', 'center');
    await expect(article.locator('section.verse').first()).toHaveCSS('text-align', 'center');
    await expect(article.locator('.badge-line').first()).toHaveCSS('text-align', 'center');
    await expect(article.locator('.reader-badge').first()).toHaveText('1');
    await expect(page.getByRole('button', { name: strings.reader_autoscroll_play })).toBeVisible();
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`Minimal Zen places verse numbers above synthetic lyrics at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
    expect(entry).toBeTruthy();
    await installFixture(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"MINIMAL_ZEN"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    const verse = page.getByRole('region', { name: formatString('reader_verse', 1) });
    await expect(verse.locator('.minimal-number')).toHaveText('1.');
    await expect(verse.locator('.minimal-number')).toHaveCSS('font-size', '12px');
    await expect(verse.locator('.first')).toHaveCount(0);
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`Editorial Drop places the numeral beside synthetic lyrics at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
    expect(entry).toBeTruthy();
    await installFixture(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"EDITORIAL_DROP"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    const verse = page.getByRole('region', { name: formatString('reader_verse', 1) });
    const numeral = verse.locator('.editorial-number');
    await expect(numeral).toHaveText('1');
    await expect(numeral).toHaveCSS('font-size', '30px');
    const left = await numeral.boundingBox(), lines = await verse.locator('.editorial-lines').boundingBox();
    expect(left).not.toBeNull(); expect(lines).not.toBeNull();
    expect(left!.x + left!.width).toBeLessThanOrEqual(lines!.x + 0.5);
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`Spotify Full uses its palette and honors a reader tint at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
    expect(entry).toBeTruthy();
    await installFixture(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"SPOTIFY_FULL"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    await expect(page.locator('.screen')).toHaveCSS('background-image', /linear-gradient/);
    await expect(page.locator('article.page')).toHaveCSS('color', 'rgb(248, 250, 252)');
    await expect(page.locator('section.verse').first()).toHaveCSS('font-weight', '700');
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put(1, 'reader_background');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.reload();
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(224, 242, 254)');
    await expect(page.locator('article.page')).toHaveCSS('color', 'rgb(15, 23, 42)');
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`Stage Pro uses its palette, centered bold lyrics and honors a reader tint at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
    expect(entry).toBeTruthy();
    await installFixture(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"STAGE_PRO"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(7, 11, 18)');
    await expect(page.locator('section.verse').first()).toHaveCSS('text-align', 'center');
    await expect(page.locator('article.page header')).toHaveCSS('text-align', 'center');
    await expect(page.locator('article.page')).toHaveCSS('color', 'rgb(248, 250, 252)');
    await expect(page.locator('section.verse').first()).toHaveCSS('font-weight', '700');
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put(1, 'reader_background');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.reload();
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(224, 242, 254)');
    await expect(page.locator('article.page')).toHaveCSS('color', 'rgb(15, 23, 42)');
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`Manuscript uses its paper palette and honors a reader tint at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
    expect(entry).toBeTruthy();
    await installFixture(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"MANUSCRIPT"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(250, 243, 227)');
    await expect(page.locator('article.page')).toHaveCSS('color', 'rgb(43, 33, 24)');
    await expect(page.locator('section.verse').first()).toHaveCSS('font-weight', '400');
    const divider = page.locator('section.verse .manuscript-divider').first();
    await expect(divider).toHaveCSS('background-color', 'rgb(154, 52, 18)');
    await expect(divider).toHaveCSS('opacity', '0.22');
    await expect(divider).toHaveCSS('margin-top', '8px');
    expect(await divider.evaluate((el) => parseFloat(getComputedStyle(el).height))).toBeCloseTo(0.6, 0);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put(1, 'reader_background');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.reload();
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(224, 242, 254)');
    await expect(page.locator('article.page')).toHaveCSS('color', 'rgb(15, 23, 42)');
    await expect(divider).toHaveCSS('background-color', 'rgb(11, 80, 218)');
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`Split Cards uses verse surfaces and honors a reader tint at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
    expect(entry).toBeTruthy();
    await installFixture(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"SPLIT_CARDS"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    const verse = page.locator('section.verse').first();
    await expect(verse).toHaveCSS('padding-top', '11px');
    await expect(verse).toHaveCSS('padding-left', '14px');
    const badge = verse.locator('.reader-badge');
    await expect(badge).toHaveText('1');
    expect(await badge.evaluate((el) => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(218, 228, 250)');
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put(1, 'reader_background');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.reload();
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(224, 242, 254)');
    await expect(page.locator('article.page')).toHaveCSS('color', 'rgb(15, 23, 42)');
    await expect(verse).toHaveCSS('background-color', 'rgb(211, 229, 241)');
    await expect(badge).toHaveCSS('color', 'rgb(15, 23, 42)');
    expect(await badge.evaluate((el) => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(187, 211, 238)');
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`Apple Glow derives light and dark gradient stops and honors a reader tint at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
    expect(entry).toBeTruthy();
    await installFixture(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"APPLE_GLOW"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    const verse = page.locator('section.verse').first();
    await expect(verse).toHaveCSS('padding-top', '11px');
    await expect(verse).toHaveCSS('padding-left', '14px');
    await expect(page.locator('.screen')).toHaveCSS('background-image', /linear-gradient/);
    const glow = async (name: string) => page.locator('.screen').evaluate((el, property) => {
      const probe = document.createElement('span');
      probe.style.color = getComputedStyle(el).getPropertyValue(property).trim();
      el.append(probe);
      const channels = getComputedStyle(probe).color.match(/[\d.]+/g)!.map(Number);
      probe.remove();
      return channels;
    }, name);
    const checkGlow = async (rgb: number[], topAlpha: number, bottomAlpha: number) => {
      const top = await glow('--kl-apple-glow-top'), bottom = await glow('--kl-apple-glow-bottom');
      expect(top.slice(0, 3)).toEqual(rgb); expect(top[3]).toBeCloseTo(topAlpha, 2);
      expect(bottom.slice(0, 3)).toEqual([168, 85, 247]); expect(bottom[3]).toBeCloseTo(bottomAlpha, 2);
    };
    await page.evaluate(() => { document.documentElement.dataset.style = 'LIQUID_GLASS'; });
    await checkGlow([29, 78, 216], 0.14, 0.1);
    await page.evaluate(() => { document.documentElement.dataset.style = 'LINEAR_DARK'; });
    await checkGlow([129, 140, 248], 0.22, 0.18);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put(1, 'reader_background');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.reload();
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(224, 242, 254)');
    await expect(page.locator('article.page')).toHaveCSS('color', 'rgb(15, 23, 42)');
    await expect(verse).toHaveCSS('background-color', 'rgb(211, 229, 241)');
    await expect(page.locator('.screen')).toHaveCSS('background-image', 'none');
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`Hymnbook Page positions its verse badge and honors a reader tint at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => songs.get(item.songId)?.verses.length);
    expect(entry).toBeTruthy();
    await installFixture(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"BOOK_PAGE"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    const badge = page.locator('section.verse .reader-badge').first();
    await expect(badge).toHaveText('1');
    await expect(badge).toHaveCSS('min-width', '24px');
    await expect(badge).toHaveCSS('min-height', '24px');
    await expect(badge).toHaveCSS('color', 'rgb(29, 78, 216)');
    await page.evaluate(() => { document.documentElement.dataset.style = 'NEO_BRUTAL'; });
    await expect(badge).toHaveCSS('border-radius', '5px');
    await page.evaluate(() => { document.documentElement.dataset.style = 'CYBERPUNK_SYNTH'; });
    await expect(badge).toHaveCSS('clip-path', /polygon/);
    await expect(badge).toHaveCSS('border-radius', '0px');
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put(1, 'reader_background');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.reload();
    await expect(page.locator('.screen')).toHaveCSS('background-color', 'rgb(224, 242, 254)');
    await expect(page.locator('article.page')).toHaveCSS('color', 'rgb(15, 23, 42)');
    await expect(badge).toHaveCSS('color', 'rgb(11, 80, 218)');
    expect(await badge.evaluate((el) => getComputedStyle(el, '::before').backgroundColor)).toBe('rgb(198, 223, 250)');
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`Stage Pro chorus frame follows layout and tint at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => songs.get(item.songId)?.chorus?.length);
    expect(entry).toBeTruthy();
    await installFixture(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"STAGE_PRO"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    const chorus = page.locator('section.chorus').first();
    const color = await chorus.evaluate((el) => getComputedStyle(el).borderLeftColor.match(/[\d.]+/g)!.map(Number));
    expect(color.slice(0, 3)).toEqual([253, 224, 71]); expect(color[3]).toBeCloseTo(0.4, 2);
    expect(await chorus.evaluate((el) => parseFloat(getComputedStyle(el).borderLeftWidth))).toBeGreaterThan(0);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put(1, 'reader_background');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.reload();
    await expect(chorus).toHaveCSS('border-left-width', '0px');
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`non-default chorus card uses an accessible repeat mark and fold controls at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    const entry = rows.entries.find((item) => {
      const song = songs.get(item.songId);
      return song?.chorus?.length && song.verses.length > 1 && song.chorusAfterEachVerse;
    });
    expect(entry).toBeTruthy();
    await installFixture(page);
    await setFullChorus(page, false);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put('{"readerLayout":"BOOK_PAGE"}', 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }));
    await page.goto(`/reader/${entry!.bookId}/${entry!.number}`);
    const chorus = page.locator('section.chorus').first();
    await expect(chorus.locator('.chorus-mark')).toHaveCSS('width', '42px');
    await expect(chorus.locator('.chorus-mark svg')).toHaveCSS('width', '20px');
    await expect(chorus.locator('.chorus-mark svg')).toHaveAttribute('aria-hidden', 'true');
    await expect(chorus.locator('.chorus-label')).toHaveText(strings.reader_chorus);
    await expect(chorus.locator('.chorus-label')).toHaveCSS('text-transform', 'uppercase');
    const preview = page.getByRole('button', { name: strings.reader_chorus_show }).first();
    expect((await preview.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(preview.locator('.preview-text')).toHaveText(strings.reader_chorus + foldedChorusPreview(songs.get(entry!.songId)!.chorus![0]));
    await expect(preview.locator('.preview-arrow svg')).toHaveAttribute('aria-hidden', 'true');
    await preview.click();
    const fold = page.getByRole('button', { name: strings.reader_chorus_fold }).first();
    await expect(fold).toBeVisible(); await fold.click();
    await expect(page.getByRole('button', { name: strings.reader_chorus_show }).first()).toBeVisible();
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`wrapped lyric continuations indent except in centered layouts at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const entry = rows.entries[0];
    const longLine = 'Synthetic alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau';
    await installFixture(page);
    await page.evaluate(({ songId, longLine }) => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-hymns');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('songs', 'readwrite');
        const store = tx.objectStore('songs');
        const get = store.get(songId);
        get.onsuccess = () => store.put({ ...get.result, verses: [['Synthetic first', longLine, 'Synthetic repeat (3)']], chorus: [longLine] });
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }), { songId: entry.songId, longLine });
    const setLayout = async (layout: string) => page.evaluate((value) => new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('kuki-user');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('settings', 'readwrite');
        tx.objectStore('settings').put(JSON.stringify({ readerLayout: value }), 'ui_variant_overrides');
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onabort = () => reject(tx.error);
      };
    }), layout);
    await setLayout('BOOK_PAGE');
    await page.goto(`/reader/${entry.bookId}/${entry.number}`);
    const line = page.locator('section.verse .line').nth(1);
    await expect(line).toHaveText(longLine);
    const metrics = await line.evaluate((el) => {
      const style = getComputedStyle(el);
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let text: Node | null = walker.nextNode();
      while (text && !text.textContent?.includes('Synthetic alpha')) text = walker.nextNode();
      if (!text) throw new Error('Synthetic test line missing');
      const range = document.createRange();
      const starts: { left: number; top: number }[] = [];
      for (let i = 0; i < text.textContent!.length; i++) {
        if (text.textContent![i] === ' ') continue;
        range.setStart(text, i); range.setEnd(text, i + 1);
        const rect = range.getBoundingClientRect();
        if (!starts.some((item) => Math.abs(item.top - rect.top) < 1)) starts.push({ left: rect.left, top: rect.top });
      }
      return { starts, size: parseFloat(style.fontSize), padding: parseFloat(style.paddingLeft), indent: parseFloat(style.textIndent) };
    });
    expect(metrics.starts.length).toBeGreaterThan(1);
    expect(metrics.padding).toBeCloseTo(metrics.size * 0.6, 0);
    expect(metrics.indent).toBeCloseTo(-metrics.size * 0.6, 0);
    expect(Math.abs((metrics.starts[1].left - metrics.starts[0].left) - metrics.size * 0.6)).toBeLessThanOrEqual(1);
    const pill = page.locator('section.verse [data-repeat]').first();
    await expect(pill).toBeVisible();
    const pillMetrics = await pill.evaluate((el) => {
      const outer = el.getBoundingClientRect();
      const inner = el.querySelector('span')!.getBoundingClientRect();
      return { indent: parseFloat(getComputedStyle(el).textIndent), offset: (inner.left + inner.right - outer.left - outer.right) / 2 };
    });
    expect(pillMetrics.indent).toBe(0);
    expect(Math.abs(pillMetrics.offset)).toBeLessThan(1);
    await setLayout('CENTERED');
    await page.reload();
    await expect(line).toHaveText(longLine);
    await expect(line).not.toHaveClass(/\bhang\b/);
    const centered = await line.evaluate((el) => ({ indent: parseFloat(getComputedStyle(el).textIndent), padding: parseFloat(getComputedStyle(el).paddingLeft) }));
    expect(centered).toEqual({ indent: 0, padding: 0 });
    await page.getByRole('button', { name: strings.reader_focus_enter }).click();
    await expect(page.getByRole('button', { name: strings.reader_focus_exit })).toBeVisible();
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 480 }]) {
  test(`horizontal swipe follows the pointer and opens adjacent hymns at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(viewport);
    const { rows } = await fixtureData();
    const first = rows.entries.filter((item) => rows.entries.some((other) => other.bookId === item.bookId && other.number > item.number))
      .sort((a, b) => a.number - b.number)[0];
    expect(first).toBeTruthy();
    const entries = rows.entries.filter((item) => item.bookId === first.bookId).sort((a, b) => a.number - b.number);
    const start = entries[0], next = entries[1];
    const songs = new Map(rows.songs.map((song) => [song.id, song]));
    await installFixture(page);
    await page.goto(`/reader/${start.bookId}/${start.number}`);
    await expect(page.locator('article.page > header h1')).toHaveText(display(songs.get(start.songId)!.title));
    const main = page.locator('.screen main');
    const box = (await main.boundingBox())!;
    // The page runs under the floating top bar, so drag below it and the number chip.
    const y = box.y + Math.min(150, box.height / 3);
    await page.mouse.move(box.x + box.width * .85, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .6, y, { steps: 5 });
    const article = page.locator('article.page');
    await expect(article).toHaveAttribute('style', /translateX/);
    await expect(page.locator('.swipe-preview h1')).toHaveText(display(songs.get(next.songId)!.title));
    await page.mouse.move(box.x + box.width * .25, y, { steps: 5 });
    await page.mouse.up();
    await expect(page).toHaveURL(`/reader/${next.bookId}/${next.number}`);
    await expect(page.locator('article.page > header h1')).toHaveText(display(songs.get(next.songId)!.title));
    await page.mouse.move(box.x + box.width * .2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .75, y, { steps: 8 });
    await page.mouse.up();
    await expect(page).toHaveURL(`/reader/${start.bookId}/${start.number}`);
    await expect(page.locator('article.page > header h1')).toHaveText(display(songs.get(start.songId)!.title));
    // An iOS edge swipe is reserved for system navigation.
    await page.getByRole('button', { name: formatString('reader_next_number', next.number) }).click();
    await expect(page).toHaveURL(`/reader/${next.bookId}/${next.number}`);
    await page.mouse.move(10, y); await page.mouse.down();
    await page.mouse.move(box.x + box.width * .75, y, { steps: 8 }); await page.mouse.up();
    await expect(page).toHaveURL(`/reader/${next.bookId}/${next.number}`);
    // Pointer capture may throw if the pointer has already gone away.
    const pageErrors: string[] = []; page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.evaluate(() => { Element.prototype.setPointerCapture = () => { throw new DOMException('inactive', 'NotFoundError'); }; });
    const target = page.locator('article.page');
    const pointer = { pointerId: 23, isPrimary: true, button: 0, clientY: y };
    await target.dispatchEvent('pointerdown', { ...pointer, clientX: box.x + box.width * .2 });
    await target.dispatchEvent('pointermove', { ...pointer, clientX: box.x + box.width * .75 });
    await target.dispatchEvent('pointerup', { ...pointer, clientX: box.x + box.width * .75 });
    await expect(page).toHaveURL(`/reader/${start.bookId}/${start.number}`);
    expect(pageErrors).toEqual([]);
    // No previous entry: resistance cannot turn past the beginning.
    await page.mouse.move(box.x + box.width * .2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .75, y, { steps: 8 });
    await page.mouse.up();
    await expect(page).toHaveURL(`/reader/${start.bookId}/${start.number}`);
    // A predominantly vertical drag never turns the page.
    await page.mouse.move(box.x + box.width * .5, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .49, y + 50, { steps: 4 });
    await page.mouse.up();
    await expect(page).toHaveURL(`/reader/${start.bookId}/${start.number}`);
  });
}
