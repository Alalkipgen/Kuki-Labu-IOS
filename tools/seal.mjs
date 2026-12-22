#!/usr/bin/env node
// Sealed pack writer: the same KLP2 bytes as `seal` in Android's tool/PackSeal.java.
// The key comes from an environment variable, never from the command line.
import { createCipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export function headerJson({ keyId, dataVersion, contentHash, packMode }) {
  if (!/^[a-z0-9][a-z0-9-]{0,31}(?![\s\S])/.test(keyId)) throw new Error('bad key id');
  if (!Number.isInteger(dataVersion) || dataVersion < 1 || dataVersion > 2147483647) throw new Error('dataVersion must be at least 1');
  if (!/^[0-9a-f]{64}(?![\s\S])/.test(contentHash)) throw new Error('contentHash must be 64 lowercase hex digits');
  if (packMode !== 'release' && packMode !== 'dev') throw new Error('packMode must be release or dev');
  return JSON.stringify({ format: 2, keyId, dataVersion, contentHash, packMode });
}
export function seal(json, key, header) {
  if (key.length !== 32) throw new Error(`a pack key is 32 bytes, got ${key.length}`);
  const text = Buffer.from(headerJson(header), 'utf8');
  const prefix = Buffer.concat([Buffer.from('KLP2', 'ascii'), Buffer.from([text.length >>> 8, text.length & 0xff]), text]);
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce, { authTagLength: 16 });
  cipher.setAAD(prefix);
  return Buffer.concat([prefix, nonce, cipher.update(gzipSync(json)), cipher.final(), cipher.getAuthTag()]);
}
function main(args) {
  const options = {};
  const files = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) options[args[i].slice(2)] = args[++i];
    else files.push(args[i]);
  }
  const needed = ['key-env', 'key-id', 'data-version', 'content-hash', 'pack-mode'];
  if (files.length !== 2 || needed.some((name) => !options[name])) {
    throw new Error('usage: seal.mjs --key-env VAR --key-id ID --data-version N --content-hash HEX --pack-mode MODE IN.json OUT.klp');
  }
  const encoded = (process.env[options['key-env']] ?? '').replace(/\s/g, '');
  if (!/^[A-Za-z0-9+/]{43}=(?![\s\S])/.test(encoded)) throw new Error(`environment variable ${options['key-env']} does not hold a 32-byte key`);
  if (!/^[0-9]+(?![\s\S])/.test(options['data-version'])) throw new Error('dataVersion must be at least 1');
  const sealed = seal(readFileSync(files[0]), Buffer.from(encoded, 'base64'), { keyId: options['key-id'],
    dataVersion: Number(options['data-version']), contentHash: options['content-hash'], packMode: options['pack-mode'] });
  writeFileSync(files[1], sealed);
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(`seal: ${error.message}`); process.exitCode = 1; }
}
