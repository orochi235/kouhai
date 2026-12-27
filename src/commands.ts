import { ARCHIVE_TTL_MS, port } from './engine/paths.ts';
import { FILTERS } from './engine/types.ts';

interface Command {
  /** What follows the command's name, as its usage shows it. */
  args?: string;
  does: string;
  /** Each flag it takes, and whether a value follows it. */
  flags?: Record<string, 'value' | 'bare'>;
  /** Run by kouhai's own parts rather than by a person. */
  internal?: true;
}

/** Every command: usage, `--help`, and the check for unknown flags all read this. */
export const COMMANDS: Record<string, Command> = {
  ls: {
    args: `[${FILTERS.join('|')}] [questions|tasks] [--tag <tag>] [--repo <name>] [--all]`,
    does: 'list items (default: unread; at most 500 unless --all)',
    flags: { '--tag': 'value', '--repo': 'value', '--all': 'bare' },
  },
  show: { args: '<id>', does: 'print one item and how it was settled' },
  read: { args: '<id>...', does: 'mark settled items read' },
  misfile: {
    args: '<id> [why]',
    does: 'mark an item as filed by mistake (--undo to reverse)',
    flags: { '--undo': 'bare' },
  },
  tag: {
    args: '<id> <tag>',
    does: 'put one of your tags on an item (--undo to take it off)',
    flags: { '--undo': 'bare' },
  },
  tags: { does: 'list your tags and how many items carry each' },
  open: { args: '[q-id]', does: 'open the inbox page' },
  cost: {
    args: '[days] [--repo <name>]',
    does: "each day's token use and kouhai's share (default: 14 days)",
    flags: { '--repo': 'value' },
  },
  prune: { does: `delete items archived over ${ARCHIVE_TTL_MS / 86_400_000} days ago` },
  daemon: { does: `serve the inbox page on :${port()}`, internal: true },
  mcp: { does: 'the MCP server Claude Code starts (a relay)', internal: true },
  'mcp-call': { does: 'answer one MCP request from stdin, for the relay', internal: true },
  aside: { does: 'file a side question the mod answered (JSON on stdin)', internal: true },
  hook: {
    args: 'prompt|stop|subagent-stop|session-start|session-end',
    does: 'the hooks Claude Code runs',
    internal: true,
  },
};

const row = (name: string) => {
  const { args, does } = COMMANDS[name];
  const head = `  kouhai ${name}${args ? ` ${args}` : ''}`;
  return head.length < 36 ? `${head.padEnd(36)}${does}` : `${head}\n${' '.repeat(36)}${does}`;
};

const rows = (internal: boolean) =>
  Object.keys(COMMANDS)
    .filter((name) => !!COMMANDS[name].internal === internal)
    .map(row)
    .join('\n');

export const USAGE = `kouhai: a ledger of what Claude sessions owe you

${rows(false)}

${rows(true)}`;

const usageOf = (name: string) =>
  `usage: kouhai ${name}${COMMANDS[name].args ? ` ${COMMANDS[name].args}` : ''}\n\n${COMMANDS[name].does}`;

/** What to print in place of running the command, or null to run it. Throws on a flag it does not take. */
export function helpFor(name: string, rest: string[]): string | null {
  const { flags = {} } = COMMANDS[name];
  let unknown: string | undefined;
  for (let i = 0; i < rest.length; i++) {
    const word = rest[i];
    if (word === '--help' || word === '-h') return usageOf(name);
    if (flags[word] === 'value') i++;
    // A dash with a space after it is prose, such as a reason given to `misfile`.
    else if (!flags[word] && /^--?[a-z][\w-]*(=|$)/i.test(word)) unknown ??= word;
  }
  if (unknown) {
    const takes = Object.keys(flags);
    throw new Error(
      `${name} takes no ${unknown}${takes.length ? `; it takes ${takes.join(', ')}` : ''}`,
    );
  }
  return null;
}
