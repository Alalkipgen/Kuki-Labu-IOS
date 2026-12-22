// Origin guard (W-12): production downloads only on the permanent origin.
import { describe, expect, it } from 'vitest';
import { downloadsAllowed, PERMANENT_HOST } from '../../src/platform/originGuard.ts';

const at = (hostname: string, protocol = 'https:', port = '') => ({ protocol, hostname, port });

describe('origin guard', () => {
  it('allows the permanent origin in production', () => {
    expect(downloadsAllowed(at(PERMANENT_HOST), true)).toBe(true);
  });
  it.each([
    ['a deployment hash host', at('1a2b3c4d.kuki-labu.pages.dev')],
    ['a look-alike suffix', at('kuki-labu.pages.dev.example')],
    ['a trailing dot', at('kuki-labu.pages.dev.')],
    ['a copy', at('example.org')],
    ['localhost', at('localhost')],
    ['plain HTTP', at(PERMANENT_HOST, 'http:')],
    ['another port', at(PERMANENT_HOST, 'https:', '8443')],
  ])('refuses %s in production', (_name, location) => {
    expect(downloadsAllowed(location, true)).toBe(false);
  });
  it('does not restrict development and fixture builds', () => {
    expect(downloadsAllowed(at('localhost', 'http:', '5173'), false)).toBe(true);
  });
});
