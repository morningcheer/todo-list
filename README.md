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

## Develop

```bash
npm install
npm run app:dev    # the desktop app (needs a Rust toolchain)
npm run dev        # the UI in a browser only
npm test           # Vitest
npm run test:e2e   # Playwright, against webkit and chromium
npm run lint       # ESLint + Prettier
```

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
