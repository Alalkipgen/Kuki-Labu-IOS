// Preview only (tools/preview-stage.mjs): once the app has started with no hymns, installs the
// synthetic fixture into this browser's storage and reloads. Never part of the production app.
(() => {
  const root = document.documentElement;
  const tried = 'kl.preview-seeded';

  async function install() {
    const { db: { name, version }, meta, rows } = await (await fetch('/preview/hymns.json', { cache: 'no-store' })).json();
    const db = await new Promise((done, fail) => {
      const open = indexedDB.open(name, version);
      // The app has already created the stores; never create a database here.
      open.onupgradeneeded = () => open.transaction.abort();
      open.onsuccess = () => done(open.result);
      open.onerror = () => fail(open.error);
    });
    await new Promise((done, fail) => {
      const tx = db.transaction(['meta', ...Object.keys(rows)], 'readwrite');
      tx.objectStore('meta').put(meta, 'current');
      for (const [store, items] of Object.entries(rows)) {
        for (const item of items) tx.objectStore(store).put(item);
      }
      tx.oncomplete = done;
      tx.onabort = () => fail(tx.error);
    });
    db.close();
    sessionStorage.setItem(tried, '1');
    location.reload();
  }

  const observer = new MutationObserver(start);
  function start() {
    if (root.dataset.boot !== 'ready') return;
    observer.disconnect();
    // Once per tab session, so a failing install can never reload in a loop.
    if (root.dataset.hymns === '0' && !sessionStorage.getItem(tried)) void install();
  }
  observer.observe(root, { attributes: true, attributeFilter: ['data-boot'] });
  start();
})();
