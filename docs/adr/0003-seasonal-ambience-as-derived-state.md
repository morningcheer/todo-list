# 3. Seasons and festivals are derived state, not four skins

Date: 2026-12-10
Status: accepted

## Context

The main view changes with the four seasons, and certain festivals within each season get special
treatment. The cheapest implementation scatters month checks and `if (isSpringFestival)` through
components. That leaks environment logic into every feature, makes it untestable, and means the
user cannot fully turn it off.

Three facts constrain the design: the app runs on the user's machine and must judge by the
**local** calendar, not UTC; the important Chinese festivals (Spring Festival, Mid Autumn, Dragon
Boat) follow the **lunar** calendar; and solar terms are astronomical moments, where a lookup
table is more reliable than an approximation.

## Decision

Ambience is computed by one pure module, `src/game/ambient.ts`:

```ts
type Ambience = {
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  term?: string;      // today's solar term, from content lookup
  festival?: string;  // highest-priority festival today, from content lookup
  palette: Palette;   // resolved design tokens, not CSS
  motifs: Motif[];    // petal / cicada / leaf / frost
  overlay?: Overlay;  // at most one festival layer
};

deriveAmbience(localDate, locale, settings, content): Ambience
```

- Seasons come from the local calendar, with an optional southern-hemisphere flip in settings.
- Solar terms and lunar festivals are **data** in `content/ambient/` (a table covering 2024–2050).
  Adding a festival changes data, never code.
- Precedence: festival > solar term > season > default.
- `Ambience.palette` is written into CSS custom properties. Components read semantic tokens
  (`--surface`, `--accent`, `--motif-*`) and **never** branch on season or festival.
- Season boundaries cross-fade over 7 days rather than switching at midnight. With
  `prefers-reduced-motion`, tokens apply instantly.
- Settings expose `seasonalTheme` and `ambientMotion`. Both off means a constant neutral gallery
  palette, with zero functional loss.

## Consequences

- Ambience is centralised, deterministic, and unit-testable: the same date always yields the same
  output, so tests inject a clock instead of freezing time.
- Cost: one-time maintenance of a solar-term/lunar lookup table, roughly 100 lines of JSON.
- Risk: if tokens stop being semantic, the pure function degrades into an if-chain. "A season
  check inside a component" is treated as a bug in review.
- Festival-limited specimens get `entry.availability = 'festival'` and, if missed, move to that
  festival's anniversary review. Nothing is permanently missable: a personal app should not
  generate FOMO.
