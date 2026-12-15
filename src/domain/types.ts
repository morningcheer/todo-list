/** Shared vocabulary. Mirrors `docs/design.md` §6. */

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export type TaskPriority = 'low' | 'normal' | 'high';

export type Category = {
  id: string;
  name: string;
  colour: string;
  updatedAt: string;
  deviceId: string;
  deletedAt: string | null;
};

/** A workbench task. Its planned week and deadline use independent local calendar dates. */
export type Task = {
  id: string;
  title: string;
  notes: string;
  categoryId: string;
  priority: TaskPriority;
  status: 'todo' | 'done';
  plannedWeekStart: string | null;
  dueOn: string | null;
  completedAt: string | null;
  completedOn: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  deviceId: string;
};

/** A named series of specimens, e.g. *Minerals* inside the Nature Hall. */
export type Collection = {
  id: string;
  slug: string;
  hallId: string;
  title: string;
  curatorBlurb: string;
  requiredCount: number;
  art: 'photo-artifact' | 'flat-illustration' | 'botanical-plate';
};

/** One collectible specimen. Content-addressed assets only — never a filesystem path. */
export type Entry = {
  id: string;
  slug: string;
  collectionId: string;
  title: string;
  subtitle: string | null;
  latinName: string | null;
  assetId: string;
  factMd: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'signature';
  creditSource: string;
  creditLicense: string;
  availability: 'any' | 'festival';
};

/**
 * Append-only. A specimen is never removed from the ledger; duplicates are recorded as
 * `dupe` and converted downstream. This is what lets a future server replay history.
 */
export type Acquisition = {
  id: string;
  entryId: string;
  taskId: string | null;
  acquiredAt: string;
  source: 'task' | 'milestone' | 'series' | 'festival' | 'companion';
  seed: string;
  deviceId: string;
};

/**
 * One run of the desk companion (`docs/design.md` §12) — a tree today, whatever the form decision
 * settles on later. A cycle is the only thing stored about it; its appearance stays a projection
 * (ADR-0004). Sequential by design: exactly one cycle is unfinished at a time.
 */
export type GrowthCycle = {
  id: string;
  species: string;
  startedAt: string;
  completedAt: string | null;
  ambientSnapshot: Ambience | null;
  entryId: string | null;
};

/** Derived, never stored. Produced by `src/game/ambient.ts` only. */
export type Ambience = {
  season: Season;
  term: string | null;
  festival: string | null;
  motifs: string[];
  ornament: 'snow-globe' | 'blossom-vase' | 'shell' | 'acorn' | null;
  palette: {
    deskEdgeTint: string;
    motifPrimary: string;
    motifSecondary: string;
    motifDetail: string;
  };
};
