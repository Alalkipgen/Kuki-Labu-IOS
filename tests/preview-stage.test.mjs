// The preview staging (W-130). It needs the fetched fixture and Android's packer, so it is skipped
// before `npm run upstream:fetch`; preview.yml is checked either way.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const fetched = existsSync(new URL('../.upstream/android/fixtures/data/manifest.json', import.meta.url));

test('the preview workflow is manual and deploys only the preview branch', () => {
  const workflow = readFileSync(new URL('../.github/workflows/preview.yml', import.meta.url), 'utf8');
  assert.match(workflow, /^on:\n  workflow_dispatch:\npermissions:\n  contents: read\n/m);
  assert.match(workflow, /environment:\n      name: preview\n/);
  assert.doesNotMatch(workflow, /name: web\b|--branch[= ](?!preview )|schedule:|pull_request|push:/);
  assert.deepEqual([...new Set(workflow.match(/secrets\.\w+/g))].sort(),
    ['secrets.CLOUDFLARE_ACCOUNT_ID', 'secrets.CLOUDFLARE_API_TOKEN']);
});

test('staging adds the synthetic pack and the seed script, and no key', { skip: !fetched }, async () => {
  const { stagePreview } = await import('../tools/preview-stage.mjs');
  const dist = mkdtempSync(join(tmpdir(), 'kuki-preview-'));
  try {
    writeFileSync(join(dist, 'index.html'), '<html>\n  <body>\n  </body>\n</html>\n');
    const { hymns, trust } = await stagePreview(dist);
    assert.ok(hymns > 0);
    assert.match(readFileSync(join(dist, 'index.html'), 'utf8'), /<script src="\/preview\/seed\.js"><\/script>\n  <\/body>/);
    assert.deepEqual(readdirSync(join(dist, 'pack')).filter((name) => !name.endsWith('.klp')).sort(),
      ['manifest.json', 'manifest.json.sig']);
    const seeded = JSON.parse(readFileSync(join(dist, 'preview/hymns.json'), 'utf8'));
    assert.equal(seeded.rows.songs.length, hymns);
    for (const name of readdirSync(dist, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())) {
      const bytes = readFileSync(join(name.parentPath, name.name));
      assert.ok(!bytes.includes(trust.packKey), `${name.name} holds the pack key`);
    }
    await assert.rejects(stagePreview(dist), /unexpected index\.html/);
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
});
