// The settings table: what the user chose, and which values each setting takes.
import type { DatabaseSync } from 'node:sqlite';
import { requireRefFormat } from '../refs.ts';
import { ORDERS, type Order, SETTINGS, type Settings } from '../types.ts';

/** Settings that need more than a type check, each validating and returning the value it stores. */
const CHECKS: Partial<Record<keyof Settings, (v: unknown) => unknown>> = {
  refs: requireRefFormat,
  order: requireOrder,
};

function requireOrder(v: unknown): Order {
  if (!ORDERS.includes(v as Order)) throw new Error(`order is one of ${ORDERS.join(', ')}`);
  return v as Order;
}

/** The ledger's settings: each stored value, else its default. */
export function readSettings(db: DatabaseSync): Settings {
  const out: Record<string, unknown> = { ...SETTINGS };
  const rows = db.prepare('SELECT key, value FROM settings').all() as {
    key: string;
    value: string;
  }[];
  for (const r of rows) if (Object.hasOwn(SETTINGS, r.key)) out[r.key] = JSON.parse(r.value);
  return out as Settings;
}

/** Stores one setting. Throws on a name it doesn't keep or a value of the wrong type. */
export function writeSetting(db: DatabaseSync, key: string, value: unknown) {
  if (!Object.hasOwn(SETTINGS, key)) throw new Error(`no setting ${key}`);
  const want = typeof SETTINGS[key as keyof Settings];
  if (typeof value !== want) throw new Error(`${key} is a ${want}`);
  const stored = CHECKS[key as keyof Settings]?.(value) ?? value;
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
  ).run(key, JSON.stringify(stored));
}
