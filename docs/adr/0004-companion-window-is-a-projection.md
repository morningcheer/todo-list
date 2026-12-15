# 4. The desk companion is a projection rendered into a second window

Date: 2026-12-10
Status: accepted

## Context

The app should keep showing today's progress after the main window is closed. The form is a small
desktop surface in its own window; the leading candidate is **岁树**, a tree that grows with completed
work and changes with the season, planted in the arboretum and yielding a collection entry when it
finishes (`docs/design.md` §12).

The user has left the *object* open on purpose (2026-12-10: grow a tree, decorate a tree, or something
else — 后续再完善). What is fixed is the container and the count: **one** active object at a time, in an
irregular, draggable, individually-closable window that may live in the tray. This ADR therefore
decides only the parts that cannot be invalidated by the art direction.

Two failure modes make this feature dangerous to a small codebase:

1. **State duplication.** A widget that keeps its own copy of progress needs sync, and sync bugs in
   a single-user offline app are invisible until they are total. A widget that ticks on its own
   (`growth += elapsedMinutes`) drifts from the ledger and becomes untestable.
2. **Renderer duplication.** A second tree implementation built for the widget will diverge from the
   in-app tree within a few weeks, which is exactly the component users look at every day.

Desktop placement is also where Tauri's cross-platform story is weakest: transparency, click-through,
z-order and taskbar behaviour differ between WKWebView and WebView2, and the "true desktop widget"
approaches on Windows are undocumented platform hacks.

## Decision

**The companion window owns no state and no rendering logic.**

1. The companion is a pure projection:
   `deriveCompanion(ledger, growthCycle, ambience) → CompanionView`. Nothing about its appearance is
   stored; destroying and recreating the window reproduces the same object byte for byte. Exactly one
   growth cycle is active; finished ones become collection records instead of accumulating on the desk.
2. Growth advances only on recorded events (task completion, milestone). No timer-driven growth, no
   accrual while closed. A quiet week pauses the tree; it does not punish it.
3. The tree never withers and never dies. Regression is not representable in the model.
4. The widget window renders `src/ui/scenes/companion/*` — the same components the main app uses.
   M3–M4 build the object as an in-app atrium scene first, so the projection and the renderer exist
   and are tested before any window code is written. M6 adds only create/destroy, event wiring, position
   memory, and the `companion: off | widget | tray` setting.
5. **Secondary windows open no database connection.** The main window holds the only SQLite pool and
   pushes the finished projection to them (`emit('companion:view', view)`); a window that is created or
   un-hidden asks for a fresh one and keeps only a volatile copy meanwhile. Amended the same day: this
   clause originally said secondary windows subscribe to the ledger through `StorageAdapter`, which
   would open a second pool — `tauri-plugin-sql` 2.7.0 `src/wrapper.rs:102` calls `Pool::connect(db_url)`
   with no pragmas, so no WAL and `busy_timeout` 0, and a reader concurrent with the writer fails as
   `database is locked` instead of waiting. `AGENTS.md` states the rule, and the pushed projection is
   also the shape a future B/S client would consume.
6. Reward is deterministic: finishing a tree always yields a new herbarium entry. Randomness stays in
   task-driven draws only (§2), so the drop rate remains legible.
7. Window contract: frameless, transparent, `shadow: false`, sized tight to an irregular silhouette;
   dragged with `data-tauri-drag-region="deep"`; closable on its own without quitting the app;
   tray-resident. Whether it floats in the normal stack or sits at `alwaysOnBottom` is a *feel*
   question decided by the pre-M6 spike, not here — both cost the same to build. The tray glyph
   reusing the same SVG remains the fallback and costs no extra window.

## Rejected alternatives

- **WidgetKit / native desktop widgets.** A second UI language (SwiftUI) for one platform, App Group
  plumbing to reach the SQLite file, and no Windows equivalent. It doubles the app instead of
  extending it.
- **Windows `WorkerW`/`Progman` wallpaper reparenting** (e.g. `tauri-plugin-wallpaper`). Truly
  embedded, but Windows-only, third-party, rendered behind desktop icons so the window takes no
  input, and it detaches when Explorer restarts.
- **An always-on-top wandering pet.** `setIgnoreCursorEvents` is whole-window, so either the pet
  blocks clicks in a large invisible box or it is unclickable everywhere. Also the most intrusive
  option to live with daily.
- **Tray-only.** Cheapest and most robust, but macOS template images are monochrome, which throws
  away the entire seasonal premise. Kept as the fallback, not the primary.
- **Shared worker / single-window float.** A global window is not visible when other apps are
  fullscreen, which is the main case where a glanceable surface matters.

## Verified against tauri 2.13.0 (from the installed crate sources, 2026-12-10)

- `core:window:default` is 28 permissions: the getters plus `internal-toggle-maximize`. It does **not**
  include `start-dragging`, `show`, `hide`, `close`, or `set-always-on-bottom`; each is added explicitly.
- `data-tauri-drag-region` is not a private shortcut. `tauri/src/window/scripts/drag.js` ends with
  `invoke('plugin:window|start_dragging')`, so the attribute needs the same permission as the JS
  method. Values: bare or `"true"` drags only on direct clicks, `"deep"` on the whole subtree,
  `"false"` opts out; clickable elements block dragging unless they carry the attribute themselves.
- `tauri-runtime-wry/src/lib.rs`: when the last window is **destroyed** the runtime emits
  `RunEvent::ExitRequested` and exits unless prevented. Hidden windows still count as existing.

## Consequences

- **Irregular shape is alpha only.** The window rectangle still swallows clicks across its full
  bounding box and `setIgnoreCursorEvents` is whole-window, so the silhouette must be tightly boxed
  and the effects budget spent inside that box. Accepted as the price of the requested look.
- **The close handler branches on `window.label()`** — `main` → prevent and hide, `companion` → allow —
  with a `quit_requested` flag consulted in `RunEvent::ExitRequested`. A blanket handler either leaks
  a hidden webview the user thinks is closed, or quits the app when the widget closes. M1 writes it
  in this shape so M6 does not have to unpick it.
- **The companion window is created visible, then moved**, because upstream #14643 reports that a
  window created with `visible: false` never receives drag events even after `show()`.
- A second webview is a second web content process: real RAM, which partly undercuts the "Tauri is
  light" claim. Mitigated by creating the window only when enabled, `close()` rather than `hide()`
  when disabled, no continuous `requestAnimationFrame`, and nothing animating while
  `document.visibilityState === 'hidden'`.
- Closing the main window must hide to the tray rather than quit, or the companion is dead. Decided
  now, implemented as a one-liner at M1 (`CloseRequested` → `prevent_close()` + `hide()`).
- `Win+D` minimises even an always-on-bottom window. This is accepted: the desktop-bottom layer is
  the normal window stack's bottom, not the wallpaper layer.
- Multi-monitor and display-scale changes need a manual test pass; scripted e2e cannot assert z-order.
- If the measured cost of the second webview is unacceptable, the fallback is decided rather than
  improvised: the tray glyph stays, the tree stays in-app, and nothing else changes.
