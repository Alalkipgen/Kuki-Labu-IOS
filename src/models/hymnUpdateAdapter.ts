import type { HymnDataManifest } from '../domain/hymnDataManifest.ts';
export type HymnUpdateCheck = { kind: 'available' | 'needsAppUpdate'; manifest: HymnDataManifest } |
  { kind: 'notSigned' | 'invalid' | 'upToDate' | 'unavailable' | 'error' };
export interface HymnUpdateAdapter {
  check(): Promise<HymnUpdateCheck>;
  install(): Promise<{ kind: string }>;
}
