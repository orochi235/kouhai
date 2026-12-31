// Finding items and turning their rows into `Item`s; nothing here writes.
import type { DatabaseSync } from 'node:sqlite';
import { ORDER_BY } from '../order.ts';
import type { RefScheme } from '../refs.ts';
import { type Row, toItem, WHERE } from '../rows.ts';
import { slugRef } from '../slug.ts';
import { HAS_TAG, ITEM_COLUMNS } from '../tags.ts';
import type { Filter, Item, Kind, Order } from '../types.ts';

/** The id a ref names: `q-17`, `17`, `#cost-of-slugs`, or `cost-of-slugs`. */
export function idFor(db: DatabaseSync, refs: RefScheme, ref: string | number): number | null {
  const id = refs.idOf(ref);
  if (id != null || typeof ref === 'number') return id;
  const slug = slugRef(ref);
  if (!slug) return null;
  const r = db.prepare('SELECT id FROM items WHERE slug = ?').get(slug) as Row | undefined;
  return r ? Number(r.id) : null;
}

export function itemAt(db: DatabaseSync, refs: RefScheme, ref: string | number): Item | null {
  const id = idFor(db, refs, ref);
  if (id == null) return null;
  const r = db.prepare(`SELECT ${ITEM_COLUMNS} FROM items WHERE id = ?`).get(id) as Row | undefined;
  return r ? toItem(r, refs) : null;
}

/** What narrows and orders a list of items. */
export type Query = {
  repo?: string;
  text?: string;
  session?: string;
  kind?: Kind;
  tag?: string;
  /** Defaults to the `order` setting. */
  order?: Order;
  /** Most rows to return (default 500); -1 returns every row. */
  limit?: number;
};

export function listItems(
  db: DatabaseSync,
  refs: RefScheme,
  filter: Filter,
  opts: Query & { order: Order },
): Item[] {
  const where = [WHERE[filter]];
  const args: string[] = [];
  if (opts.kind) {
    where.push('kind = ?');
    args.push(opts.kind);
  }
  if (opts.tag) {
    where.push(HAS_TAG);
    args.push(opts.tag);
  }
  if (opts.repo) {
    where.push('repo = ?');
    args.push(opts.repo);
  }
  if (opts.session) {
    where.push('session = ?');
    args.push(opts.session);
  }
  if (opts.text) {
    where.push('(text LIKE ? OR note LIKE ?)');
    args.push(`%${opts.text}%`, `%${opts.text}%`);
  }
  const rows = db
    .prepare(
      `SELECT ${ITEM_COLUMNS} FROM items WHERE ${where.join(' AND ')} ORDER BY ${ORDER_BY[opts.order]} LIMIT ${opts.limit ?? 500}`,
    )
    .all(...args) as Row[];
  return rows.map((r) => toItem(r, refs));
}

/** The latest misfiles, newest first, for the filing instructions. */
export function misfiles(db: DatabaseSync, refs: RefScheme, limit: number): Item[] {
  const rows = db
    .prepare(
      `SELECT ${ITEM_COLUMNS} FROM items WHERE misfiled_at IS NOT NULL ORDER BY misfiled_at DESC LIMIT ?`,
    )
    .all(limit) as Row[];
  return rows.map((r) => toItem(r, refs));
}

/** Items in a session settled since `since`, read or not, archived or not. */
export function settledSince(
  db: DatabaseSync,
  refs: RefScheme,
  session: string,
  since: number,
): Item[] {
  const rows = db
    .prepare(
      `SELECT ${ITEM_COLUMNS} FROM items WHERE session = ? AND outcome IS NOT NULL AND settled_at >= ? ORDER BY id`,
    )
    .all(session, since) as Row[];
  return rows.map((r) => toItem(r, refs));
}

/** How many items each view of the inbox holds. */
export function counts(db: DatabaseSync) {
  const n = (w: string) =>
    Number((db.prepare(`SELECT COUNT(*) AS n FROM items WHERE ${w}`).get() as Row).n);
  return {
    unread: n(WHERE.unread),
    owed: n(WHERE.owed),
    inbox: n(WHERE.inbox),
    questions: n(`${WHERE.inbox} AND kind = 'question'`),
    tasks: n(`${WHERE.inbox} AND kind = 'task'`),
  };
}
