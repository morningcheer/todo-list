# Museum — Product & Technical Design

Status: design baseline v1 (2026-12-10). This is the single source of truth before
implementation. A change that contradicts this document must first update this document, or add
an ADR explaining why.

## 1. What this is

A cross-platform (macOS + Windows) **offline-first desktop todo application** whose differentiator
is not task management — it is turning task completion into an act of collecting:

> Complete a task → the owl curator appears and hands over a specimen → the specimen joins a
> collection series (the index fills in) → complete a series → a special exhibition opens → new
> halls unlock / the museum grows.

Three nested feedback loops: immediate (the specimen card reveal), intermediate (an exhibition
opening when a series completes), long-term (the museum physically expanding, the annual review).

Knowledge lives in each specimen's **curator's note**. No lectures, no modal popups.

Explicitly out of scope for v1: accounts, cloud sync, collaboration, social sharing, achievement
walls, leaderboards, and anything else that manufactures anxiety.

## 2. Core loop and drop rules

**M2 direction (2026-12-14).** Task categories organize work. By default, changing a task's
category has no effect on its reward pool or odds. In M2, isolate candidate selection behind
a replaceable policy so future matching can be added without changing task capture or editing.
The project and tag columns in the §6 sketch are optional future inputs.

- **Draw semantics remain open.** The earlier proposal combined rarity weighting and retries
  until a new entry appeared with a duplicate counter and pity. Unconditional retries would
  bypass both while new entries remain. Resolve this in M2, including exhausted pools.
- **A duplicate converts into nothing in v1** (user, 2026-12-10). It is recorded and tallied as a
  specimen-jar count on the series page, and that is all. A currency such as coins was deferred on
  purpose: money without a sink is just a number, and the sink — what you spend it on — is a question
  this app has not answered yet. The `acquisition` row stays append-only, so a conversion added later
  is a new event type rather than a reinterpretation of history.
- **Pity proposal for M2 review**: after four draws without a new specimen, guarantee a new
  one on the fifth if any remain. Define what counts as a draw before implementing this rule.
- **Weekly preview**: review how to surface obtainable silhouettes in M2. Consider the museum
  or a curator interaction. The workbench does not reserve a permanent preview surface.
- **Completion history**: keep undo and restore available in M1.5. In M2, decide how undo,
  restore, repeat completion and existing M1 tasks affect eligibility and the append-only
  acquisition history. Test repeated restore/complete cycles before enabling rewards.
- Festival-limited specimens do not disappear if missed; they move to that festival's anniversary
  review, where they stay obtainable.

## 3. Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Shell | **Tauri 2** (Rust) | 5–10MB installers, low memory, official plugins for tray/notifications/autostart/updater |
| Frontend | **React 19 + TypeScript + Vite** | mature ecosystem, mature motion story |
| Storage | **SQLite** via `tauri-plugin-sql`, with migrations | offline, queryable, fits a ledger-shaped dataset |
| Motion | CSS/SVG + WAAPI + a small spring helper | a flat art style needs no WebGL; avoids Rive's free-tier splash-screen restriction |
| Testing | Vitest (logic/components) + Playwright (`webkit` **and** `chromium`) | two different engines ship in one app |
| Content | data-driven packs in `content/` (JSON + Markdown + WebP) | adding a hall means adding data, not code |

Resolved at M0 (2026-12-10), so a future "works on my machine" report can be read against it:
`@tauri-apps/cli` 2.13.0 / `tauri` 2.13.0 / `tauri-plugin-sql` 2.7.0 (sqlx 0.9.1) / Rust 1.100.1 /
Vite 8.4.2 / Vitest 5.1.2 / TypeScript 5.9 / ESLint 10 / Node 24.

One deviation from the table above: `eslint-plugin-react` is **not** installed. Its peer range stops
at ESLint 9, and with the automatic JSX runtime its remaining useful rules are covered by
typescript-eslint; pinning the whole toolchain down to get it is the worse trade. React-specific
correctness is carried by `eslint-plugin-react-hooks` plus component tests.

Engine reality — this shapes everything: macOS renders in **WKWebView** (Safari), Windows in
**WebView2** (Chromium), so there is **no single rendering target**. Constraints: write only the
intersection of both engines; WebP only, never AVIF; animate only `transform` / `opacity` plus
static `filter`; always ship a `prefers-reduced-motion` fallback.

Migration cost is bounded. As long as the boundaries in §5 hold, swapping Tauri for Electron
(or the reverse) is a 1–3 day job: one main-process file plus the adapter implementations. The
shell is not a one-way door.

## 4. Architecture

