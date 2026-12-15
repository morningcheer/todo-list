# 2. Domain logic stays in TypeScript; Rust only adapts capabilities

Date: 2026-12-10
Status: accepted

## Context

The app ships single-machine, but a browser/server (B/S) deployment may come later. The shell
choice is not the rewrite risk — swapping Tauri for Electron costs days if boundaries are clean.
The real rewrite risk is putting the drop engine, series progress, or ceremony sequencing behind
Tauri commands in Rust: a web or server build would then have to reimplement the core rules in
another language.

## Decision

Rust implements **capabilities** only — filesystem, notifications, tray, updater, window control —
each exposed behind a TypeScript interface. Domain logic in `src/game/` is pure, imports no Tauri
API, touches no DOM, and runs unchanged in Node or a browser.

Five disciplines that keep a future server cheap:

1. Storage behind `StorageAdapter`; desktop SQLite now, Postgres later. No SQLite-specific SQL in
   domain code.
2. App-generated UUIDv7 primary keys — never autoincrement rowids. Every row carries `updated_at`,
   `device_id`, and a soft-delete `deleted_at`.
3. Specimen records form an append-only ledger. A server aggregates it; it never recomputes it.
4. Assets are content-addressed as `asset://<hash>`. **No filesystem path is ever stored in data.**
5. A nullable `user_id` is reserved.

## Consequences

- Single-machine simplicity is not sacrificed: the extra layer is five interfaces, written once.
- Rust stays small, which is honest about the learning goal — ownership, traits, and error
  handling get practised in adapters that are easy to reason about, while the hard parts of the
  product are not paying for a Rust learning curve.
- Accepted loss: autostart, tray, and global shortcuts have no web equivalent, so a browser build
  degrades on exactly those three.
- Risk: a tempting `#[tauri::command]` for "performance". The dataset is tiny; if a hot path ever
  genuinely needs Rust, it is an isolated pure function moved behind the adapter, not a rule set.
