import { mkdtempSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Store } from '../engine/store.ts';
import { createServer, notePath } from './server.ts';

const ctx = { session: 's', harness: 'claude', cwd: '/c', root: '/c', repo: 'c', transcript: null };
let close = () => {};
afterEach(() => close());

async function up() {
  const s = new Store(':memory:');
  const server = createServer(s);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  close = () => server.close();
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (path: string, body: object) =>
    fetch(base + path, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json());
  return { s, base, post };
}

describe('daemon', () => {
  it('lists, marks read, and refuses to reveal a path nobody attached', async () => {
    const { s, base, post } = await up();
    s.take([{ kind: 'question', text: 'why?' }], null, ctx);
    s.settle('q-1', 'answered', 'because', [{ kind: 'file', ref: '/tmp/x' }]);
    const list = await fetch(`${base}/api/items?filter=unread`).then((r) => r.json());
    expect(list.counts.unread).toBe(1);
    expect(list.repos[0]).toMatchObject({ repo: 'c', unread: 1, owed: 0 });
    await post('/api/read', { id: 'q-1' });
    expect(s.counts().unread).toBe(0);
    const r = await fetch(`${base}/api/reveal`, {
      method: 'POST',
      body: JSON.stringify({ id: 'q-1', ref: '/etc/passwd' }),
    });
    expect(r.status).toBe(404);
  });

  it('tags an item, filters by the tag, and refuses a bad tag action', async () => {
    const { s, base, post } = await up();
    s.take([{ kind: 'task', text: 'do it' }], null, ctx);
    expect((await post('/api/tag', { id: 't-1', tag: 'later' })).tags).toEqual(['later']);
    const list = await fetch(`${base}/api/items?tag=later`).then((r) => r.json());
    expect(list.items.map((i: { ref: string }) => i.ref)).toEqual(['t-1']);
    expect(list.tags[0]).toMatchObject({ name: 'later', count: 1 });
    await post('/api/tags', { action: 'rename', name: 'later', to: 'someday' });
    expect(s.get('t-1')?.tags).toEqual(['someday']);
    const bad = await fetch(`${base}/api/tags`, {
      method: 'POST',
      body: JSON.stringify({ action: 'color', name: 'someday', color: 'red' }),
    });
    expect(bad.status).toBe(400);
  });

  it('serves an image the item attached or its note links, and nothing else', async () => {
    const { s, base } = await up();
    const dir = mkdtempSync(join(tmpdir(), 'kouhai-'));
    const [shot, linked, other] = ['a.png', 'b.svg', 'c.png'].map((f) => join(dir, f));
    for (const f of [shot, linked, other]) writeFileSync(f as string, '<svg/>');
    s.take([{ kind: 'question', text: 'why?' }], null, ctx);
    s.settle('q-1', 'answered', `see ![b](${linked})`, [{ kind: 'file', ref: shot as string }]);
    const get = (p: string) => fetch(`${base}/api/image?id=q-1&path=${encodeURIComponent(p)}`);
    const a = await get(shot as string);
    expect(a.status).toBe(200);
    expect(a.headers.get('content-type')).toBe('image/png');
    expect(a.headers.get('content-security-policy')).toContain('sandbox');
    expect((await get(linked as string)).headers.get('content-type')).toBe('image/svg+xml');
    expect((await get(other as string)).status).toBe(404);
    expect((await get('/etc/passwd')).status).toBe(404);
    expect((await get(join(dir, '100%.png'))).status).toBe(404);
  });

  it('serves no linked file as an image unless it is one', async () => {
    const { s, base } = await up();
    const dir = mkdtempSync(join(tmpdir(), 'kouhai-'));
    const text = join(dir, 'a.txt');
    writeFileSync(text, 'words');
    s.take([{ kind: 'question', text: 'why?' }], null, ctx);
    s.settle('q-1', 'answered', `see [a](${text})`);
    for (const p of [text, `${text}#.png`]) {
      const res = await fetch(`${base}/api/image?id=q-1&path=${encodeURIComponent(p)}`);
      expect(res.status).toBe(404);
    }
  });

  it('lists in the order asked for, and rejects an unknown order', async () => {
    const { base } = await up();
    expect((await fetch(`${base}/api/items?order=settled`)).status).toBe(200);
    expect((await fetch(`${base}/api/items?order=nope`)).status).toBe(400);
  });

  it('rejects an unknown filter', async () => {
    const { base } = await up();
    expect((await fetch(`${base}/api/items?filter=nope`)).status).toBe(400);
  });
});

