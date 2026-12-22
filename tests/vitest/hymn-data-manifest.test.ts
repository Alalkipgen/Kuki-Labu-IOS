import { describe, expect, it } from 'vitest';
import { check, parse, packProblem, webProblem, webPackProblem, type HymnDataManifest } from '../../src/domain/hymnDataManifest';
const digest = 'ab'.repeat(32);
const sample: HymnDataManifest = { schema: 1, channel: 'prod', packFormat: 2, keyId: 'prod-1',
  dataVersion: 3, contentHash: digest, packMode: 'release', songCount: 2,
  books: [{ id: 'sample', title: 'Sample', hymns: 2 }], tag: 'data-v3', file: 'hymns-v3-abababab.klp',
  size: 20, sha256: digest, minAppVersionCode: 0, publishedAt: null };
const verify = (m: HymnDataManifest, version = 1, hash: string | null = null) => check(m, 'prod', 'prod-1', version, hash, 1);
describe('hymn manifest policy', () => {
  it('parses Android typed fields and preserves signed 64-bit values', () => {
    const raw = JSON.stringify(sample);
    expect(parse(raw)).toEqual(sample);
    expect(parse(raw.replace('"schema":1', '"schema":"1e2"'))?.schema).toBe(100);
    expect(parse(raw.replace('"schema":1', '"schema":1.0'))).toBeNull();
    expect(parse(raw.replace('"schema":1', '"schema":"bad","schema":1'))).toBeNull();
    expect(parse(raw.replace('"size":20', '"size":9223372036854775807'))?.size).toBe(9223372036854775807n);
    expect(parse(raw.replace('"size":20', '"size":9223372036854775808'))).toBeNull();
  });
  it('checks policy before comparing versions', () => {
    expect(verify(sample).kind).toBe('available');
    expect(verify(sample, 3).kind).toBe('upToDate');
    expect(verify({ ...sample, schema: 2 }, 3).kind).toBe('invalid');
    expect(verify({ ...sample, minAppVersionCode: 2 }).kind).toBe('needsAppUpdate');
  });
  it('rejects unsafe paths, bad hashes and unsettled pack rights', () => {
    expect(verify({ ...sample, file: '../unsafe.klp' }).kind).toBe('invalid');
    expect(verify({ ...sample, sha256: 'x' }).kind).toBe('invalid');
    expect(verify({ ...sample, sha256: digest + '\n' }).kind).toBe('invalid');
    expect(verify({ ...sample, file: sample.file + '\n' }).kind).toBe('invalid');
    expect(verify({ ...sample, books: [{ id: 'sample\n', title: 'Sample', hymns: 2 }] }).kind).toBe('invalid');
    expect(packProblem(sample, [['sample', 2]], ['unsettled'], 2)).not.toBeNull();
    expect(packProblem(sample, [['sample', 2]], ['permission'], 2)).toBeNull();
  });
  it('requires the web channel, trusted fixture key identifier, release mode and settled rights', () => {
    const web = { ...sample, channel: 'web', keyId: 'fixture-id' };
    expect(webProblem(web, 'fixture-id')).toBeNull();
    expect(webProblem(web, 'another-id')).not.toBeNull();
    expect(webProblem({ ...web, packMode: 'dev' }, 'fixture-id')).not.toBeNull();
    expect(webProblem({ ...web, tag: 'data-v4' }, 'fixture-id')).not.toBeNull();
    expect(webProblem({ ...web, size: NaN }, 'fixture-id')).not.toBeNull();
    expect(webProblem({ ...web, songCount: 2147483648 }, 'fixture-id')).not.toBeNull();
    expect(webPackProblem(web, [['sample', 2]], [], 2)).not.toBeNull();
    expect(webPackProblem(web, [['sample', 2]], ['permission'], 2)).toBeNull();
  });
});
