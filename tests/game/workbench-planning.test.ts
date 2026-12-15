import { expect, it } from 'vitest';
import { fixedClock } from '../../src/game/clock';
import { matchesDeskFilter, taskDateSignals } from '../../src/game/workbench-planning';

it('uses inclusive local calendar boundaries and distinguishes planning and deadlines', () => {
  const today = fixedClock('2027-01-02').today();
  const task = { categoryId: 'work', plannedWeekStart: '2026-12-28', dueOn: '2027-01-04' };
  expect(matchesDeskFilter(task, { basis: 'plan', range: 'thisWeek' }, 'work', today)).toBe(true);
  expect(matchesDeskFilter(task, { basis: 'due', range: 'thisWeek' }, 'work', today)).toBe(false);
  expect(matchesDeskFilter(task, { basis: 'due', range: 'nextWeek' }, 'work', today)).toBe(true);
  expect(matchesDeskFilter(task, { basis: 'due', range: 'nextWeek' }, 'study', today)).toBe(false);
  expect(
    matchesDeskFilter(
      task,
      { basis: 'plan', range: 'custom', from: '2027-01-03', to: '2027-01-10' },
      null,
      today,
    ),
  ).toBe(true);
  expect(
    matchesDeskFilter(
      task,
      { basis: 'due', range: 'custom', from: '2027-01-04', to: '2027-01-04' },
      null,
      today,
    ),
  ).toBe(true);
  expect(
    matchesDeskFilter(
      { ...task, plannedWeekStart: null },
      { basis: 'plan', range: 'backlog' },
      null,
      today,
    ),
  ).toBe(true);
});

it('keeps elapsed days and slipped weeks distinct across a year boundary', () => {
  const task = { categoryId: 'work', plannedWeekStart: '2026-12-21', dueOn: '2027-01-02' };
  const today = fixedClock('2027-01-04').today();
  expect(matchesDeskFilter(task, { basis: 'due', range: 'overdue' }, null, today)).toBe(true);
  expect(matchesDeskFilter(task, { basis: 'due', range: 'today' }, null, today)).toBe(false);
  expect(taskDateSignals(task, today)).toEqual({ overdueDays: 2, slippedWeeks: 2 });
  expect(taskDateSignals(task, task.dueOn)).toEqual({ overdueDays: 0, slippedWeeks: 1 });
});
