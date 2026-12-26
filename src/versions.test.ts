import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { handle } from './capture/mcp.ts';
import { Store } from './engine/store.ts';

const root = join(import.meta.dirname, '..');
const json = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf8'));

describe('versions', () => {
  it("reports the package's version from the MCP server", () => {
    const ctx = { session: null, harness: null, cwd: null, root: null, repo: null };
    const reply = handle(
      new Store(':memory:'),
      { ...ctx, transcript: null },
      { jsonrpc: '2.0', id: 1, method: 'initialize' },
    );
    expect(reply).toMatchObject({
      result: { serverInfo: { version: json('package.json').version } },
    });
  });

  const plugins: { name: string; version: string; source: string }[] = json(
    '.claude-plugin/marketplace.json',
  ).plugins;
  it.each(plugins)('lists $name in the marketplace at its own version', (p) => {
    const own = json(join(p.source, '.claude-plugin/plugin.json'));
    expect({ name: p.name, version: p.version }).toEqual({ name: own.name, version: own.version });
  });
});