```text
src/
  game/        ★ pure domain logic: drop engine, pity, series progress, ceremony sequencing, ambience
  domain/      types and invariants: Task, Collection, Entry, Acquisition, Ambience
  storage/     StorageAdapter interface + SQLite implementation + migrations
  platform/    Capability interfaces (fs, notifications, tray, updater) + Tauri implementations
  ui/          scenes (workbench, hall, index, specimen card), components, motion/, i18n/
content/
  halls/<hall>/             hall registry: halls.json
  collections/<slug>/       series: collection.json + entries/*.md + images/*.webp
  ambient/                  solar-term table, lunar-festival table, season rules (lookup data)
scripts/        Node CLIs, including the content pipeline; never shipped inside the app
src-tauri/      Rust: thin capability adapters only
tests/          mirrors src/ paths
public/         static assets
dist/           build output — generated, never hand-edited
```

Dependencies point one way: `ui → game → domain`. `src/game/` imports no Tauri API and touches no
DOM; it must be runnable in Node and in a browser.

## 5. Disciplines that keep a future B/S mode cheap

Five constraints, all free to satisfy today (see ADR-0002):

1. All business logic lives in TypeScript. Rust implements capabilities, never rules.
2. Storage goes through `StorageAdapter`; desktop SQLite today, Postgres on a server later. Keep
   queries dialect-portable.
3. Primary keys are app-generated UUIDv7 (never autoincrement rowids); every row carries
   `updated_at`, `device_id`, and a soft-delete `deleted_at`.
4. Specimen records form an append-only ledger. A server would aggregate it, never recompute it.
5. Assets are content-addressed (`asset://<hash>`). **Never store a filesystem path in data.**

Known, accepted loss in a browser build: autostart, system tray, and global shortcuts have no web
equivalents. Those degrade; nothing else does.

## 6. Data model (essentials)

```sql
task(id, title, notes, category_id, priority, status, planned_week_start, due_on,
     completed_at, completed_on, created_at, updated_at, device_id, deleted_at)
category(id, name, colour, updated_at, device_id, deleted_at)
desk_placement(task_id, slot, x, y, layer, updated_at, device_id, deleted_at)
collection(id, slug, hall_id, title, curator_blurb, required_count, art, palette)
entry(id, slug, collection_id, title, subtitle, latin_name, asset_id,
     fact_md, rarity, credit_source, credit_license, availability /* any|festival */)
acquisition(id, entry_id, task_id, acquired_at,
            source /* task|milestone|series|festival|companion */,
            seed, device_id)
growth_cycle(id, species, started_at, completed_at,
             ambient_snapshot /* the ambience frozen at completion, see §12.2 */)
drop_rule(id, collection_id, match_project_id, match_tag, weight, pity_threshold)
exhibit(id, collection_id, opened_at, notes)
asset(hash, path_in_pack, width, height, bytes, sha, source_url)
settings(key, value)
```

### M1 task data contract

- Every task references an existing category by stable ID. Initialise Work, Study, and Life once
  per new workspace and use Work as the initial capture default. These are editable categories.
  A workspace can create categories up to a total of eight active categories, including the seed
  categories. A workspace already above the limit keeps its existing categories and can create
  another once its active count falls below eight.
  A category can be retired when it has no open tasks and at least one other category remains.
  Completed tasks retain their category reference and display the category's current name and
  colour, including its last name and colour after retirement. Restoring work from a retired
  category uses the current capture default. A legacy workspace with no active categories can add
  one before restoring. Reopening preserves the user's changes to the initial categories.
- `planned_week_start` and `due_on` are independent, optional local dates. Use the Monday of the
  chosen week for the plan and the chosen day for the deadline. Priority is stored independently
  of both dates. The capture default follows the current local Monday until the user selects or
  clears a week. The app refreshes its date on focus, on becoming visible, and at capture.
- A successful completion stores a completion instant and the local date at completion in the same
  write. The archive and tray count use the saved local date from currently completed tasks.
  Restoring a task clears its completion fields and moves it back to active work. A later completion
  records a new instant and local date. Task deletion uses the soft-delete convention in §5.
- Persist desk positions and stacking order by task ID, separately from the scheduling data.
  An initial slot gives unarranged slips a stable position across filter changes and reopening.
  A slot stays reserved while that task is active, completed, or eligible for deletion undo.
  Trigger the curator's acknowledgement after the completion write succeeds. M2 defines how
  reopening and completing a task again affects specimen eligibility and the acquisition ledger.
- Projects, tags, habit rules, and estimates remain longer-term task concepts. The first task
  migration covers the M1 contract above.

## 7. Visual language and interaction

**Style: flat, relaxed, soft-cute, light.** The image is a white gallery in daylight with pale
wood floors — not spotlights in a dark room.

Design tokens (semantic; seasons change values, never structure):