describe('notePath', () => {
  const here = new URL(import.meta.url).pathname;
  it('opens only an existing absolute path the note links', () => {
    const note = `see [daemon.test.ts:3](${here}:3)`;
    expect(notePath(note, `${here}:3`)).toBe(here);
    expect(notePath(note, `file://${here}`)).toBe(here);
    expect(notePath(note, '/etc/passwd')).toBeNull();
    expect(notePath(`[x](/nope/missing.ts)`, '/nope/missing.ts')).toBeNull();
    expect(notePath(note, 'relative/path.ts')).toBeNull();
  });

  const dir = mkdtempSync(join(tmpdir(), 'kouhai-'));
  const make = (name: string) => {
    const path = join(dir, name);
    writeFileSync(path, '');
    return path;
  };

  it('opens a link however it is written: encoded, in angle brackets, or with parentheses', () => {
    const spaced = make('my notes.md');
    const encoded = spaced.replaceAll(' ', '%20');
    expect(notePath(`[n](${encoded})`, encoded)).toBe(spaced);
    expect(notePath(`[n](${encoded}:4)`, `file://${encoded}:4`)).toBe(spaced);
    expect(notePath(`[n](<${spaced}>)`, encoded)).toBe(spaced);
    const parens = make('page (1).md').replaceAll(' ', '%20');
    expect(notePath(`[n](${parens})`, parens)).toBe(join(dir, 'page (1).md'));
    const percent = make('100%.md');
    expect(notePath(`[n](${percent})`, percent)).toBe(percent);
  });

  it('refuses a path the note only mentions', () => {
    const path = make('plain.md');
    expect(notePath(`I read ${path} first.`, path)).toBeNull();
    expect(notePath(`Write it as \`[x](${path})\`.`, path)).toBeNull();
    // Part of a linked path is not itself linked.
    expect(notePath(`[x](${path})`, dir)).toBeNull();
    expect(notePath(`[x](${path}.bak)`, path)).toBeNull();
  });

  it('refuses to climb out of a linked path, encoded or not, even when the note links it so', () => {
    const path = make('base.md');
    for (const up of ['..', '%2e%2e', '%2E.']) {
      const climb = `${dir}/${up}`;
      expect(notePath(`[x](${path})`, `${path}/${up}/${up}`)).toBeNull();
      expect(notePath(`[x](${climb}/${dir.split('/').pop()}/base.md)`, path)).toBeNull();
      expect(notePath(`[x](${climb})`, climb)).toBeNull();
      expect(notePath(`[x](${dir}%2F${up}%2F)`, `${dir}%2F${up}%2F`)).toBeNull();
    }
    const twice = `${dir}/%252e%252e/`;
    expect(notePath(`[x](${dir}/../)`, twice)).toBeNull();
  });
});

describe('outlets', () => {
  it('mounts an outlet route under its name, reading the ledger', async () => {
    const s = new Store(':memory:');
    s.take([{ kind: 'task', text: 'bump' }], null, ctx);
    const server = createServer(s, [
      { name: 'probe', routes: (l) => ({ 'GET /owed': () => ({ n: l.counts().owed }) }) },
    ]);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    close = () => server.close();
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    expect(await fetch(`${base}/outlets/probe/owed`).then((r) => r.json())).toEqual({ n: 1 });
    expect((await fetch(`${base}/api/menu`)).status).toBe(404);
  });

  it('pushes a change event when the ledger changes', async () => {
    const s = new Store(':memory:');
    const server = createServer(s);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const ac = new AbortController();
    close = () => {
      ac.abort();
      server.close();
    };
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const res = await fetch(`${base}/api/events`, { signal: ac.signal });
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const next = async () => new TextDecoder().decode((await reader.read()).value);
    expect(await next()).toContain('event: change');
    s.take([{ kind: 'question', text: 'why?' }], null, ctx);
    expect(await next()).toContain(s.version());
  });

  it('still tells a connected client of a change when another client connects first', async () => {
    const s = new Store(':memory:');
    const server = createServer(s);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const ac = new AbortController();
    close = () => {
      ac.abort();
      server.close();
    };
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const open = async () => {
      const res = await fetch(`${base}/api/events`, { signal: ac.signal });
      const reader = (res.body as ReadableStream<Uint8Array>).getReader();
      return async () => new TextDecoder().decode((await reader.read()).value);
    };
    const first = await open();
    await first();
    s.take([{ kind: 'question', text: 'why?' }], null, ctx);
    await (await open())();
    expect(await first()).toContain(s.version());
  });
});
