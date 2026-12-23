// Reader: present a loaded entry with the Android title and repeat-mark rules.
import { strip } from '../domain/repeatMarks.ts';
import { display } from '../domain/titleCase.ts';
import { display as solfaDisplay } from '../domain/solfaLine.ts';
import { formatString } from '../strings.gen.ts';
import type { HymnEntry } from '../models/hymn.ts';
import { lyricLines } from './lyricLines.ts';

export function reading(entry: HymnEntry) {
  const { tune, meter, scripture, solfa } = entry.text;
  const meta = [tune === null ? null : formatString('reader_tune', tune), meter, scripture].filter((part) => part !== null).join(' · ');
  return { title: display(entry.text.title), meta, solfa: solfa?.trim() ? solfaDisplay(solfa) : null, verses: entry.text.verses.map(lyricLines),
    chorus: entry.text.chorus === null ? null : lyricLines(entry.text.chorus) };
}

// FoldedChorus: omit repeat marks and terminal punctuation before the ellipsis.
export function foldedChorusPreview(firstLine: string): string {
  return ` · ${strip(firstLine).replace(/[,.;: ]+$/, '')}…`;
}
