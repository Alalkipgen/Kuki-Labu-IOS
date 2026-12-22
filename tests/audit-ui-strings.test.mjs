import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectStrings, scanUiStrings } from '../tools/audit-ui-strings.mjs';

const svelte = (text) => inspectStrings('src/ui/A.svelte', text).map((finding) => finding.rule);
const module = (text) => inspectStrings('src/ui/a.ts', text).map((finding) => finding.rule);

test('text written in markup fails', () => {
  for (const text of ['<p>Saved</p>', '<button>\n  Save\n</button>', '<p>{"Saved"}</p>', '<p>{ok ? "Yes" : ""}</p>',
    '<p>{name || "Unknown"}</p>', '<p>{`Hymn ${n}`}</p>', '<p>{"Page " + n}</p>', '<p>{format(s.x, "books")}</p>',
    '<svg><title>Close</title></svg>', '{#if a}<b>No</b>{/if}', '{#each a as b}x{/each}',
    '<svelte:head><title>Home</title></svelte:head>', '<p>{["One", "Two"][i]}</p>']) {
    assert.notDeepEqual(svelte(text), [], text);
  }
});

test('hardcoded aria-label, title, alt, placeholder and other text attributes fail', () => {
  for (const text of ['<button aria-label="Close">×</button>', '<a title="Back">←</a>', '<img alt="Cover" src={src}>',
    '<input placeholder="Search">', '<input placeholder={"Search"}>', '<a title={a ? "Open" : s.close}>x</a>',
    '<div aria-valuetext="{n} seconds"></div>', '<input type="submit" value="Go">', '<Row label="Sound" />',
    '<Row title={`Book ${n}`} />', '<Row confirm="Delete this list" />', '<div aria-roledescription="page"></div>']) {
    assert.notDeepEqual(svelte(text), [], text);
  }
});

test('hardcoded text in scripts, snippets, handlers and CSS fails', () => {
  for (const text of ['<script>const x = "No hymns found";</script>', '<script>let { label = "Save" } = $props();</script>',
    '<script lang="ts">const tabs = [{ title: "Library" }];</script>', '<script>document.title = "Reader";</script>',
    '<script>el.setAttribute("aria-label", "Close");</script>', '{@render row("Saved")}', '{@const x = "Try again"}{x}',
    '<button onclick={() => toast("Added to list")}>+</button>', '<style>.a::after { content: "New"; }</style>']) {
    assert.notDeepEqual(svelte(text), [], text);
  }
  assert.notDeepEqual(module('export const emptyMessage = "Empty";'), []);
  assert.notDeepEqual(module('export const x = `Press here ${n}`;'), []);
});

test('strings from the generated table and non-words pass', () => {
  const clean = `<script lang="ts">
    import { strings } from '../strings.gen.ts';
    import Icon from './Icon.svelte';
    type Tab = 'library' | 'search';
    let { tab, n }: { tab: Tab; n: number } = $props();
    const path = '/reader/' + n;
    const easing = 'cubic-bezier(0.2, 0, 0, 1)';
    const transition = 'transform 300ms ease-out';
    const title = strings.app_name;
  </script>
  <h1 class="top bar" data-tab="library one">{title} · {n}</h1>
  <button type="button" aria-label={strings.tab_library} class={tab === 'library' ? 'tab on' : 'tab'}
    class:active={tab === 'search'} style="color: red">×</button>
  <Icon name="close" />
  {#if tab === 'library'}<p>{strings[tab]} {n}×</p>{/if}
  <svg viewBox="0 0 24 24"><path d="M2 2 L4 4 Z" /></svg>
  <style>.a::before { content: "\\201C"; } .b::after { content: attr(data-n); }</style>`;
  assert.deepEqual(svelte(clean), []);
});

test('unparseable UI files fail closed and findings never quote the text', () => {
  assert.deepEqual(svelte('<p>{</p>'), ['unparseable Svelte']);
  assert.deepEqual(module('const = ;'), ['unparseable script']);
  assert.deepEqual(inspectStrings('src/ui/A.svelte', '\n<p>Secret words</p>'), [{ line: 2, rule: 'text in markup' }]);
});

test('the scan covers src/ui only and refuses symlinks', () => {
  const root = mkdtempSync(join(tmpdir(), 'ui-strings-'));
  try {
    assert.deepEqual(scanUiStrings(root), []);
    mkdirSync(join(root, 'src/ui/screens'), { recursive: true });
    writeFileSync(join(root, 'src/other.ts'), 'export const label = "Outside";');
    writeFileSync(join(root, 'src/ui/screens/a.css'), '.a::after { content: "Hi"; }');
    assert.deepEqual(scanUiStrings(root), [{ path: 'src/ui/screens/a.css', line: 1, rule: 'text in CSS content' }]);
    symlinkSync(join(root, 'src/other.ts'), join(root, 'src/ui/link.ts'));
    assert.throws(() => scanUiStrings(root), /symlink/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
