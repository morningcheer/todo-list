import { addDays, daysBetween, mondayOf } from '../domain/calendar';
import type { Task } from '../domain/types';

export const deskRanges = {
  plan: ['thisWeek', 'nextWeek', 'backlog', 'custom', 'all'],
  due: ['today', 'thisWeek', 'nextWeek', 'overdue', 'custom', 'all'],
} as const;
export type DateBasis = keyof typeof deskRanges;
export type DeskRange = (typeof deskRanges)[DateBasis][number];
export type DeskFilter =
  | { basis: DateBasis; range: 'thisWeek' | 'nextWeek' | 'all' }
  | { basis: 'plan'; range: 'backlog' }
  | { basis: 'due'; range: 'overdue' | 'today' }
  | { basis: DateBasis; range: 'custom'; from: string; to: string };

type TaskSchedule = Pick<Task, 'categoryId' | 'plannedWeekStart' | 'dueOn'>;

export function matchesDeskFilter(
  task: TaskSchedule,
  filter: DeskFilter,
  categoryId: string | null,
  today: string,
): boolean {
  if (categoryId !== null && categoryId !== task.categoryId) return false;
  if (filter.range === 'all') return true;
  const start = filter.basis === 'plan' ? task.plannedWeekStart : task.dueOn;
  if (filter.range === 'backlog') return start === null;
  if (!start) return false;
  if (filter.range === 'today') return start === today;
  if (filter.range === 'overdue') return start < today;

  const week = filter.range === 'nextWeek' ? addDays(mondayOf(today), 7) : mondayOf(today);
  const from = filter.range === 'custom' ? filter.from : week;
  const to = filter.range === 'custom' ? filter.to : addDays(week, 6);
  const startWithinRange =
    !from || (filter.basis === 'plan' ? daysBetween(start, from) <= 6 : start >= from);
  return startWithinRange && (!to || start <= to);
}

export function taskDateSignals(task: TaskSchedule, today: string) {
  return {
    overdueDays: task.dueOn ? Math.max(0, daysBetween(task.dueOn, today)) : 0,
    slippedWeeks: task.plannedWeekStart
      ? Math.max(0, daysBetween(task.plannedWeekStart, mondayOf(today)) / 7)
      : 0,
  };
}