| Token | Value | Use |
| --- | --- | --- |
| `--surface` | `#FBF7F0` | cream base |
| `--surface-2` | `#F2E9D8` | oat, card and label backgrounds |
| `--ink` | `#6B5545` | warm-brown body text (6.5:1 on `--surface`, WCAG AA) |
| `--accent` | `#F7B579` | apricot, primary action |
| `--accent-2` | `#A8CB9B` | matcha, completed state |
| `--sky` | `#9CC4E4` | cerulean, links and information |
| `--plum` | `#C3B2DC` | lilac, rarity |
| `--radius` | `12 / 16 / 24` | three values only |
| `--shadow` | `0 2px 8px rgb(107 85 69 / .10)` | one elevation level |

- Contrast rule: the pastels sit at roughly 3.9:1 against `--ink`, so they may only be used for
  graphics, chip backgrounds, and large text — **never as a body-text background**. Body text is
  always `--ink` on `--surface` or `--surface-2`.
- Type (M1.5): ship Resource Han Rounded CN Regular for fields, dates, notes and body
  copy and Medium for headings, slip titles and primary actions. Use local WOFF2 with
  swap and system fallback for missing glyphs. [Font provenance](../public/fonts/README.md).
- Shapes: generous radii, one 2px soft shadow, very faint paper grain. No glassmorphism, no dark
  panels, no stacked shadows.
- Motion: 350–600ms springs. Restrained, never slow-motion.
- The completion ceremony: the task row dips slightly → a rounded "accession stamp" lands with a
  small bounce → the specimen fills in from line art to solid colour → the curator flaps twice and
  presents the card → the specimen settles into its case.

**M1 workbench.** Wood fills the window and the cloth starts below the toolbar. Use 1120 × 630 as
the minimum logical desk size. Scale uniformly and extend the longer axis to fill the cloth.
Slips can reach within 16 logical pixels of each edge and cover the decorative pencil at the
lower left. Anchor the tray, curator marker and ornament at the lower right. When space shrinks,
keep slips visible and clear of those objects without rewriting their saved coordinates.
Dragging applies one visual translation per frame and commits the logical position on drop.
Resizing never rewrites saved placement. The two control rows share an irregular SVG paper
surface with a shallow shadow. Capture and its preset fields occupy the first
row, and date basis, range, categories, and navigation occupy the second. A custom range opens
within an anchored panel. The Museum entrance opens the halls, and the return preserves desk
filters and placements. The brand and task slips use the same system UI family.

The seal commits after a 520 ms pointer hold. Enter or Space activates the focused seal. Once the
completion write succeeds, the slip is stamped and travels to the tray over roughly one second.
The tray and its top paper rebound on arrival. Undo stays next to the tray. Reduced motion
updates the stack immediately and preserves the same actions. The archive retains the annual
heatmap and uses compact rows with category-coloured dots for completed tasks.

**M1.5 implementation (2026-12-15).** Keep the overhead desk, soft flat illustrations, stitched cloth,
static paper folds and archive tray. The changes below supersede the M1 layout where they differ.
The Winter V2 concept governs composition, warm colour balance and spatial hierarchy.
Its lettering and character art are illustrative. The rounded control study was approved
on 2026-12-14. Concepts and browser captures remain local.

- The toolbar paper groups capture and defaults with an accessible icon-only Settings gear in the first
  row. Use date prototype A on the second row. A single stable-width trigger shows the basis
  and range together. Switch basis inside its panel. Keep category filtering separate.
- Adjust capture defaults on the toolbar only. Remember the last valid capture category
  across restarts. Omit capture preferences and their summary from Settings.
- Below the annual heatmap, show a scrollable list of all completions for the selected year.
  Selecting a day filters the list to that day. Provide a way back to the full year.
- Share semantic colours, typography, spacing, dimensions and interaction states through
  tokens and reusable controls across scenes. A scene can change the paper surface while
  preserving the same behaviour and appearance for the same control.
- Open the task editor as an enlarged slip. Preserve its desk position, protect the draft
  and restore focus on return.
- Keep manual overlaps. Clicking a stack count temporarily fans out just that stack.
  Choosing a slip brings it to the front at its saved coordinates. Escape or a click on
  the cloth restores the original arrangement. Keep the paper silhouette and avoid
  persistent selection outlines or a scrollable grid.
- An empty work surface is a valid scene. Let the cloth show through when no slips are
  visible. Keep guidance and filter feedback with the controls that explain the state.
- Use the same rounded family across scenes. Keep the four capture controls equal in
  width at each breakpoint, inset chevrons by 12 px and show both week boundaries.
- Use one curator entrance to the museum. Route additional halls, series and collection views
  inside it. Returning preserves desk filters and positions.
- Replace the permanent specimen pad with a small ornament. The entire object can change
  with the season while its footprint stays fixed. Use a static snow globe for winter. Defer continuous motion. Keep the cloth clear
  for tasks. Allow future specimen presentations to expand temporarily and then clear.

