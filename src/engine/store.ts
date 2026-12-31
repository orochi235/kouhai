import { chmodSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Costs } from './costs.ts';
import { dropEnclosures, keep, keepNote } from './enclosures.ts';
import { citesIn, headOf } from './git.ts';
import { Outbox } from './outbox.ts';
import { ARCHIVE_TTL_MS, dbPath, SESSION_IDLE_MS, TURN_TTL_MS } from './paths.ts';
import { RefScheme } from './refs.ts';
import type { Row } from './rows.ts';
import { migrate, REVISION } from './schema.ts';
import { slugOf } from './slug.ts';
import { advance, chased, chaseOnce } from './store/cursors.ts';
import { archiveEnded, flag, misfile, pin, readAll } from './store/flags.ts';
import {
  counts,
  idFor,
  itemAt,
  listItems,
  misfiles,
  type Query,
  settledSince,
} from './store/reading.ts';
import { readSettings, writeSetting } from './store/settings.ts';
import { addTurn, heard, lastTurnAt, turnAt } from './store/turns.ts';
import { Tags } from './tags.ts';
import {
  type Attachment,
  type Context,
  type External,
  type Filter,
  type Item,
  type Kind,
  OUTCOMES,
  type Outcome,
  type Settings,
  type Settlement,
  type Turn,
  type Via,
} from './types.ts';

export class Store {
  db: DatabaseSync;
  now: () => number;
  tags: Tags;
  outbox: Outbox;
  costs: Costs;
  /** How refs are written and read, from the `refs` setting. */
  refs: RefScheme;

