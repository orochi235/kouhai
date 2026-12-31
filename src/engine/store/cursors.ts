// What capture has already dealt with: how far into a source it read, and which keys it has seen.
import type { DatabaseSync } from 'node:sqlite';
import type { Row } from '../rows.ts';

/**
 * Runs `step` with the cursor stored under `key` (null the first time) inside a write lock, and
 * stores what it returns, so two processes reading the same source never both take a stretch.
 */
export function advance<T>(
  db: DatabaseSync,
  key: string,
  step: (at: number | null) => { at: number; out: T },
): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = db.prepare('SELECT n FROM cursors WHERE key = ?').get(key) as Row | undefined;
    const { at, out } = step(r ? Number(r.n) : null);
    db.prepare(
      'INSERT INTO cursors (key, n) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET n = excluded.n',
    ).run(key, at);
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/** Whether a key was already chased, without marking it. */
export function chased(db: DatabaseSync, key: string): boolean {
  return Boolean(db.prepare('SELECT 1 FROM chased WHERE key = ?').get(key));
}

/** Marks a key (a mid-turn message's id) as chased; false when it already was. */
export function chaseOnce(db: DatabaseSync, at: number, key: string): boolean {
  const { changes } = db
    .prepare('INSERT OR IGNORE INTO chased (key, at) VALUES (?, ?)')
    .run(key, at);
  return Number(changes) > 0;
}
