# Repository Guidelines

This repository holds **Museum**: a cross-platform (macOS + Windows) desktop todo application
where completing tasks yields collectible museum specimens. Tauri 2 shell, React 19 + TypeScript
frontend, SQLite storage, offline-first. `docs/design.md` is the source of truth for product and
architecture; read it before non-trivial changes, and update it (or add an ADR) when a decision
in it changes.

## Project Structure & Source Organization

```text
src/
  game/         # pure domain logic: drop engine, pity, series progress, ambience. No DOM, no Tauri API
  domain/       # types and invariants: Task, Collection, Entry, Acquisition, Ambience
  storage/      # StorageAdapter interface + SQLite implementation + migrations
  platform/     # Capability interfaces (fs, notifications, tray, updater) + Tauri implementations
  ui/           # scenes (workbench, hall, index, specimen card), components, motion/
content/        # data-driven packs: halls, collections, entries/*.md, images/*.webp, ambient tables
scripts/        # Node CLIs, including content pipeline; never shipped in the app
src-tauri/      # Rust: thin capability adapters only
tests/          # mirrors src/ paths
public/         # static assets
dist/           # build output — generated, never hand-edited
```

Dependencies point one way: `ui → game → domain`. `src/game/` must stay importable and testable
without Tauri or a DOM.

## Build, Test, and Development Commands

| Command             | Purpose                                              |
| ------------------- | ---------------------------------------------------- |
| `npm install`       | Install dependencies from `package-lock.json`        |
| `npm run dev`       | Front-end dev server (Vite)                          |
| `npm run tauri dev` | Run the desktop app with live reload                 |
| `npm test`          | Vitest, full suite once                              |
| `npm run test:e2e`  | Playwright against `webkit` **and** `chromium`       |
| `npm run lint`      | ESLint + Prettier check; add `-- --fix` to autofix   |
| `npm run build`     | Type-check and emit the production bundle to `dist/` |
| `cargo fmt --check` | Rust formatting, run from `src-tauri/`               |

Run `npm test` and `npm run lint` before committing. Hosted CI runs on Windows, including both
Playwright engines and screenshots. Verify macOS-specific behavior on a local Mac.

## Coding Style & Naming Conventions

- **All documentation and code comments are written in English** — this file, `docs/`, ADRs, JSDoc,
  and inline comments. The only exceptions are proper nouns (font names, the curator's Chinese
  name) and localized user-facing copy under `src/ui/i18n/`.
- User-facing strings never appear inline in components; they live in `src/ui/i18n/zh-CN.ts`
  behind a typed key, so an English locale can be added later without a sweep.
- Two-space indentation, semicolons, single quotes, trailing commas. Prettier is authoritative.
- ES modules only. `camelCase` for functions and variables, `PascalCase` for types and component
  files, `kebab-case` for filenames and asset slugs. Rust follows `rustfmt` defaults.
- Name behavior, not shape: `loadTodos()` rather than `getData()`.
- Extract helpers instead of nesting conditionals.
- CSS uses semantic tokens from `docs/design.md` (`--surface`, `--accent`, …). Never branch on
  season, festival, or theme inside a component — consume derived values from `src/game/ambient`.

## Testing Guidelines

Vitest, with jsdom for anything touching the DOM; Playwright for desktop-shell e2e. Name files
`<unit>.test.js` and mirror the source path: `src/game/drop-engine.ts` becomes
`tests/game/drop-engine.test.ts`. Every feature ships with tests, and every bug fix adds a
regression test that fails before the change. Keep coverage of `src/` above 80%.

Randomized logic (drops, ambience) takes an injected clock and seed so tests are deterministic.
Never read `Date.now()` or `new Date()` inside `src/game/`.

## Commit & Pull Request Guidelines

Conventional Commits: `feat: add due-date filter`, `fix: guard storage against corrupt JSON`,
`docs: outline testing rules`. Imperative mood, subjects under 72 characters, one change per
commit.

Pull requests explain what changed and why, link the related issue, show a screenshot for UI
changes, and confirm `npm test` and `npm run lint` pass. Squash-merge to keep `main` linear.

Release Please maintains a single release PR for the desktop app. Merge it at milestone
completion after checking the changelog, aligned npm/Tauri/Cargo versions and CI. See
[Milestone releases](README.md#milestone-releases). Keep the release PR title and labels intact.
Verify the Windows x64 ZIP on the GitHub Release after the packaging job completes.

## Windows and the Desk Companion

The app may open more than one webview window (the desk companion, dialogs). These rules keep that
from turning into two sources of truth, or into an app that quits by accident:

- **Secondary windows never own state, and never open the database.** The main window holds the only
  SQLite pool and pushes the serialized projection to them; all mutation goes through the domain layer
  in the main window. `tauri-plugin-sql` sets no pragmas (no WAL, `busy_timeout` 0), so a second
  connection races the writer and fails as `database is locked` rather than waiting.
- **No timer-driven progress anywhere.** Growth advances on recorded events only. If a component is
  tempted to `setInterval`, it is displaying, not accumulating.
- Windows are created on demand and **closed, not hidden**, when disabled. Nothing animates while
  `document.visibilityState === 'hidden'`; `prefers-reduced-motion` removes motion rather than
  slowing it. Create a window **visible and move it afterwards** (upstream #14643: a window created
  with `visible: false` never receives drag events).
- **Window event handlers branch on `window.label()`.** `main` → `prevent_close()` + `hide()`; every
  other window closes for real. Destroying the _last_ window exits the app in `tauri-runtime-wry`,
  and a blanket prevent-close handler would leak a webview the user believes they closed. The tray's
  Quit item sets a `quit_requested` flag that `RunEvent::ExitRequested` consults.
- **Capabilities stay explicit and minimal.** `core:window:default` is 28 permissions — getters plus
  `internal-toggle-maximize` only — so `show`, `hide`, `close`, `start-dragging` and
  `set-always-on-bottom` are each added by name in `src-tauri/capabilities/default.json`. Adding
  `core:window:allow-all` to make a window behave is not an acceptable fix.

See `docs/adr/0004-companion-window-is-a-projection.md` and `docs/design.md` §12.

## Agent-Specific Instructions

- Check whether `AGENTS.md` exists before writing; update it in place instead of duplicating it,
  and revise this file whenever a documented convention changes.
- Prefer the standard library over new dependencies; justify additions in the pull request.
- Some subdirectories of `~/.npm/_cacache` are root-owned after an earlier sandboxed run. If npm
  fails with `EACCES`/`EEXIST` on the cache, install with `--cache /tmp/npm-cache-museum` rather than
  reaching for `--force` or `--legacy-peer-deps` — both hide the real problem and the second one
  silently rewrites the dependency graph.
- npm 12 blocks install scripts unless allowed. `fsevents` is currently unapproved, which is fine:
  Vite falls back to `fs.watch`. Do not blanket-approve scripts to make a warning disappear.
- When reviewing, treat Chinese text outside `src/ui/i18n/` as a defect to fix, not a note.
- Before adding dependency weight, check `docs/design.md` §3 — the WebKit/WebView2 constraint is
  the main reason certain animation and image technologies are off the table.

## Agent skills

### Issue tracker

Issues live as local markdown under `.scratch/<feature-slug>/`; Git ignores this directory. See
`docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`,
`wontfix`), recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: root `GLOSSARY.md` plus `docs/adr/`. See `docs/agents/domain.md`.
