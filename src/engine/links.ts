// The one reading of the local files a note links, for tracking them and for opening them.

/** A path in a link, percent-decoded once; a `%` that encodes nothing stands for itself. */
const decode = (path: string) =>
  path.replace(/(?:%[0-9a-f]{2})+/gi, (bytes) => {
    try {
      return decodeURIComponent(bytes);
    } catch {
      return bytes;
    }
  });

/** The absolute path a link target names, without its fragment or `:line`; null for anything else. */
export function localPath(target: string): string | null {
  const path = target.replace(/^file:\/\//, '').replace(/#.*$/s, '');
  return path.startsWith('/') ? decode(path).replace(/:\d+(:\d+)?$/, '') : null;
}

const FENCE = /^ {0,3}(`{3,}|~{3,}).*\n[\s\S]*?^ {0,3}\1[`~]*[ \t]*$/gm;
const CODE_SPAN = /(?<![\\`])(`+)(?!`)(?:(?!\n\s*\n)[\s\S])*?(?<!`)\1(?!`)/g;
/** A link's target: `<…>`, or no spaces and any parentheses in pairs. */
const TARGET = String.raw`(?:<([^<>\n]*)>|((?:\\.|[^\s()\\]|\((?:\\.|[^\s()\\])*\))+))`;
const INLINE = new RegExp(String.raw`\]\(\s*${TARGET}(?=\s*\)|\s+["'(])`, 'g');
/** `[name]: target` on a line of its own. */
const DEFINITION = new RegExp(
  String.raw`^ {0,3}\[[^\]\n]+\]:[ \t]*${TARGET}(?=[ \t]*$|[ \t]+["'(])`,
  'gm',
);

/** Every local path a note's markdown links, each once. */
export function linkedPaths(note: string): string[] {
  const prose = note.replace(FENCE, '').replace(CODE_SPAN, '');
  const out = new Set<string>();
  for (const m of [...prose.matchAll(INLINE), ...prose.matchAll(DEFINITION)]) {
    const path = localPath((m[1] ?? m[2] ?? '').replace(/\\([!-/:-@[-`{-~])/g, '$1'));
    if (path) out.add(path);
  }
  return [...out];
}