**The curator (the owl)**

- Reserve the lower-right area of the main work desk for the curator, beside the archive tray.
  Check idle, wing movement and temporary presentation bounds separately. The handheld sign
  is a concept. Review the character, props and reactions in a dedicated design pass.

- Personality: composed, slow to warm, extremely observant, remembers the question you left
  unfinished last time. Never hurries you, never stacks exclamation marks, never says "Great job!".
  Praise arrives as a statement of fact plus one idle remark.
- Voice rules: two sentences maximum; describe the specimen, then give one piece of knowledge,
  then leave an open question. No emoji.
  > Pyrite. Looking like gold has fooled people for centuries. …Where did you read about this one?
- Character study: round body, short wings, cream breast, amber eyes, a beige apron and a staff badge.
  Deliberately *not* borrowed from Animal Crossing's Blathers: no sleepy persona, no entomophobia
  gag, no "hoo-hmm" verbal tic, no long-faced barn-owl silhouette, no bow tie or monocle.
- Name: derived from 鸮 (*xiāo*, owl) — see §7.1.

### 7.1 Curator naming

鸮 (*xiāo*, tone 1, homophone of 消) is the literary and zoological word for owl. Its reputation
inverted over time: the Shang revered it — the 妇好鸮尊 owl-shaped bronze *zun* from Yinxu is one
of the finest Shang ritual vessels — while later eras treated owls as an ill omen (夜猫子). That
arc is useful thematically: a museum whose subject is the **misunderstood thing**, and a curator
named after a bird that was misread for three thousand years.

| Candidate | Reading | Character | Risk |
| --- | --- | --- | --- |
| 司鸮 | Sī Xiāo | 有司 / 主事者: institutional, composed, keeper of the collection | reads more like an office than a name |
| 林鸮 | Lín Xiāo | from 灰林鸮 (a real species); looks like an ordinary full name, travels well in pinyin | weaker curator identity |
| 玄鸮 | Xuán Xiāo | Shang dark-bird resonance, scholarly | cold; the flat art must warm it up |
| 鸮然 | Xiāo Rán | "in the manner of the owl"; quiet, literary | abstract |
| 阿鸮 | Ā Xiāo | affectionate short form, fits the soft-cute register | too familiar for a composed character |

**Decided 2026-12-10: 司鸮.** Formal name in labels and in the signature of every curator's note;
**阿鸮** is the self-deprecating short form the curator uses about itself; in direct address the UI
says **馆长**, which stays warm without being familiar. The name lives in i18n
(`src/ui/i18n/zh-CN.ts` → `curator`), never inlined in a component — renaming it must stay one edit.

The trade accepted: 司鸮 reads like an office, not a pet. The soft-cute register is carried by the art
and by 馆长, with 阿鸮 reserved for self-reference. That is deliberate — a composed character is
cuter when warmth is rare than when it is the default.

## 8. Seasons and festivals

See ADR-0003. In one line: `deriveAmbience(localDate, locale, settings, content) → Ambience`, and
the UI consumes semantic tokens only. **A season check inside a component is a bug.**

- Spring blossom / summer shade / autumn leaf / winter snow: palette shifts plus small scene
  motifs, no full-screen gradient animation.
- Solar terms and lunar festivals come from lookup tables in `content/ambient/` (2024–2050). No
  date ranges in code.
- Priority: festival > solar term > season > default. At most one festival overlay per day.
- Season boundaries cross-fade over 7 days rather than switching at midnight on the calendar.
- Ambient motion (falling petals, snow) is opt-out in settings: with `ambientMotion` off it is
  absent, not slowed.
- Seasons use the **local calendar**, never UTC, with an optional southern-hemisphere flip.

The seasons system doubles as the hook for series rotation (winter → minerals and sky, autumn →
fungi and fruit), so "more themes" and "more sense of time" share one mechanism.

## 9. Content production and stylistic consistency

**Art direction (2026-12-14).** Carry the desk's soft, flat illustration style through the
specimens, stands, cases and collection index. Review representative samples in M2 before
producing full series in M4.

1. One frame: 1:1 aspect, identical mat-border, identical radius and shadow, identical label
   layout.
2. Use original `flat-illustration` artwork with a consistent palette, light direction and stroke
   treatment per series. Preserve identifying features. Photographs and botanical plates can
   inform the artwork as licensed references. Existing art type options do not prescribe the UI.
3. **Locked specimens share a line-art silhouette treatment.** Reveal the colour illustration
   on acquisition.
4. Every entry needs a localized `fact_md` plus `credit_source` and `credit_license`. Keep the
   English name and Latin binomial — that is part of the knowledge feel.

