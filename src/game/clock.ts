/**
 * All time reads go through an injected `Clock` so domain logic stays deterministic.
 * Never call `Date.now()` or `new Date()` inside `src/game/` (AGENTS.md).
 */
export type Clock = {
  /** Local calendar date as `YYYY-MM-DD`. Local, not UTC: the seasons follow the user. */
  today(epochMs?: number): string;
  now(): number;
};

export const systemClock: Clock = {
  today: (epochMs = Date.now()) => toDateKey(new Date(epochMs)),
  now: () => Date.now(),
};

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fixedClock(dateKey: string, epochMs = 0): Clock {
  return { today: () => dateKey, now: () => epochMs };
}

export function toInstant(epochMs: number): string {
  return new Date(epochMs).toISOString();
}
