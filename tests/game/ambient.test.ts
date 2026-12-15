import { describe, expect, it } from 'vitest';
import { deriveAmbience } from '../../src/game/ambient';
import { fixedClock } from '../../src/game/clock';

const at = (dateKey: string) => deriveAmbience(dateKey, 'zh-CN', { seasonalTheme: true });

describe('deriveAmbience', () => {
  it('maps local months onto meteorological seasons', () => {
    expect(at('2026-01-15').season).toBe('winter');
    expect(at('2026-04-02').season).toBe('spring');
    expect(at('2026-07-30').season).toBe('summer');
    expect(at('2026-11-11').season).toBe('autumn');
  });

  it('is deterministic: same date in, same ambience out', () => {
    expect(at('2026-12-10')).toEqual(at('2026-12-10'));
  });

  it('drops motifs when the seasonal theme is switched off, with no functional loss', () => {
    const off = deriveAmbience('2026-12-10', 'zh-CN', { seasonalTheme: false });
    expect(off.motifs).toEqual([]);
  });

  it('accepts an injected clock rather than reading the wall clock itself', () => {
    const clock = fixedClock('2026-08-01');
    expect(deriveAmbience(clock.today(), 'zh-CN', { seasonalTheme: true }).season).toBe('summer');
  });
});

describe('deriveAmbience with content tables', () => {
  const content = {
    solarTerms: { '2026-12-07': 'major-snow', '2026-12-21': 'winter-solstice' },
    festivals: { 'zh-CN:2026-12-21': 'dongzhi' },
  };
  const settings = { seasonalTheme: true };

  it('reads solar terms from data, never from code', () => {
    // A date with a term and no festival: the term survives.
    expect(deriveAmbience('2026-12-07', 'zh-CN', settings, content).term).toBe('major-snow');
  });

  it('lets a festival outrank the solar term on the same day', () => {
    const out = deriveAmbience('2026-12-21', 'zh-CN', settings, content);
    expect(out.festival).toBe('dongzhi');
    expect(out.term).toBeNull();
    expect(out.motifs).toContain('dongzhi');
  });

  it('keeps a locale-specific festival table', () => {
    const out = deriveAmbience('2026-12-21', 'en-US', settings, content);
    expect(out.festival).toBeNull();
    expect(out.term).toBe('winter-solstice');
  });
});

it('chooses a complete ornament independently of festival overlays', () => {
  expect(at('2026-12-15').ornament).toBe('snow-globe');
  expect(
    new Set(['03', '06', '09', '12'].map((month) => at(`2026-${month}-15`).ornament)).size,
  ).toBe(4);
  expect(deriveAmbience('2026-12-15', 'zh-CN', { seasonalTheme: false }).ornament).toBeNull();
});
