// /btw side questions run no hook and reach no transcript; Claude Code's prompt history is the one
// place they land, so they are filed from there and answered later by the session that saw them.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { contextOf } from '../engine/context.ts';
import { newLines, parseLines } from '../engine/jsonl.ts';
import type { Store } from '../engine/store.ts';
import type { Item } from '../engine/types.ts';

const BTW = /^\/btw\s+([\s\S]+)$/;

/** Every Claude config directory here that keeps a prompt history. */
export function configDirs(home = homedir()): string[] {
  return readdirSync(home)
    .filter((n) => /^\.claude(-[\w-]+)?$/.test(n))
    .map((n) => join(home, n))
    .filter((d) => existsSync(join(d, 'history.jsonl')));
}

/**
 * Files each /btw asked since the last look at `configDir`'s history as a question owed by its
 * session. The first look only marks the end: old side questions belong to sessions long gone.
 */
export function fileBtws(store: Store, configDir: string): Item[] {
  const path = join(configDir, 'history.jsonl');
  if (!existsSync(path)) return [];
  return store.advance(`history:${path}`, (at) => {
    if (at == null) return { at: statSync(path).size, out: [] };
    const { lines, end } = newLines(path, at);
    const filed: Item[] = [];
    const btws = lines.filter((l) => l.includes('/btw'));
    for (const entry of parseLines<Record<string, unknown>>(btws)) {
      const m = typeof entry.display === 'string' ? BTW.exec(entry.display.trim()) : null;
      if (!m) continue;
      const ctx = contextOf({ session: entry.sessionId, cwd: entry.project, configDir });
      if (answeredAside(store, ctx.session, m[1] as string)) continue;
      filed.push(
        ...store.take([{ kind: 'question', text: m[1] as string, via: 'btw' }], null, ctx),
      );
    }
    return { at: end, out: filed };
  });
}

/** Whether the mod already caught this /btw and filed its answer, which history records all the same. */
function answeredAside(store: Store, session: string | null, text: string): boolean {
  if (!session) return false;
  return store.list('all', { session }).some((i) => i.via === 'btw' && i.text === text.trim());
}

/** This session's /btw questions not yet put to its agent; each is put once, by whichever hook comes first. */
export function untoldBtws(store: Store, session: string): Item[] {
  return store
    .list('owed', { session })
    .filter((i) => i.via === 'btw')
    .filter((i) => store.chaseOnce(`btw-told:${i.ref}`));
}

/** Asks the agent to settle side questions it never saw. */
export function btwRule(items: Item[]): string {
  const list = items.map((i) => `${i.ref} "${i.text}"`).join('; ');
  return (
    `The user asked ${items.length === 1 ? 'this' : 'these'} with /btw, which you never saw: ${list}. ` +
    'The answer they got was shown once and kept nowhere. Settle each with `settle` (`basis` and `scope` too), ' +
    'in a note that stands on its own, drawing on what this session knows; no need to answer in chat.'
  );
}
