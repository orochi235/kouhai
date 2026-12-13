# kouhai — agent pointers

- What it is and how it works: `README.md`. Open work: `docs/TODO.md`.
- **Layers, and which way they may import:** `src/engine` (the ledger: store, types, context;
  imports nothing else here) ← `src/capture` (Claude Code hooks and MCP server) and `src/server`
  (the HTTP API and event stream) ← `outlets/*` (ways of showing it). An outlet reads the ledger
  only through the API or the read-only `Ledger` it is handed, and owns its own wording and look;
  nothing in `src/` decides how anything is shown. `src/cli.ts` is where outlets are plugged in.
- `src/adapters` sits beside `src/capture`: it imports only the engine, and only the daemon calls it, through the
  outbox (`src/engine/outbox.ts`). Capture never waits on an adapter. Keep the `Adapter` interface something both
  `local` and `jira` implement naturally: Jira is there to keep it from fitting SQLite alone.
- Refs are written and read only through `RefScheme` (`src/engine/refs.ts`), never with a `[qt]-\d+` pattern.
- The filing rule Claude follows is written once, `RULE` in `src/capture/hooks.ts`; the prompt hook and the
  MCP server's instructions both use it. Change the rule there.
- **Deployed from this checkout.** The plugin is only a shell: its hooks and MCP server run
  `kouhai` from `~/.local/bin`, a link to `bin/kouhai` here, so a change to `src/` reaches
  hooks and new sessions at once. The daemon needs a restart:
  `launchctl kickstart -k gui/$(id -u)/dev.kouhai`. The page needs `npm run build:fleet`: it
  builds the page on the fleet and swaps `dist/` in whole, because onto's fetch never
  deletes and an `--out` straight into `dist/` leaves every old bundle behind.
- Claude Code runs a cached copy of `plugin/` (the hooks and the manifest), keyed on its version.
  A change there lands only after bumping the version in `plugin/.claude-plugin/plugin.json` and
  `.claude-plugin/marketplace.json`, then `claude plugin update kouhai@kouhai` in each config
  directory (`~/.claude`, `~/.claude-msb`, `~/.claude-pw`). Keep the plugin in its own
  directory: pointed at the repo root, every cached version copies `node_modules`.
- `mods/aside/` is a Claude Code mod (a hooks module, not command hooks), listed in the marketplace as
  `kouhai-aside`. Like `plugin/`, it runs from a cached copy: bump its version in
  `mods/aside/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`, then
  `claude plugin update kouhai-aside@kouhai` in each config directory. Test it with `claude plugin test mods/aside`;
  `claude plugin validate mods/aside` checks it the way the engine loads it. `/btw` is not available under `claude -p`,
  so whether the mod catches it can only be seen in an interactive session.
- Capture never depends on the daemon: hooks and the MCP server write SQLite directly with
  `node:sqlite`, so they carry no runtime dependencies. Keep it that way.
- Node strips types rather than compiling them, so no parameter properties, enums, or
  namespaces outside `outlets/web/`.
- After changing `outlets/menubar/menubar.yaml`, run `npm run menubar:install` with `PERCH` set to a perch built
  from `~/src/perch` (`go build -o <path> ./cmd/perch`); the released perch lacks `gutter`.
- Point a test run at a scratch store with `KOUHAI_HOME=<dir>` (and `KOUHAI_PORT` for a second
  daemon, which `npm run dev` then proxies to); never seed the real inbox.
- **Renamed from dixeram (2026-11-21).** What still says dixeram does so on purpose: the page's localStorage keys
  (so saved preferences survive), and the transcript patterns in `src/engine/transcript.ts` (sessions started before
  the rename carry the old tool names). On the dev machine `~/src/dixeram`, `~/.dixeram` and `~/.local/bin/dixeram`
  are links to the new names.
- **控配 is ornament, not the name (2026-12-03).** Logo art and decoration only (the site's seal,
  `site/seal.svg`); the name stays kouhai, never written 後輩. The seal's outlines come from Shippori Mincho B1
  ExtraBold (OFL), so it needs no CJK webfont.
- **Stay current on weasel and blits.** Keep every `@weasel-js/*` package and `@msb235/blits` at their latest
  published versions, bumped together; read the registry for what is published, never a CI log.
