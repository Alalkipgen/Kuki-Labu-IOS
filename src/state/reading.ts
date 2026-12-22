// Reader: present a loaded entry with the Android title and repeat-mark rules.
import { display } from '../domain/titleCase.ts';
import type { HymnEntry } from '../models/hymn.ts';
import { lyricLines } from './lyricLines.ts';

export function reading(entry: HymnEntry) {
  return { title: display(entry.text.title), verses: entry.text.verses.map(lyricLines),
    chorus: entry.text.chorus === null ? null : lyricLines(entry.text.chorus) };
}
