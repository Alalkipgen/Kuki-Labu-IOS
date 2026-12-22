import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, parseResources } from '../tools/gen-strings.mjs';

const xml = (body) => `<resources>${body}</resources>`;
test('string generator decodes XML and Android escapes and plural forms', () => {
  const resources = parseResources(xml(`<string name="word">Qux &amp; Zor\\'s\\nnext</string><plurals name="count"><item quantity="one">%d item</item><item quantity="other">%d items</item></plurals>`));
  assert.deepEqual(resources, { word: "Qux & Zor's\nnext", count: { one: '%d item', other: '%d items' } });
});
test('string generator rejects invalid, duplicate and unsupported resource forms', () => {
  for (const source of [
    '<!DOCTYPE resources [<!ENTITY x "a">]><resources/>',
    xml('<string name="x">a</string><string name="x">b</string>'),
    xml('<string name="x"><b>text</b></string>'),
    xml('<string name="x">bad\\q</string>'),
    xml('<string name="x">%f</string>'),
    xml('<string name="x" extra="x">x</string>'),
    xml('<plurals name="p"><item quantity="one">x</item></plurals>'),
  ]) assert.throws(() => parseResources(source));
});
test('string generator enforces exclusions and refuses duplicate web keys', () => {
  const android = xml('<string name="z">Z</string><string name="a">A</string>');
  const web = xml('<string name="w">W</string>');
  const out = generate(android, web, ['z']);
  assert.ok(!out.includes('"z":'));
  assert.ok(out.indexOf('"a":') < out.indexOf('"w":'));
  assert.throws(() => generate(android, web, ['missing']));
  assert.throws(() => generate(android, xml('<string name="a">override</string>'), []));
});
