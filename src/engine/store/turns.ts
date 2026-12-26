// The turns table: the prompt and place each turn began with, for the items filed in it.
import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Row } from '../rows.ts';
import type { Context, Turn } from '../types.ts';

const PROMPT_CAP = 4000;

export function addTurn(db: DatabaseSync, at: number, ctx: Context, prompt: string): Turn {
  const turn: Turn = {
    ...ctx,
    id: `turn-${randomBytes(4).toString('hex')}`,
    prompt: prompt.slice(0, PROMPT_CAP),
    at,
  };
  db.prepare(
    'INSERT INTO turns (id, session, harness, cwd, root, repo, transcript, prompt, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(
    turn.id,
    turn.session,
    turn.harness,
    turn.cwd,
    turn.root,
    turn.repo,
    turn.transcript,
    turn.prompt,
    turn.at,
  );
  return turn;
}

export function turnAt(db: DatabaseSync, id: string): Turn | null {
  const r = db.prepare('SELECT * FROM turns WHERE id = ?').get(id) as Row | undefined;
  if (!r) return null;
  const s = (k: string) => (r[k] == null ? null : String(r[k]));
  return {
    id: String(r.id),
    session: s('session'),
    harness: s('harness'),
    cwd: s('cwd'),
    root: s('root'),
    repo: s('repo'),
    transcript: s('transcript'),
    prompt: String(r.prompt),
    at: Number(r.at),
  };
}

/** When this session's latest turn began, or null for a session with no turns yet. */
export function lastTurnAt(db: DatabaseSync, session: string): number | null {
  const r = db.prepare('SELECT MAX(at) AS at FROM turns WHERE session = ?').get(session) as
    | Row
    | undefined;
  return r?.at == null ? null : Number(r.at);
}

/** Whether this session opened a turn for a prompt. */
export function heard(db: DatabaseSync, session: string, prompt: string): boolean {
  return Boolean(
    db
      .prepare('SELECT 1 FROM turns WHERE session = ? AND prompt = ?')
      .get(session, prompt.slice(0, PROMPT_CAP)),
  );
}
