// skulkr's config for kouhai: README.md in the skulkr checkout says what each setting does.
const NVM =
  'export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"; . "$NVM_DIR/nvm.sh" >/dev/null; nvm use >/dev/null';

export default {
  name: 'kouhai',

  partition: {
    roots: ['src', 'outlets/web', 'outlets/menubar', 'mods', 'plugin', 'scripts', 'site'],
    extensions: ['ts', 'tsx', 'mjs', 'swift', 'css', 'html', 'sh'],
    exclude: [
      /\.test\.[^/]+$/,
      /\.d\.ts$/,
      /\.gen\.ts$/,
      // perch writes these from outlets/menubar/menubar.yaml.
      /^outlets\/menubar\/menubar\/Generated\//,
      // The tint lab, to be deleted (docs/TODO.md).
      /^outlets\/web\/lab(\/|\.html$)/,
    ],
    maxFiles: 15,
    maxLines: 1000,
    tolerance: 1.25,
    minFiles: 3,
    chunkBy: 'imports',
    // `src/engine` → `engine`; `src` itself → `cli`; `outlets/web/src` → `web.page`; `mods` → `aside`.
    areaId: (dir) =>
      dir
        .replace(/^src$/, 'cli')
        .replace(/^src\//, '')
        .replace(/^outlets\/web\/src$/, 'web.page')
        .replace(/^outlets\/web\/src\//, 'web.')
        .replace(/^outlets\//, '')
        .replace(/^mods$/, 'aside')
        .replace(/\//g, '.'),
  },

  // A landing moves local `main` only; pushing it publishes the site, and Mike pushes.
  git: { push: false },

  // How a batch of fixes is tested before main moves: the whole suite, on the fleet (.onto/tests).
  gate: { name: 'test', command: ['onto', 'test'] },

  checks: {
    test: 'npx vitest run <file>',
    typecheck: 'npm run typecheck',
    lint: 'npm run lint',
    tally: {
      test: String.raw`\bvitest run\b.*?\s([\w./@-]+\.test\.tsx?)\b`,
      testPath: String.raw`\.test\.tsx?$`,
      lint: String.raw`\bnpm run lint\b`,
      final: String.raw`\bnpm run typecheck\b`,
    },
    // skulkr runs this itself on each fix. The gate runs vitest alone, so types and lint are checked only here.
    verify: {
      command:
        'npm run typecheck && npm run lint && npx vitest related --run --maxWorkers=4 {files}',
    },
  },

  rules: {
    reviewer: [
      "Read the repo's CLAUDE.md first, then README.md: they say what kouhai promises, and code that disagrees with them",
      'is a defect. Layers import one way (CLAUDE.md, "Layers"), and an import against it is a defect. Hooks, the MCP',
      'server, the CLI, and the daemon are separate processes writing one SQLite file, so follow each write through two of',
      'them at once and through a kill between any two statements. A hook that throws, hangs, or prints the wrong thing',
      'disturbs a live Claude Code session. Notes, prompts, and paths come from agents and are untrusted where the page',
      'renders them and where the daemon opens a file. docs/TODO.md lists work already known; do not report it.',
    ].join(' '),
    fixer: [
      'Run nothing against the real ledger: set `KOUHAI_HOME` to a scratch directory. Do not restart the daemon, build the',
      'page, or update the installed plugin. A change to the schema must open a ledger written before it. A change under',
      '`plugin/` or `mods/aside/` bumps its version in both manifests CLAUDE.md names.',
    ].join(' '),
  },

  record: {
    dir: '.skulkr',
    trailer: 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>',
  },

  setup: {
    prelude: NVM,
    install: { lockfile: 'package-lock.json', command: 'npm ci --no-audit --no-fund' },
    // A guided fix's worktree gets neither of the two above.
    worktree: `${NVM}; nice -n 20 npm ci --no-audit --no-fund`,
  },

  // Model jobs run on this machine; only checks go to the fleet.
  runner: 'local',

  claude: {
    configDir: '~/.claude-msb',
  },

  // List-price dollars: each job's ceiling, and one run's cap.
  areasPerRound: 4,
  budget: { review: 8, match: 1, fix: 15, capUsd: 40 },
};
