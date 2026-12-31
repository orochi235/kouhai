import { readFileSync } from 'node:fs';
import { newLines, parseLines, readFrom } from './jsonl.ts';
import { isFiled, namesKouhai, ownTool } from './names.ts';
import { RefScheme } from './refs.ts';

/** Enough of the transcript's end to hold the current turn. */
const TAIL_BYTES = 4 * 1024 * 1024;

export type MidTurn = { key: string; text: string };

export type Line = Record<string, unknown> & {
  type?: string;
  origin?: { kind?: string };
  message?: { content?: unknown };
  attachment?: Record<string, unknown>;
};

/** The lines at the end of a transcript, its last one counted even without a newline yet. */
export function tail(path: string): Line[] {
  const read = readFrom(path, -TAIL_BYTES);
  if (!read) return [];
  const lines = read.bytes.toString('utf8').split('\n');
  return parseLines(read.start > 0 ? lines.slice(1) : lines);
}

/** The whole lines of a transcript from byte `offset`, and the offset after the last of them. */
export function linesFrom(path: string, offset: number): { lines: Line[]; end: number } {
  const { lines, end } = newLines(path, offset);
  return { lines: parseLines(lines), end };
}

/** The text of a message part's content, whether a string or a list of strings and text blocks. */
export const textOf = (c: unknown): string =>
  typeof c === 'string'
    ? c
    : Array.isArray(c)
      ? (c as unknown[])
          .map((t) => (typeof t === 'string' ? t : String((t as { text?: unknown }).text ?? '')))
          .join('\n')
      : '';

export const isPrompt = (l: Line) =>
  l.type === 'user' && l.origin?.kind === 'human' && typeof l.message?.content === 'string';

/** The index of the last prompt the user typed, or -1 when these lines all follow it. */
export const lastPrompt = (lines: Line[]): number => lines.findLastIndex(isPrompt);

export const isMidTurn = (l: Line) =>
  l.type === 'attachment' &&
  l.attachment?.type === 'queued_command' &&
  l.attachment.commandMode === 'prompt' &&
  l.attachment.humanTurn !== false;

/** A call to kouhai's `take` or `settle`. */
const isLedgerCall = (l: Line) =>
  l.type === 'assistant' &&
  Array.isArray(l.message?.content) &&
  (l.message.content as { type?: string; name?: string }[]).some(
    (c) => c.type === 'tool_use' && ['take', 'settle'].includes(ownTool(c.name) ?? ''),
  );

/**
 * Messages the user sent while this turn was running, after which the agent never touched the
 * ledger. They reach the agent without a prompt hook, so they are where instructions get lost.
 */
export function unledgeredMidTurn(path: string): MidTurn[] {
  const lines = tail(path);
  const out: MidTurn[] = [];
  for (let i = lastPrompt(lines) + 1; i < lines.length; i++) {
    const l = lines[i] as Line;
    if (isMidTurn(l)) {
      const a = l.attachment as Record<string, unknown>;
      out.push({
        key: String(a.source_uuid ?? l.uuid ?? i),
        text: String(a.prompt ?? ''),
      });
    } else if (isLedgerCall(l)) {
      out.length = 0;
    }
  }
  return out;
}

/**
 * The kouhai tools this session was given, from the transcript's tool-list records: null when
 * the transcript says nothing about them (no tool search, or not yet connected), and `failed`
 * when the server failed to connect.
 */
export function kouhaiTools(path: string): { names: string[]; failed: boolean } | null {
  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch {
    return null;
  }
  const names = new Set<string>();
  let seen = false;
  let failed = false;
  const ours = (v: unknown) =>
    Array.isArray(v)
      ? v.filter((n): n is string => typeof n === 'string' && ownTool(n) != null)
      : [];
  for (const l of raw.split('\n')) {
    if (!l.includes('"deferred_tools_delta"')) continue;
    let a: Record<string, unknown> | undefined;
    try {
      a = (JSON.parse(l) as Line).attachment;
    } catch {
      continue;
    }
    if (a?.type !== 'deferred_tools_delta') continue;
    for (const n of ours(a.addedNames)) {
      names.add(n);
      seen = true;
    }
    for (const n of ours(a.removedNames)) {
      names.delete(n);
      seen = true;
    }
    const down =
      Array.isArray(a.failedMcpServers) &&
      a.failedMcpServers.some((x) => namesKouhai(JSON.stringify(x)));
    if (down) seen = true;
    failed = down;
  }
  if (!seen) return null;
  return { names: [...names].flatMap((n) => ownTool(n) ?? []), failed };
}

/** The refs `take` returned anywhere in a transcript, read from its tool results. */
export function filedRefs(path: string, refs = new RefScheme()): string[] {
  const line = new RegExp(`^${refs.source}(?![\\w-])`, 'gim');
  const found = new Set<string>();
  for (const l of tail(path)) {
    const content = l.type === 'user' ? l.message?.content : null;
    if (!Array.isArray(content)) continue;
    for (const c of content as { type?: string; content?: unknown }[]) {
      if (c.type !== 'tool_result') continue;
      const body = textOf(c.content);
      if (!isFiled(body)) continue;
      for (const m of body.matchAll(line)) found.add(m[1] as string);
    }
  }
  return [...found];
}
