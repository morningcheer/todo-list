# Museum

A cross-platform desktop todo app for macOS and Windows, where finishing a task earns you a museum
specimen. Offline-first, single-user.

```
complete a task → the owl curator hands over a specimen → the series index fills in
→ complete a series → an exhibition opens → the museum grows
```

The differentiator is not task management. It is that the effort leaves behind something you want to
look at.

**M1 complete, including M1.5.** The offline workbench supports task capture, planning,
free placement, category management and an annual archive. The collection loop above
is planned for later milestones. See [the roadmap](docs/design.md#10-roadmap).

## Run on Windows x64

Download the `Museum-vX.Y.Z-windows-x64.zip` asset from
[Releases](https://github.com/morningcheer/todo-list/releases), extract the whole archive
and open `Museum/Museum.exe`. ZIP downloads start with v0.1.1. The executable is unsigned
and needs the Microsoft Edge WebView2 Runtime. Windows may show a SmartScreen warning.
Closing the window leaves Museum running in the tray. Use the tray menu to quit.

The ZIP requires no installer. The database lives at
`%APPDATA%\com.morningcheer.museum\museum.db`. Copying the ZIP to another computer does
not transfer your tasks. Builds through v0.1.0 used the separate `com.museum.desktop` directory.

## Develop

```bash
npm install
npm run app:dev    # the desktop app (needs a Rust toolchain)
npm run dev        # the UI in a browser only
npm test           # Vitest
npm run test:e2e   # Playwright, against webkit and chromium
npm run lint       # ESLint + Prettier
```

## Milestone releases

[Release Please](https://github.com/googleapis/release-please-action) maintains a release PR on
pushes to `main`. Use Conventional Commits in squash titles. Keep the PR open during development.
At milestone completion, review the generated `CHANGELOG.md`, version changes and CI results,
then squash-merge the release PR. The next run tags the merge commit and publishes a GitHub
Release. A Windows job builds the tagged source, extracts the ZIP and checks that the app
opens a responsive window before uploading the archive. Retry failed jobs from the original
release run if packaging fails. Desktop installers and signing are planned for M5.

The first release covers M1 and M1.5 together at `v0.1.0`. The manifest starts at `0.0.0`
because no version has shipped. Before 1.0, features and breaking changes bump the minor
version and fixes alone bump the patch. A docs-only change may produce no release PR.

For the default GitHub token, enable **Allow GitHub Actions to create and approve pull requests**
under **Settings → Actions → General**. If CI does not start on a bot-created PR, run **Actions →
CI → Run workflow** on the release branch. For automatic PR checks, set the Actions secret
`RELEASE_PLEASE_TOKEN` to a repository-scoped token with read/write access to Contents,
Pull requests and Issues. To retry release processing, run **Release Please** on `main`.

## Layout

| Path           | Role                                                              |
| -------------- | ----------------------------------------------------------------- |
| `src/game/`    | pure domain logic — no DOM, no Tauri, no wall clock               |
| `src/ui/`      | scenes and components; copy lives in `src/ui/i18n/`               |
| `src/storage/` | `StorageAdapter` interface + SQLite implementation                |
| `src-tauri/`   | Rust: thin capability adapters only                               |
| `content/`     | halls, specimens, seasonal tables — data, never code              |
| `docs/`        | design baseline and ADRs; `docs/design.md` is the source of truth |

## License

[MIT](LICENSE). Bundled fonts retain their [own licenses](public/fonts/README.md).
