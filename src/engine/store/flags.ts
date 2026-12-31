// What is marked on an item already filed: read, archived, pinned, misfiled.
import type { DatabaseSync } from 'node:sqlite';
import type { RefScheme } from '../refs.ts';
import { type Row, WHERE } from '../rows.ts';
import type { Kind } from '../types.ts';

export function flag(
  db: DatabaseSync,
  id: number,
  at: number,
  column: 'read_at' | 'archived_at',
  on: boolean,
) {
  db.prepare(`UPDATE items SET ${column} = ?, updated_at = ? WHERE id = ?`).run(
    on ? at : null,
    at,
    id,
  );
}

export function pin(db: DatabaseSync, id: number, at: number, pinned: boolean) {
  db.prepare('UPDATE items SET pinned = ?, updated_at = ? WHERE id = ?').run(
    pinned ? 1 : 0,
    at,
    id,
  );
}

/**
 * Marks an item as one that should never have been filed, with the user's reason, and archives
 * it; `false` undoes both. Recent misfiles teach later sessions what not to file.
 */
export function misfile(
  db: DatabaseSync,
  id: number,
  at: number,
  misfiled: boolean,
  why: string | null,
) {
  db.prepare(
    'UPDATE items SET misfiled_at = ?, misfiled_why = ?, archived_at = ?, updated_at = ? WHERE id = ?',
  ).run(misfiled ? at : null, misfiled ? why?.trim() || null : null, misfiled ? at : null, at, id);
}

/** Marks every unread item read; returns their refs, so the page can mark them unread again. */
export function readAll(db: DatabaseSync, refs: RefScheme, at: number): string[] {
  const rows = db
    .prepare(
      `UPDATE items SET read_at = ?, updated_at = ? WHERE ${WHERE.unread} RETURNING id, kind`,
    )
    .all(at, at) as Row[];
  return rows.map((r) => refs.refOf(r.kind as Kind, Number(r.id)));
}

/**
 * Archives what a finished session settled as `session` scope, unread or not; with no session,
 * every such item whose session has had no turn for `idleMs`, for sessions that ended unseen.
 */
export function archiveEnded(
  db: DatabaseSync,
  refs: RefScheme,
  at: number,
  session: string | null,
  idleMs: number,
): string[] {
  const where = session
    ? 'session = ?'
    : 'session IS NOT NULL AND COALESCE((SELECT MAX(t.at) FROM turns t WHERE t.session = items.session), settled_at) < ?';
  const rows = db
    .prepare(
      `UPDATE items SET archived_at = ?, updated_at = ? WHERE scope = 'session' AND outcome IS NOT NULL
       AND archived_at IS NULL AND pinned = 0 AND ${where} RETURNING id, kind`,
    )
    .all(at, at, session ?? at - idleMs) as Row[];
  return rows.map((r) => refs.refOf(r.kind as Kind, Number(r.id)));
}
