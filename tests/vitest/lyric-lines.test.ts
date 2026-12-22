import { describe, expect, it } from 'vitest';
import { lyricLines } from '../../src/state/lyricLines';
import { formatString, strings } from '../../src/strings.gen';

describe('repeat marks presentation', () => {
  it('preserves source, typed inline pieces and translated speech', () => {
    const [plain, marked] = lyricLines(['zzork', 'plim (2), blaf']);
    expect(plain).toMatchObject({ source: 'zzork', part: 'NONE', hasMarks: false, speech: 'zzork' });
    expect(marked).toMatchObject({ source: 'plim (2), blaf', part: 'NONE', hasMarks: true,
      pieces: [{ type: 'words', text: 'plim' }, { type: 'repeat', times: 2 }, { type: 'words', text: ', blaf' }],
      speech: `plim, ${formatString('reader_repeat_times', 2)}, , blaf` });
  });
  it('preserves every position and reads group starts and endings', () => {
    const lines = lyricLines(['{zzork', 'plim', 'blaf} (3)', 'zup} (2)']);
    expect(lines.map((line) => line.part)).toEqual(['START', 'MIDDLE', 'END', 'ALONE']);
    expect(lines[0].speech).toBe(`${strings.reader_repeat_group_start}, zzork`);
    expect(lines[1].speech).toBe('plim');
    expect(lines[2].speech).toBe(`blaf, ${formatString('reader_repeat_group_end', 3)}`);
    expect(lines[3].groupTimes).toBe(2);
  });
  it('treats each stanza independently', () => {
    expect(lyricLines(['{zzork']).map((line) => line.part)).toEqual(['NONE']);
    expect(lyricLines(['plim} (2)']).map((line) => line.part)).toEqual(['ALONE']);
  });
});
