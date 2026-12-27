import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COMMANDS, helpFor } from './commands.ts';

const CLI = fileURLToPath(new URL('./cli.ts', import.meta.url));
let home: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'kouhai-help-'));
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

const kouhai = (...args: string[]) =>
  spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', CLI, ...args], {
    // No PATH, so that nothing can open a browser.
    env: { KOUHAI_HOME: home, HOME: home, PATH: '' },
    input: '',
    encoding: 'utf8',
    timeout: 20_000,
  });

describe.each(Object.keys(COMMANDS))('kouhai %s', (name) => {
  it('answers --help and -h with its usage, and does nothing', () => {
    for (const flag of ['--help', '-h']) {
      const { status, stdout, stderr } = kouhai(name, flag);
      expect({ status, stderr }).toEqual({ status: 0, stderr: '' });
      expect(stdout).toContain(`usage: kouhai ${name}`);
    }
    expect(readdirSync(home)).toEqual([]);
  }, 60_000);

  it('refuses a flag it does not take, and does nothing', () => {
    const { status, stderr } = kouhai(name, '--nosuch');
    expect(status).toBe(1);
    expect(stderr).toContain(`kouhai: ${name} takes no --nosuch`);
    expect(readdirSync(home)).toEqual([]);
  }, 30_000);
});

it('refuses a command it does not have, naming it', () => {
  const { status, stderr } = kouhai('nosuch');
  expect(status).toBe(1);
  expect(stderr).toContain('kouhai: no command nosuch');
});

describe('helpFor', () => {
  it('lets a command take its own flags and their values', () => {
    expect(helpFor('ls', ['owed', '--tag', '--odd', '--all'])).toBeNull();
    expect(helpFor('misfile', ['q-1', '--undo'])).toBeNull();
  });

  it('takes a dash in prose for prose', () => {
    expect(helpFor('misfile', ['q-1', '- not mine', '-', 'asked twice'])).toBeNull();
  });
});
