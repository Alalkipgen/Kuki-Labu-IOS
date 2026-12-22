# Floor-device spike

This is a **test-only preview**, not the app and not a production deployment. It has no hymn text,
pack, key or network-dependent data. Its gzip payload contains 64 generated `{id, value}` records;
Node gzip created the payload and `fflate` decompresses it. The storage database is isolated as
`kuki-floor-spike`, not either app database. It writes all rows in one IndexedDB transaction, then
tests a real invalid-key abort and confirms the previous rows survived. The image is rendered to a
PNG and converted to a `File` before the share button is enabled; the tap calls `navigator.share`
without awaiting work first.

## Run locally

```sh
cd spikes/floor
npm ci
npm run build
npx playwright install --with-deps webkit
npm test
npm run preview
```

The automated suite checks import, persistence after reload, rollback, image preparation and
responsive widths in desktop WebKit. Its share API is **simulated**: it does not verify a native
share sheet, iPhone user activation, the receiving app or any iOS release. A Chromium run may also
be used locally with `FLOOR_BROWSER=chromium` and `FLOOR_CHROMIUM` set to a local binary; this does
not replace the WebKit CI job.

## Real-device test protocol

A temporary HTTPS preview of `spikes/floor/dist` is needed; use a separate preview origin, not the
production project or origin. On each device, open the preview in Safari and also add it to the Home
Screen. Run import, run rollback, close and reopen, and run import again. Tap **Share test image**
and verify the share sheet and the actual PNG in at least one receiving app. Note device model, iOS
version, Safari or Home Screen mode, date, storage result, rollback result and sharing result. Do not
record any personal or production data. A missing capability or failed case remains a failure, not
a pass.

| Device | Safari | Home Screen | Status |
|---|---|---|---|
| iOS 15.4 floor | Not tested | Not tested | Pending physical device and HTTPS preview |
| iOS 17.x | Not tested | Not tested | Pending physical device and HTTPS preview |
| iOS 18.4+ | Not tested | Not tested | Pending physical device and HTTPS preview |

The automated Phase 0 gate uses desktop WebKit (W-19). Actual device results remain **incomplete**
and are required before production in Phase 6. Desktop browser results are not device results.
