# kouhai — open work

- **(P1) [agent] Asking a command for help runs it.** `src/cli.ts` reads `--help` only as the first word, so `kouhai prune
  --help` deletes archived items, `kouhai daemon --help` starts a daemon, `kouhai open --help` opens the browser, and
  `kouhai read --help`, `ls --help`, and `show --help` answer with an error. Only `ls` refuses a flag it doesn't know:
  `kouhai prune --dry` deletes. Rules: `~/.claude/CLI.md` (asked for 2026-12-27).
  Closes when a test runs every command with `--help`, `-h`, and a made-up flag over a scratch `KOUHAI_HOME`, the first two
  print that command's usage and exit 0, the last is refused, and none of them touches the ledger.

- **(P1) Drain each project's queue regularly and automatically.** Owed items pile up past what any
  session sees: the session-start hook shows six, and on 2026-12-12 weasel had 45 owed (most of them
  weeks old, for things since finished, deleted, or moved to another repo) and 174 settled but unread.
  Work out how a project's queue gets drained on a schedule without Mike: for example, a per-repo
  sweep that checks each owed item against the repo (commits, TODO, branches) and settles what's done
  or moot, and brings the rest to him as one batch of decisions. The sweep should hold back when the
  subscription is low: the statusline writes `$CLAUDE_CONFIG_DIR/rate-limits.json` (`{"at", "rate_limits":
  {"five_hour"|"seven_day": {"used_percentage", "resets_at"}}}`), the only place a hook or job can read
  it; treat a missing or stale file as unknown. Closes when a sweep runs per project
  on its own and weasel's owed count stays under 10 for a week.

- **A shared ledger, with per-repo numbering every collaborator agrees on.** Wanted, put off as more
  than one person's use needs (2026-11-21); the adapter interface is the surface left for it. The
  design talked through then: each user keeps a local SQLite replica; a hub (`kouhai hub`, one
  container with Postgres, self-hosted first) holds accounts, repos, ref counters and shared items;
  items get a ULID as their identity and a readable per-repo ref (`kouhai-41`) from a block of numbers
  the hub leases to each machine, so capture still files offline; GitHub sign-in, with a repo's ledger
  visible to whoever can see the repo; read, pinned, archived and misfiled kept per user; questions
  private and tasks shared by default in a shared repo, set by a committed `.kouhai.json`; prompts,
  transcript paths, `cwd` and token usage never leave the machine; adapters run on the hub, so a team
  gets one Jira issue per item. Using Jira itself as the shared record was ruled out then: every
  filter would become JQL and every hook a network call.

- **Measure what `verdict`, `basis`, and `scope` cost on real sessions.** They landed 2026-11-17 with
  the `clear` tool and its per-turn rule removed. Fixed cost went from 3,258 to 3,986 characters of
  tool schemas (about +180 tokens per request); the dropped rule was about 376 characters, injected
  on 91 of 252 prompts across this repo's transcripts. Around 2026-11-24, run
  `scripts/token-cost.mjs` with `--fixed $(scripts/fixed-cost.ts --chars)` on a week of sessions on
  either side of the change (turns since 2026-11-21 are also in `kouhai cost`), and check how often agents fill each field, what answering
  /btw questions costs (the request is 287 characters per question, plus the settle; about 0.7 a day
  going by history), and whether `session` scope
  is being judged well (archived answers that are needed later).

- **Listen to debates and find the questions nobody answers.** Turn it on during a debate or a
  meeting: transcribe the audio, attribute each line to a speaker (diarization), file every
  question one speaker puts to another as an item owed by the one asked, and settle it when an
  answer comes, or leave it owed when the subject changes. The ledger's model already fits
  (an item, who owes it, an outcome); what's new is the capture side: audio, speech to text,
  speaker attribution, and judging whether a reply answers the question. Asked for 2026-11-13.

- **Make capture-source identity part of the ledger contract before adding a second client.** Capture
  and transcript reading are Claude-specific. Before Codex or ChatGPT support, give sessions, turns, and
  items source-qualified identity and idempotency keys, rather than having another parser imitate
  Claude's records; test with mixed-source fixtures whose unqualified session ids collide. The full
  adapter plan, unbuilt, is [CHATGPT-SUPPORT.md](../CHATGPT-SUPPORT.md). From the 2026-11-14 review.

- **Delete the tint lab once the tint has settled.** The tint was chosen 2026-11-17: the project's
  `.hued` background at 10% in light and 17% in dark, defined once in `repoSheet`
  (`outlets/web/src/repoColors.ts`) and used by the reader and the list rows. `outlets/web/lab/`
  (served at `:8771/lab.html`) is kept while it is still being tuned; removing it means `lab/`,
  `lab.html`, the `lab` build input in `vite.config.ts`, and the `@weasel-js/labkit` dependency.
