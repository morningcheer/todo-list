# 5. Keep Tauri now; the companion spike is the gate that re-opens the stack choice

Date: 2026-12-10
Status: accepted — review at the M6 spike (issue 01), not before

## Context

The desk companion depends on exactly the part of Tauri where the platform surface is thinnest: an
irregular, interactive, draggable, background-resident window. With the risks written up in
`docs/design.md` §12.7, the author asked the direct question: **cut the feature, or move the app to
Electron?**

This ADR does not decide that. It decides when it may be decided, on what evidence, and in which
order the cheaper answers get tried first — so the question cannot be reopened by frustration at 1am.

## What Electron genuinely buys for this feature

- **A non-activating window as configuration, not engineering.** `type: 'panel'` maps to `NSPanel`,
  alongside `focusable: false` and `transparent: true`. tao never creates an `NSPanel` — zero
  references in tao 0.38 — so risk R2 is solved by an option there and by raw Cocoa here.
- **`-webkit-app-region: drag`.** The drag is executed inside Chromium's own widget code, not
  dispatched through an async IPC hop into a Rust command. The R3 failure mode (a drag request that
  finds no current `NSEvent`, logs a warning, and returns `Ok(())`) cannot occur, and there is no
  capability to grant.
- **Linux `type: 'desktop'`** (a real desktop layer) and ten more years of tray behaviour.

## What Electron does not buy

- **R1 is the same bug.** Two renderers with their own `better-sqlite3` handles contend exactly as
  two webviews with two `Pool<Sqlite>` do. The fix is the same fix — one process owns the database,
  the others receive pushed projections — and ADR-0004 §5 now states it. Adopting that shape is
  **stack-neutral**: it is correct in both frameworks and it is also the B/S seam from §5 of the
  design, so the hedge costs nothing and is the better design regardless.
- Windows transparency quirks, DPI and multi-monitor position restore, and `Win+D` are platform
  behaviours. Electron meets them too, only with more users reporting them first.
- Everything that makes this app what it is — task capture, the drop engine, ambience, content —
  lives in `src/domain`, `src/game`, `src/storage`, `src/ui`. A second normal window is all M1–M5
  ever need from the shell. Moving the whole app to serve the one feature scheduled last inverts the
  order of the evidence.

## Decision

1. **Tauri stays.** No migration is performed now, and the risk register does not trigger one.
2. M3–M4 build the companion's portable half (projection, renderer, deterministic reward) as
   in-app scenes. If the decision ever flips, **that is the work that survives** — which is the real
   argument for the sequencing in §12.5, not merely a scheduling preference.
3. The M6 spike is a **gate with written pass/fail criteria**, recorded in issue 01:
   - (a) can a `focusable: false` transparent window be dragged on macOS;
   - (b) is dragging achievable with supported APIs, or does it require `unsafe` Cocoa;
   - (c) measured idle RSS of the second webview, against a number agreed before the spike starts;
   - (d) does the widget keep updating after the app has been background-only for an hour (App Nap).
4. If the gate fails, the escalation order is fixed in advance: **tray glyph → in-app atrium only →
   cut the companion → swap to Electron.** Swapping is last because it is the only option that costs
   the codebase, and because the companion is not load-bearing for the core loop (§2, §12.1).
5. If a swap is ever seriously considered, it must be costed before M5 packaging. The surface that
   changes is `src-tauri/`, the SQLite adapter in `src/storage/`, the tray/notification/autostart/
   updater wiring, and CI — not the app. ADR-0002's import boundaries exist so that this stays a
   days-scale number; if the spike finds it is not days-scale, that is a finding about our
   boundaries, and worth writing down either way.

## Consequences

- The Rust learning goal is **not** a reason to keep Tauri if the platform cannot host the feature.
  It is a reason to keep the boundaries clean so that the choice remains open. Recorded here so the
  argument cannot be smuggled back in later.
- The gate means M6 has a legitimate third outcome besides *works* and *doesn't*: **"the answer is a
  tray glyph"**. That is not a failure of the feature; §12.4 already carries it as the fallback.
- Nothing in M1–M4 depends on this ADR. It can be read once, at the spike, and acted on there.
