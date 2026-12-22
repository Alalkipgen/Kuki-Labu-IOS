// Repeat marks: prepare Android's typed pieces and spoken text without changing the source lines.
import { groupParts, parse, spoken } from '../domain/repeatMarks.ts';
import { formatString, strings } from '../strings.gen.ts';

export function lyricLines(stanza: string[]) {
  const parts = groupParts(stanza);
  return stanza.map((source, index) => {
    const parsed = parse(source);
    return { source, part: parts[index]!, ...parsed,
      speech: parsed.hasMarks ? spoken(source, (n) => formatString('reader_repeat_times', n),
        strings.reader_repeat_group_start, (n) => formatString('reader_repeat_group_end', n)) : source };
  });
}
export type LyricLine = ReturnType<typeof lyricLines>[number];