Pipeline: `scripts/content/` (Node + sharp, outside the app) → fetch or generate → crop, cream
ground, silhouette, thumbnails, hashing → field and palette validation → pack output, plus a
contact sheet for human review.

Licensing: use sources with an explicit public-domain or open licence (Met Open Access, Smithsonian
Open Access CC0, Rijksmuseum). Never use exhibition photographs or watermarked agency stock; store
the credit fields even for CC0.

## 10. Roadmap

| Milestone | Content | Estimate |
| --- | --- | --- |
| M0 | scaffold (Tauri + Vite + TS + Vitest + Playwright + ESLint/Prettier), CI, docs freeze | 3–5 days |
| M1 | task workbench, Settings and archive, SQLite, curator placement and seasonal desk | 1–2 weeks |
| M1.5 | workbench refinement, editing and filtering, archive, Settings and curator space | implemented |
| M2 | collection engine (drops, pity, ledger) + index page, test-first, pure logic | 1–2 weeks |
| M3 | full completion ceremony, expressive curator poses, hall scenes, richer ambience | 2 weeks |
| M4 | Nature Hall content: 3 series × 20 entries + the content pipeline script | parallel with M2/M3 |
| M5 | tray/notifications/autostart/updater + dual-platform packaging and signing | 1 week |
| M6 | optional companion, location and growth model pending review (§12) | deferred |

M1 and M1.5 are complete as of 2026-12-15. The first milestone release, v0.1.0, covers both.
Release Please prepares a single release PR for each milestone. Merging it publishes the tag
and GitHub Release. The collection target remains M1 + M2 + one 20-entry series and a basic
reveal animation. Installer packaging and signing remain in M5.

**Working method (user, 2026-12-10).** Every milestone opens with a design pass *before*
implementation: what the screen does, what the state model is, and a mockup — plain HTML/CSS or SVG
under `.scratch/`, not a design-tool file — reviewed together in that session. Tickets are not written
past the current milestone, because the pass revises them anyway. The
local M1 workbench spec records the design pass, including quick
capture, planned weeks and deadlines, and a draggable work desk. M1 reserves space on the desk for
the curator and provides a first seasonal treatment using derived ambience. Collection rewards
arrive in M2. The full presentation and richer character reactions follow in M3.

**M1 verification.** The desk, Settings, annual archive, and Museum entrance are available in
the desktop workbench. The workbench passes the SQLite regression suite and the Chromium and
WebKit interaction suites.

**M0 is complete** (2026-12-10): the shell builds and launches, and the same component tree passes
under `webkit` and `chromium`. Two things it proved rather than assumed — the `@tauri-apps` and
`node:*` import boundaries are enforced by ESLint, and `src/game/` is checked for wall-clock reads
and timers by a test that walks the directory.

## 11. Platform notes: developing on macOS, using on Windows

- The SQL plugin resolves `sqlite:museum.db` under Tauri's `app_config_dir`.
  On Windows the database is `%APPDATA%\com.morningcheer.museum\museum.db`.
  The Windows x64 ZIP ships from v0.1.1 and stores no tasks next to the executable.
- WebView2 requires the Evergreen runtime: preinstalled on Windows 11, bootstrapped otherwise.
- Ship the CJK display font inside the bundle; do not rely on a system fallback.
- Support 125% / 150% display scaling; deliver art at 1x and 2x, and express motion offsets in
  relative units.
- Map `Cmd` → `Ctrl` through one shortcut layer from the first commit.
- Assets referenced by content hash only, so path separators and long-path handling never surface.
- Closing the main window hides it to the tray (`CloseRequested` → `prevent_close()` + `hide()`);
  it never quits — confirmed by the user 2026-12-10. A **hidden** window keeps the process alive;
  a **destroyed** last window exits the app (§12.4), so the main window is hidden, never closed.
  Implemented in **Rust** at M1, where `prevent_close()` costs no capability. Note that
  `core:window:default` grants 28 permissions — all getters plus `internal-toggle-maximize` — so a
  webview-side `hide()`/`show()`/`close()` would each need its own `core:window:allow-*` entry.
- Notifications: request permission on macOS, use toast on Windows, and degrade to in-app notices.
- Routine CI runs on Windows, including the Playwright `webkit` and `chromium` projects and
  their screenshots. Check native WKWebView, fonts, tray and window behavior on a local Mac
  when changing platform-specific code or preparing a macOS build.

## 12. The companion: a window on the desk

**Scope update (2026-12-14).** This section documents the optional window design. First
consider companionship within the main workbench through the curator or a small seasonal
object. The M1.5 ornament has no growth or reward requirements. A separate window, growth
cycles and the arboretum remain undecided. ADR-0004 and ADR-0005 still govern the window
option if pursued.

