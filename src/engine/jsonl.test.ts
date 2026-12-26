import { appendFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { newLines, parseLines, readFrom } from './jsonl.ts';

const file = (text: string) => {
  const p = join(mkdtempSync(join(tmpdir(), 'kouhai-')), 'a.jsonl');
  writeFileSync(p, text);
  return p;
};

describe('newLines', () => {
  it('returns whole lines from an offset, and the next offset in bytes', () => {
    const p = file('"é"\n"b"\n"c');
    const first = newLines(p, 0);
    expect(parseLines(first.lines)).toEqual(['é', 'b']);
    expect(first.end).toBe(9);
    expect(parseLines(newLines(p, first.end).lines)).toEqual([]);
    appendFileSync(p, '"\n');
    expect(parseLines(newLines(p, first.end).lines)).toEqual(['c']);
  });

  it('starts over in a file that was replaced, and stays put when there is none', () => {
    expect(newLines(file('1\n'), 100)).toEqual({ lines: ['1', ''], end: 2 });
    expect(newLines('/nope.jsonl', 7)).toEqual({ lines: [], end: 7 });
  });
});

describe('readFrom', () => {
  it('reads the end of a file for a negative offset, or all of a shorter one', () => {
    const p = file('abcdef');
    expect(readFrom(p, -2)).toMatchObject({ start: 4, bytes: Buffer.from('ef') });
    expect(readFrom(p, -99)).toMatchObject({ start: 0, bytes: Buffer.from('abcdef') });
  });
});
