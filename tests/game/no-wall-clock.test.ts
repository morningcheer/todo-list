import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The rule "domain logic never reads the wall clock" is easy to break silently while a test still
 * passes. This one fails instead. `clock.ts` is the single allowed exception.
 */
const GAME_DIR = new URL('../../src/game/', import.meta.url).pathname;
const ALLOWED = ['clock.ts'];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return name.endsWith('.ts') ? [full] : [];
  });
}

describe('src/game purity', () => {
  it('contains no direct wall-clock reads outside clock.ts', () => {
    const offenders = sources(GAME_DIR)
      .filter((file) => !ALLOWED.includes(file.split('/').pop() as string))
      .filter((file) => /Date\.now\(|new Date\(/.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('contains no timer-driven growth', () => {
    const offenders = sources(GAME_DIR).filter((file) =>
      /setInterval|setTimeout\(/.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