A small surface in its own window, outside the main one, that shows how much you have done today and
dresses itself for the season. When it finishes it is not a popup and not a badge — it is *planted*:
the pressed leaf enters the collection, and the finished object joins the **arboretum (树木园)**,
which is also the leading answer to "how does the museum visibly grow" (§13).

**The form is not settled** (user, 2026-12-10). Growing a tree, decorating a tree, and something else
entirely are all still candidates; **岁树** ("year tree") is a working name that lets these documents
speak, not a commitment. Settling the form is a conversation of its own, deliberately postponed.

Two things *are* settled:

- **Exactly one active object at a time.** One tree, not a garden. `growth_cycle` rows are sequential:
  the current one is on the desk, finished ones retire to the arboretum. That keeps the projection
  single-valued (ADR-0004) and keeps the widget glanceable rather than a dashboard.
- **The window contract** (§12.4): independent, irregular, draggable, individually closable,
  tray-resident. These hold whichever object ends up drawn inside.

The window option stays deferred. Tracked in `.scratch/desk-companion/` (spec plus two de-risk
tickets); the reasoning is ADR-0004.

### 12.1 Widget, not pet

The companion is a **widget**: glanceable, passive, never asks for attention. An irregular, draggable
window is still a widget rather than a pet, because it never *initiates*. The owl is the pet, but it
only appears *inside* the widget at ceremony moments — it does not wander the desktop. A wandering
character is a moving click target, it interrupts whatever the user is doing, and it turns a calm
museum into a Tamagotchi.

### 12.2 Invariants

These are what keep the feature from poisoning M1–M4, and they are chosen to be **form-agnostic**:
they hold for a tree, a terrarium, or a paper lantern. See ADR-0004.

1. **The companion is a projection, never a data source.**
   `deriveCompanion(ledger, growthCycle, ambience) → CompanionView`. Nothing about its appearance is
   stored. Destroy the window and reopen it: same object, byte for byte.
2. **Growth advances only on recorded events** — task completions and milestones, never on a
   wall-clock tick. No `setInterval` accumulation anywhere. A week with the app closed costs nothing
   and fakes nothing. The companion is a bar chart of effort, dressed as a plant.
3. **It never withers and never dies.** Regression is not representable in the model. A quiet period
   pauses it, and the curator remarks on the quiet — it is not punished. (§1: no anxiety.)
4. **One implementation.** The companion window renders `src/ui/scenes/companion/*` — the same
   components the main app uses, fed by the same `deriveAmbience` (§8). The widget is a *viewport*,
   not a *feature*. Two renderers is a guaranteed drift bug.
5. **Two orthogonal axes.** Growth stage comes from progress; the look comes from `deriveAmbience`.
   Blossom, shade, fruit, snow are ambience motifs, not object states. A new festival adds data,
   never companion code.
6. **The completion moment is preserved.** The ambience at the instant it finishes is stored on the
   record, so *when* you finished is part of *what* you collected: a snowbound ginkgo and a summer
   ginkgo are different specimens of one species. Variety without FOMO — it can always be grown again.

### 12.3 Reward rule

Tree completion is **deterministic**: it always yields a new herbarium entry. No pity counter, no
dupe conversion — the weeks of waiting are already the gate. Randomness stays in exactly one place
(§2, task-driven draws); a second random channel would make the drop rate unreadable.

### 12.4 The window contract

Requirements from the user (2026-12-10), independent of which object is drawn inside: an independent
**irregular-shaped window**, possibly with effects, **draggable**, **closable on its own**, and hiding
to the tray is acceptable.

