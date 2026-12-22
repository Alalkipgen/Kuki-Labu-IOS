#!/usr/bin/env node
// Tracked-content audit: report paths and categories, never matched values.
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const restricted = [
  /(^|\/)(?:private-data|real-data|\.upstream|\.wrangler|\.env(?:\..*)?|\.dev\.vars)(?:\/|$)/i,
  /(^|\/)(?:hymns-pack[^/]*\.json|kuki-labu-data)(?:\/|$)/i,
  /(^|\/)data\/(?:real|corpus|songs|books|hymns)(?:\/|\.json$)/i,
  /\.(?:klp|key|pem|p8|jks)$/i,
];
const privateKey = new RegExp(['-----BE', 'GIN (?:[A-Z0-9]+ )*PRIVATE KEY-----'].join(''));
const knownToken = new RegExp('\\b(?:' + [
  'gh[pousr]_[A-Za-z0-9]{20,}',
  'github_pat_[A-Za-z0-9_]{20,}',
  'xox[baprs]-[A-Za-z0-9-]{20,}',
  'AKIA[0-9A-Z]{16}',
  'AIza[0-9A-Za-z_-]{35}',
].join('|') + ')\\b');
const assignedSecret = /\b(?:api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret|password|token)\s*[:=]\s*["'][A-Za-z0-9_./+~=-]{20,}["']/i;

export function inspect(path, bytes) {
  const findings = [];
  if (restricted.some((rule) => rule.test(path))) findings.push('restricted path');
  const content = bytes.toString('latin1');
  if (privateKey.test(content)) findings.push('private-key header');
  if (knownToken.test(content) || assignedSecret.test(content)) findings.push('credential-like value');
  return findings;
}

export function scanTracked(root) {
  const paths = execFileSync('git', ['ls-files', '-z'], { cwd: root }).toString('utf8').split('\0').filter(Boolean);
  const findings = [];
  for (const path of paths) {
    const absolute = resolve(root, path);
    if (!absolute.startsWith(resolve(root) + sep)) { findings.push({ path, category: 'invalid path' }); continue; }
    let working, staged;
    try {
      if (lstatSync(absolute).isSymbolicLink()) { findings.push({ path, category: 'tracked symlink not scanned' }); continue; }
      working = readFileSync(absolute);
      staged = execFileSync('git', ['show', `:${path}`], { cwd: root, maxBuffer: 32 * 1024 * 1024 });
    } catch { findings.push({ path, category: 'unreadable tracked file or index entry' }); continue; }
    for (const category of new Set([...inspect(path, working), ...inspect(path, staged)])) findings.push({ path, category });
  }
  return { count: paths.length, findings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
    const result = scanTracked(root);
    for (const finding of result.findings) console.error(`FAIL: ${finding.path} — ${finding.category}`);
    console.log(`Tracked-content audit: ${result.count} files; ${result.findings.length} finding(s). Pattern scan only.`);
    process.exitCode = result.findings.length ? 1 : 0;
  } catch (error) { console.error(`Tracked-content audit failed: ${error.message.split('\n')[0]}`); process.exitCode = 1; }
}