  constructor(path = dbPath(), now: () => number = Date.now) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    if (path !== ':memory:') chmodSync(path, 0o600);
    this.now = now;
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;');
    migrate(this.db);
    this.tags = new Tags(this.db, now);
    this.outbox = new Outbox(this.db, now);
    this.costs = new Costs(this.db, now);
    this.db.exec(REVISION);
    this.refs = new RefScheme(this.settings().refs);
  }

  /** Runs `fn` in one transaction, so an item and its outbox event are written together or not at all. */
  private atomically<T>(fn: () => T): T {
    // Inside a caller's transaction (`advance` files /btw items in one), its commit covers this.
    if (this.db.isTransaction) return fn();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const out = fn();
      this.db.exec('COMMIT');
      return out;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  /** `slug` as given, or with `-2`, `-3`… when another item already holds it. */
  private freeSlug(raw: string | null | undefined): string | null {
    const base = raw ? slugOf(raw) : null;
    if (!base || this.refs.idOf(base) != null) return null;
    const taken = this.db.prepare('SELECT 1 FROM items WHERE slug = ?');
    for (let n = 1; ; n++) {
      const slug = n === 1 ? base : `${base}-${n}`;
      if (!taken.get(slug)) return slug;
    }
  }

  close() {
    this.db.close();
  }

  addTurn(ctx: Context, prompt: string): Turn {
    return addTurn(this.db, this.now(), ctx, prompt);
  }

  turn(id: string): Turn | null {
    return turnAt(this.db, id);
  }

  /**
   * Files items under a turn's context, or under `fallback` when the turn is unknown. A `parent`
   * must name a settled item; it is stored as that item's ref.
   */
  take(
    items: {
      kind: Kind;
      text: string;
      parent?: string | null;
      slug?: string | null;
      via?: Via | null;
    }[],
    turnId: string | null,
    fallback: Context,
  ): Item[] {
    const turn = turnId ? this.turn(turnId) : null;
    const ctx: Context = turn ?? fallback;
    const at = this.now();
    const insert = this.db.prepare(
      `INSERT INTO items (turn, session, harness, cwd, root, repo, transcript, prompt, kind, text, raised_at, updated_at, parent, slug, via)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const out: Item[] = [];
    this.atomically(() => {
      for (const { kind, text, parent, slug, via } of items) {
        const t = text.trim();
        if (!t) continue;
        const p = parent ? this.get(parent) : null;
        if (parent && !p?.outcome) throw new Error(`parent ${parent} is not a settled item`);
        const { lastInsertRowid } = insert.run(
          turn?.id ?? null,
          ctx.session,
          ctx.harness,
          ctx.cwd,
          ctx.root,
          ctx.repo,
          ctx.transcript,
          turn?.prompt ?? null,
          kind,
          t,
          at,
          at,
          p?.ref ?? null,
          this.freeSlug(slug),
          via ?? null,
        );
        this.outbox.add(Number(lastInsertRowid), 'filed');
        out.push(this.get(Number(lastInsertRowid)) as Item);
      }
    });
    return out;
  }

  /**
   * Settles an item. Settling again replaces the outcome and note, adds attachments, and marks it
   * unread. Throws when the outcome doesn't fit the kind.
   */
  settle(
    ref: string | number,
    outcome: Outcome,
    note: string,
    attachments: Attachment[] = [],
    extra: Settlement = {},
    usage: Record<string, unknown> | null = null,
  ): Item | null {
    const item = this.get(ref);
    if (!item) return null;
    const allowed = OUTCOMES[item.kind];
    if (!allowed.includes(outcome)) {
      throw new Error(`a ${item.kind} settles as ${allowed.join(', ')}, not ${outcome}`);
    }
    const merged = [...item.attachments];
    for (const a of keep(item.id, attachments)) {
      if (!merged.some((m) => m.kind === a.kind && m.ref === a.ref)) merged.push(a);
    }
    const at = this.now();
    const kept = keepNote(item.id, note);
    const archive = outcome === 'done' && !item.pinned && this.settings().archiveDone;
    this.atomically(() => {
      this.db
        .prepare(
          `UPDATE items SET outcome = ?, note = ?, attachments = ?, verdict = ?, basis = ?, scope = ?, head = ?, cites = ?,
         usage = ?, settled_at = ?, read_at = NULL, archived_at = ?, updated_at = ? WHERE id = ?`,
        )
        .run(
          outcome,
          kept,
          JSON.stringify(merged),
          extra.verdict?.trim() || null,
          extra.basis ?? null,
          extra.scope ?? null,
          item.root ? headOf(item.root) : null,
          JSON.stringify(item.root ? citesIn(kept, item.root) : []),
          usage ? JSON.stringify(usage) : null,
          at,
          archive ? at : null,
          at,
          item.id,
        );
      this.outbox.add(item.id, 'settled');
    });
    return this.get(item.id);
  }

  /** The ledger's settings: each stored value, else its default. */
  settings(): Settings {
    return readSettings(this.db);
  }

  /** Stores one setting. Throws on a name it doesn't keep or a value of the wrong type. */
  setSetting(key: string, value: unknown): Settings {
    writeSetting(this.db, key, value);
    const settings = this.settings();
    this.refs = new RefScheme(settings.refs);
    return settings;
  }

  /** Records where an adapter keeps the item, replacing what that adapter recorded before. */
  setExternal(id: number, at: External) {
    const item = this.get(id);
    if (!item) return;
    const external = [...item.external.filter((e) => e.adapter !== at.adapter), at];
    this.db
      .prepare('UPDATE items SET external = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(external), this.now(), id);
  }

  get(ref: string | number): Item | null {
    return itemAt(this.db, this.refs, ref);
  }

  /** Items under a filter, in the `order` setting's order unless given one. */
  list(filter: Filter = 'inbox', opts: Query = {}): Item[] {
    return listItems(this.db, this.refs, filter, {
      ...opts,
      order: opts.order ?? this.settings().order,
    });
  }

  /** Runs `change` on the item a ref names, and returns the item after it, or null for no item. */
  private change(ref: string | number, change: (id: number, at: number) => void): Item | null {
    const id = idFor(this.db, this.refs, ref);
    if (id == null) return null;
    change(id, this.now());
    return this.get(id);
  }

  setRead(ref: string | number, read = true) {
    return this.change(ref, (id, at) => flag(this.db, id, at, 'read_at', read));
  }

  setArchived(ref: string | number, archived = true) {
    return this.change(ref, (id, at) => flag(this.db, id, at, 'archived_at', archived));
  }

  setPinned(ref: string | number, pinned = true) {
    return this.change(ref, (id, at) => pin(this.db, id, at, pinned));
  }

  /** Marks an item as filed by mistake, with the reason, and archives it; `false` undoes both. */
  setMisfiled(ref: string | number, misfiled = true, why: string | null = null) {
    return this.change(ref, (id, at) => misfile(this.db, id, at, misfiled, why));
  }

  /** The latest misfiles, newest first, for the filing instructions. */
  misfiles(limit = 10): Item[] {
    return misfiles(this.db, this.refs, limit);
  }

  /** Marks every unread item read; returns their refs, so the page can mark them unread again. */
  readAll(): string[] {
    return readAll(this.db, this.refs, this.now());
  }

  /** When this session's latest turn began, or null for a session with no turns yet. */
  lastTurnAt(session: string): number | null {
    return lastTurnAt(this.db, session);
  }

  /** Items in a session settled since `since`, read or not, archived or not. */
  settledSince(session: string, since: number): Item[] {
    return settledSince(this.db, this.refs, session, since);
  }

  /** Archives the `session`-scope items of a finished session, or of every one idle for `idleMs`. */
  archiveEnded(session: string | null, idleMs = SESSION_IDLE_MS): string[] {
    return archiveEnded(this.db, this.refs, this.now(), session, idleMs);
  }

  /** Whether this session opened a turn for a prompt, so its message reached the filing rule. */
  heard(session: string, prompt: string): boolean {
    return heard(this.db, session, prompt);
  }

  /** Runs `step` from the cursor stored under `key`; see `advance` in `store/cursors.ts`. */
  advance<T>(key: string, step: (at: number | null) => { at: number; out: T }): T {
    return advance(this.db, key, step);
  }

  /** Whether a key was already chased, without marking it. */
  chased(key: string): boolean {
    return chased(this.db, key);
  }

  /** Marks a key (a mid-turn message's id) as chased; false when it already was. */
  chaseOnce(key: string): boolean {
    return chaseOnce(this.db, this.now(), key);
  }

  counts() {
    return counts(this.db);
  }

  /** Changes whenever anything a viewer could see changes, so a page can poll it cheaply. */
  version(): string {
    return String((this.db.prepare('SELECT n FROM revision WHERE id = 1').get() as Row).n);
  }

  prune(): { items: number; turns: number } {
    const now = this.now();
    const gone = this.db
      .prepare(
        'DELETE FROM items WHERE archived_at IS NOT NULL AND archived_at < ? AND pinned = 0 RETURNING id',
      )
      .all(now - ARCHIVE_TTL_MS) as Row[];
    for (const r of gone) dropEnclosures(Number(r.id));
    const t = this.db
      .prepare(
        'DELETE FROM turns WHERE at < ? AND id NOT IN (SELECT turn FROM items WHERE turn IS NOT NULL)',
      )
      .run(now - TURN_TTL_MS);
    this.db.prepare('DELETE FROM chased WHERE at < ?').run(now - TURN_TTL_MS);
    this.tags.prune();
    this.outbox.prune();
    this.costs.prune();
    return { items: gone.length, turns: Number(t.changes) };
  }
}