| Requirement | Mechanism | Verified against tauri 2.13.0 |
| --- | --- | --- |
| Independent window | a `WebviewWindow` labelled `companion`, created on demand | Create it **visible**: upstream #14643 reports a window created with `visible: false` never receives drag events even after `show()`. Create, then move |
| Irregular silhouette | `transparent: true` + `decorations: false` + `shadow: false` | There is **no non-rectangular window shape** on either platform — the shape is an alpha illusion, the OS window stays a rectangle. On Windows, transparent *with* decorations stays white until resized (#8632) |
| Draggable | `data-tauri-drag-region="deep"` on the drawn silhouette | The attribute invokes `plugin:window\|start_dragging`, which is **not** in `core:window:default`. Add `core:window:allow-start-dragging`. `deep` drags from anywhere in the subtree; a bare attribute drags only on direct clicks; `"false"` opts a subtree out |
| Individually closable | `close()` on `companion` only | The close handler must branch on `window.label()` — see the exit trap below |
| Hide to tray | tray menu toggles it | macOS template images are monochrome, so the tray is a status glyph, not the widget |

**The irregular-shape cost.** Alpha is not a click mask. A 280×360 transparent window still intercepts
pointer events across the whole 280×360 box, so every undrawn pixel is an invisible rectangle resting
on someone's document. `setIgnoreCursorEvents` is whole-window; per-pixel hit-testing remains an open
upstream issue. Mitigations, in order: size the box tight to the silhouette; keep the drag region on
drawn pixels; offer a click-through mode for people who would rather pass through than interact;
default the position somewhere with little overlap. Falling-leaf particles and glow widen the box, so
the effects budget has to be spent inside a small rectangle. And `shadow: false` removes the OS drop
shadow — the art must ground itself (a soft ellipse under the trunk) or the object looks pasted onto
the screen.

**The exit trap.** In `tauri-runtime-wry` 2.13.0, when the **last window is destroyed** the runtime
emits `RunEvent::ExitRequested { code: None }` and exits unless `api.prevent_exit()` is called. Hidden
windows still count as existing, which is why the main window hides rather than closes (§11). A
genuinely closable companion changes the picture:

- prevent-close-and-hide applied to *every* window makes the companion hide instead of close, leaking
  a webview the user believes is gone;
- letting the companion close is safe **only while the main window still exists**.

So the M1 handler is written in the shape M6 needs rather than the flat one: match on label — `main`
→ `prevent_close()` + `hide()`, `companion` → allow the close — with a single `quit_requested` flag
set by the tray's Quit item and checked in `RunEvent::ExitRequested` before deciding to prevent it.

**Z-order is a spike question, not a doc question.** A *floating* window (always visible, but over
your work) and an `alwaysOnBottom` window (never in the way, but hidden by `Win+D` and losable behind a
maximised app) are different products. Both cost the same to build; `alwaysOnBottom` additionally
needs `core:window:allow-set-always-on-bottom`, and `skipTaskbar` does nothing on macOS. Which one
feels right is a two-hour question asked of a real desktop — recorded in issue 01.

Rejected placement modes, kept for the record:

| Mode | Why not |
| --- | --- |
| True wallpaper layer (reparent into `WorkerW`/`Progman`) | Windows-only, third-party, rendered *behind* desktop icons so it takes no input, and detaches when Explorer restarts |
| Tray glyph alone | monochrome on macOS, no motion, no labels — so the seasonal premise is lost. Kept as the **fallback**, not the primary |
| A roaming character | a moving click target that interrupts whatever the user is doing (§12.1), and turns a calm museum into a Tamagotchi |

### 12.5 Sequencing

- **M3–M4**, if growth is chosen, prototype the object as an in-app scene (the atrium) with a `<CompanionView />` fed by the
  projection. Fully unit-testable, needs no window work, and it makes the projection real before
  anything depends on it.
- **M6**, if a separate window is chosen, create/destroy the window, wire the ledger events, remember
  position and size via `tauri-plugin-window-state`, and the settings switch
  `companion: off | widget | tray`.
- **Before implementing a separate window**: settle the form (§13.6), then run the §12.4 spike on macOS **and** Windows —
  transparent, frameless, irregular silhouette, drag, per-window close, and the z-order choice — and
  confirm what survives `Win+D`, Spaces switching, and display-scale changes. Ticket:
  `.scratch/desk-companion/issues/01-window-placement-spike.md`.

### 12.6 Cost and the honest caveat

A second window means a second web content process. That is real RAM, and it partially undercuts
the "Tauri is light" argument — the honest framing is that the *installer* is small and the *idle*
app is light, and each extra window has a price. Rules: the widget window is created only when the
setting is on and **closed, not hidden**, when it is off; no continuous `requestAnimationFrame`
loop; motion is event-triggered and time-boxed; nothing animates while
`document.visibilityState === 'hidden'`; `prefers-reduced-motion` removes motion rather than slowing
it. If the measured cost of the second webview is not acceptable, the tray glyph is the fallback and
the companion stays in-app.

### 12.7 Risk register

Verified against the installed crate sources on 2026-12-10. Ranked by *can this force a rewrite*, not
by how likely it is to annoy. What to do about them is ADR-0005.

| # | Risk | Evidence | Mitigation |
| --- | --- | --- | --- |
| R1 | Two webviews means two SQLite pools, and the plugin sets no pragmas — no WAL, `busy_timeout` 0 — so a second reader races the writer and surfaces as an intermittent `database is locked` | `tauri-plugin-sql-2.7.0/src/wrapper.rs:102` calls `Pool::connect(db_url)`; zero hits for `journal_mode`/`busy_timeout`/`pragma` in the plugin | ADR-0004 §5: the companion opens no connection; the main window pushes the serialized projection. Also the right shape for a future server |
| R2 | "Irregular and interactive" implies a non-activating window. `focusable: false` exists on both platforms, but on macOS it cannot be re-focused once off (set it at creation; no text input in the widget), and dragging an unfocused window is unverified. `NSPanel` exists in objc2 but tao never builds one | tao-0.38.0 `macos/window.rs:70-79` (`canBecomeKeyWindow` consults `focusable`), `windows/window_state.rs:293` (`WS_EX_NOACTIVATE`); zero `NSPanel` hits in tao | Gate test (a) in issue 01. If it fails: click-through widget plus tray glyph, in the ADR-0005 order |
| R3 | `startDragging` on macOS falls through to tao's `drag_window`, which needs `NSApp().currentEvent()`; without one it logs a warning and **returns `Ok(())`** — a drag that silently does nothing. Tauri never enables the native background-drag path, so nothing is already covering for it | tao `macos/window_delegate.rs:869-877`; `macos/window.rs:84-90` gated on `isMovableByWindowBackground`; zero `movable_by_window_background` hits in tauri-2.13.0 | Gate test (b). If unreliable, add one Rust command calling tao, kept inside `src-tauri/`, never in the webview |
| R4 | `alwaysOnBottom` is a window *level*, not the wallpaper: below every normal window (so invisible behind a maximised editor), reset to Normal by `alwaysOnTop`, and unable to appear over a full-screen Space | tao `macos/window_delegate.rs:1278-1294` (`BelowNormalWindowLevel`) | Decide z-order at the spike. A widget nobody can see while working is decoration with a RAM cost |
| R5 | Restoring a saved position after the monitor is unplugged leaves the window unreachable — the classic desktop-widget death | — | Clamp to the current work area on show, plus a "reset position" action |
| R6 | Nothing suppresses App Nap, so a background-only app can be throttled and the widget simply stops updating | zero `NSActivityAssertion` hits in tao-0.38.0 and tauri-2.13.0 | Gate test (d). A fix would be an activity assertion via `ns_window()` — platform code, behind the adapter boundary |
| R7 | Windows transparency is assembled from the WebView2 controller background plus a frameless window; upstream #8632 (transparent window stays white until resized) sits in this seam | wry-0.58.2 `webview2/mod.rs:139, 502-509` | Create with `transparent` + `decorations: false` + `shadow: false`; re-verify on each WebView2 runtime bump |
| R8 | The companion is the only feature that cannot be tested automatically: nothing asserts z-order or transparency, and CI has no desktop session | — | Keep every decision in the tested projection (M3–M4, above 90% coverage) and the window layer under roughly 150 lines containing no logic |
| R9 | The feature leans on the least stable part of the stack; capability identifiers have already shifted across 2.x minors | observed while scaffolding M0 | `companion: off / widget / tray` is a kill switch. The app must never accumulate dependencies on the widget |

The close-and-hide questions in §12.4 are the **cheapest** items on this list — one branch on
`window.label()`. What could cost a rewrite is R2 and R3; what would cost it silently is R1.

## 13. Open questions

1. **Bundle identifier resolved (2026-12-15).** Use `com.morningcheer.museum` for Museum
   from v0.1.1 onward. Keep this identifier stable across updates. Development builds through
   v0.1.0 used `com.museum.desktop` and have a separate data directory.
2. ~~**Curator's name.**~~ **Resolved 2026-12-10: 司鸮**, short form 阿鸮, addressed as 馆长 (§7.1).
3. **The first Nature Hall series' 20 entries.** Minerals are the proposed starting point:
   open-access imagery is consistently high quality, generated art stays uniform, and "looks like
   gold" gives the curator room to talk.
4. ~~What dupe specimens convert into.~~ **Resolved for v1 (2026-12-10): nothing** — a jar count
   only. Reopens when a sink exists (§2).
5. **How the museum "grows"** — illustrated floor plans, or progress rings that stand in for it.
6. **Companion scope.** Would the in-app curator and seasonal object suffice? Decide separately
   whether to add growth and whether a desktop window would provide enough extra value.
7. ~~Cut the companion, or move to Electron?~~ **Neither, for now** (2026-12-10). ADR-0005 turns the
   question into a gate with written pass/fail criteria, evaluated at the M6 spike, with the escalation
   order fixed in advance: tray glyph → in-app atrium only → cut the feature → swap stacks. The
   reasoning is recorded there so it cannot be reopened by frustration rather than measurement.

## 14. Standing rules

These are settled, listed here only because they are easy to violate by accident:

- UI copy is Chinese first (`src/ui/i18n/zh-CN.ts`), with English as a later locale.
- Documentation and code comments are in English (see `AGENTS.md`); Chinese appears only in
  localized copy and in proper nouns such as the curator's name.
- The GitHub repository hosts the code. The issue tracker remains local under `.scratch/` until
  a separate tracker migration is agreed.
- Anything that makes the app depend on the desk companion is a design change, not a detail: the
  feature has to stay deletable behind its setting (ADR-0005 §4).
