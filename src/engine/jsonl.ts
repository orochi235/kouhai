// Reading files other processes are still appending JSON lines to.
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';

/**
 * A file's bytes from `offset`, or its last `-offset` bytes when negative, and where they begin.
 * A file shorter than `offset` was replaced, so it is read from the start. Null when it can't be opened.
 */
export function readFrom(path: string, offset: number): { bytes: Buffer; start: number } | null {
  let fd: number;
  try {
    fd = openSync(path, 'r');
  } catch {
    return null;
  }
  try {
    const size = fstatSync(fd).size;
    const start = offset < 0 ? Math.max(0, size + offset) : size < offset ? 0 : offset;
    const bytes = Buffer.alloc(size - start);
    readSync(fd, bytes, 0, bytes.length, start);
    return { bytes, start };
  } finally {
    closeSync(fd);
  }
}

/** The whole lines from byte `offset`, and the offset after the last; one still being written is left. */
export function newLines(path: string, offset: number): { lines: string[]; end: number } {
  const read = readFrom(path, offset);
  if (!read) return { lines: [], end: offset };
  const whole = read.bytes.lastIndexOf(0x0a) + 1;
  const lines = read.bytes.subarray(0, whole).toString('utf8').split('\n');
  return { lines, end: read.start + whole };
}

/** Each line that parses; blank and broken ones are skipped. */
export const parseLines = <T>(lines: string[]): T[] =>
  lines.flatMap((l) => {
    try {
      return l ? [JSON.parse(l) as T] : [];
    } catch {
      return [];
    }
  });
