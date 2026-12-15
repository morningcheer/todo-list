# 1. Tauri 2 as the shell: React 19, TypeScript, SQLite

Date: 2026-12-10
Status: accepted

## Context

The app targets macOS and Windows. Its workload is light on data and heavy on presentation: a flat
art style, CSS-driven motion, a large set of specimen images, and an offline-first single-user
model. There is no plugin system, no need for Node at runtime, and no requirement to render in a
browser today. Solo, after-hours development, with the author also wanting to learn a new framework and
language.

Candidates: Tauri 2 (system WebView + Rust), Electron (bundled Chromium + Node), Flutter desktop.

## Decision

Adopt **Tauri 2 + React 19 + TypeScript + Vite**, with **SQLite** through `tauri-plugin-sql`.

Motion stays inside the CSS/SVG/WAAPI subset shared by WKWebView and WebView2. No WebGL, no Rive
(its free tier forces a splash screen on export). Images are WebP, never AVIF.

## Consequences

- Wins: 5–10MB installers, roughly half the memory of Electron, first-party plugins for tray,
  notifications, autostart, single instance, and updates.
- **There is no single rendering target.** macOS renders in the user's system WKWebView, so the
  user's macOS version silently decides which CSS is available. Windows renders in WebView2
  (Chromium). Mitigations: write to the intersection only, keep motion on `transform`/`opacity`,
  and run Playwright against both `webkit` and `chromium` in CI.
- A feature ceiling is possible but unlikely for this art style; the realistic failure mode is a
  rendering discrepancy on one platform, not a missing capability.
- Cost: a 125%/150% scaling pass for Windows, and shipping the CJK display font in the bundle
  rather than relying on a system fallback.
- Windows needs the WebView2 Evergreen runtime — preinstalled on Windows 11, bootstrapped on
  older installs.
- Rust is required, so the Rust surface is deliberately kept thin (ADR-0002). The learning goal is
  satisfied by capability adapters, not by porting the domain into Rust.
- Escape hatch: with ADR-0002 respected, moving to Electron later is a 1–3 day change.
