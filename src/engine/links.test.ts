import { describe, expect, it } from 'vitest';
import { linkedPaths, localPath } from './links.ts';

describe('localPath', () => {
  it('reads the path a link target names, without its line or fragment', () => {
    expect(localPath('/r/a.ts:42:7')).toBe('/r/a.ts');
    expect(localPath('file:///r/a.ts')).toBe('/r/a.ts');
    expect(localPath('/r/a.ts#L42')).toBe('/r/a.ts');
    expect(localPath('/r/my%20notes%23.md')).toBe('/r/my notes#.md');
    expect(localPath('https://e.com/a')).toBeNull();
    expect(localPath('a.ts')).toBeNull();
  });

  it('decodes once, and keeps a `%` that encodes nothing', () => {
    expect(localPath('/r/%2520.md')).toBe('/r/%20.md');
    expect(localPath('/r/a%20b 100%.md')).toBe('/r/a b 100%.md');
    expect(localPath('/r/%ff.md')).toBe('/r/%ff.md');
  });
});

describe('linkedPaths', () => {
  it('reads every form of markdown link', () => {
    const note = [
      '[a](/r/a.ts:3), ![b](/r/b.png "a title"), [`c`](</r/c d.ts>), [e](/r/(shop)/[id]/page.tsx)',
      '[f][f], [g]( /r/g\\_h.ts )',
      '',
      '[f]: /r/f.ts',
    ].join('\n');
    expect(linkedPaths(note)).toEqual([
      '/r/a.ts',
      '/r/b.png',
      '/r/c d.ts',
      '/r/(shop)/[id]/page.tsx',
      '/r/g_h.ts',
      '/r/f.ts',
    ]);
  });

  it('skips paths that are only text or code', () => {
    const note =
      'See /r/a.ts, `[b](/r/b.ts)`, and [c](/r/c d.ts), [f](/r/f.ts\n\n```md\n[d](/r/d.ts)\n```\n\n[e](/r/e.ts)';
    expect(linkedPaths(note)).toEqual(['/r/e.ts']);
  });
});
