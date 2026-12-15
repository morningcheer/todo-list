import { describe, expect, it } from 'vitest';
import type { Acquisition } from '../../src/domain/types';

describe('acquisition ledger', () => {
  it('is append-only data: a record carries its own source and seed', () => {
    const record: Acquisition = {
      id: '018f0000-0000-7000-8000-000000000000',
      entryId: 'entry-amethyst',
      taskId: 'task-1',
      acquiredAt: '2026-12-10T10:00:00+08:00',
      source: 'task',
      seed: 'a1b2c3',
      deviceId: 'mac-local',
    };
    expect(record.source).toBe('task');
    // The ledger never stores "how it looked"; that stays a projection.
    expect(Object.keys(record)).not.toContain('season');
  });
});
