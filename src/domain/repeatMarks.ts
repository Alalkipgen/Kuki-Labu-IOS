// Repeat marks: port Android RepeatMarks.kt; source text stays unchanged for sharing.
import { trimKotlin } from './normalize.ts';
type Piece = { type: 'words'; text: string } | { type: 'repeat'; times: number };
type Line = { pieces: Piece[]; opensGroup: boolean; groupTimes: number | null; hasMarks: boolean };
type Group = { first: number; last: number; times: number };
type GroupPart = 'NONE' | 'START' | 'MIDDLE' | 'END' | 'ALONE';
export function parse(line: string): Line {
  const end = /([^ \t\n\v\f\r])\} \(([2-9])\)$/.exec(line);
  let body = end ? line.slice(0, end.index + 1) : line;
  const opensGroup = /^\{(?=[^ \t\n\v\f\r])/.test(body);
  if (opensGroup) body = body.slice(1);
  const pieces: Piece[] = [];
  const mark = / \(([2-9])\)(?=[ .,;:!?]|$)/g;
  let at = 0;
  for (const match of body.matchAll(mark)) {
    if (match.index > at) pieces.push({ type: 'words', text: body.slice(at, match.index) });
    pieces.push({ type: 'repeat', times: Number(match[1]) });
    at = match.index + match[0].length;
  }
  if (at < body.length) pieces.push({ type: 'words', text: body.slice(at) });
  const groupTimes = end ? Number(end[2]) : null;
  return { pieces, opensGroup, groupTimes, hasMarks: opensGroup || groupTimes !== null || pieces.some((p) => p.type === 'repeat') };
}
export function strip(line: string): string {
  return trimKotlin(parse(line).pieces.filter((p) => p.type === 'words').map((p) => p.text).join('').replace(/ {2,}/g, ' '));
}
export function groups(lines: string[]): Group[] {
  const result: Group[] = [];
  let openAt: number | null = null;
  lines.forEach((text, i) => {
    const line = parse(text);
    if (line.opensGroup) openAt = i;
    if (line.groupTimes !== null) { result.push({ first: openAt ?? i, last: i, times: line.groupTimes }); openAt = null; }
  });
  return result;
}
export function groupParts(lines: string[]): GroupPart[] {
  const parts: GroupPart[] = lines.map(() => 'NONE');
  for (const group of groups(lines)) for (let i = group.first; i <= group.last; i++) {
    parts[i] = group.first === group.last ? 'ALONE' : i === group.first ? 'START' : i === group.last ? 'END' : 'MIDDLE';
  }
  return parts;
}
export function spoken(line: string, times: (n: number) => string, groupStart: string, groupEnd: (n: number) => string): string {
  const parsed = parse(line), parts: string[] = [];
  if (parsed.opensGroup) parts.push(groupStart);
  for (const piece of parsed.pieces) {
    if (piece.type === 'repeat') { parts.push(times(piece.times)); continue; }
    const words = trimKotlin(piece.text);
    if (!words) continue;
    if (/^[.,;:!?]+$/.test(words) && parts.length) parts[parts.length - 1] += words;
    else parts.push(words);
  }
  if (parsed.groupTimes !== null) parts.push(groupEnd(parsed.groupTimes));
  return parts.join(', ');
}
