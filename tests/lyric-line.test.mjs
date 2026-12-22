// Repeat marks: exercise the real component with synthetic lines, without a browser or fixture data.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

let server, renderLine, lyricLines;
before(async () => {
  server = await createServer({ configFile: false, plugins: [svelte()], optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  const { render } = await server.ssrLoadModule('svelte/server');
  const { default: Component } = await server.ssrLoadModule('/src/ui/components/LyricLine.svelte');
  ({ lyricLines } = await server.ssrLoadModule('/src/state/lyricLines.ts'));
  renderLine = (line) => render(Component, { props: { line } }).body;
});
after(async () => { await server?.close(); });

test('repeat marks: plain text is rendered without a pill or bar', () => {
  const html = renderLine(lyricLines(['zzork'])[0]);
  assert.match(html, /data-line="zzork" data-group-part="NONE"/);
  assert.doesNotMatch(html, /data-repeat(?:-bar)?=/);
  assert.doesNotMatch(html, /data-shown=/);
});
test('repeat marks: visual pills and bars are hidden while spoken text is retained', () => {
  const [first, , last] = lyricLines(['{zzork (2)', 'plim', 'blaf} (3)']);
  for (const [line, part, badge] of [[first, 'START', '×2'], [last, 'END', '×3']]) {
    const html = renderLine(line);
    assert.match(html, new RegExp(`data-group-part="${part}"`));
    assert.match(html, /data-repeat-bar="" aria-hidden="true"/);
    assert.match(html, /data-shown="" aria-hidden="true"/);
    assert.match(html, /class="spoken /);
    assert.ok(html.includes(line.speech));
    assert.ok(html.includes(badge));
    assert.equal((html.match(/data-repeat=""/g) ?? []).length, 1);
  }
});
test('repeat marks: source text is escaped instead of interpreted as markup', () => {
  const html = renderLine(lyricLines(['<zzork> (2)'])[0]);
  assert.match(html, /&lt;zzork(?:&gt;|>)/);
  assert.ok(!html.includes('<zzork>'));
});
