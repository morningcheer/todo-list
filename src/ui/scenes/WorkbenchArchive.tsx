import { useRef, useState, type KeyboardEvent } from 'react';
import type { Category, Task } from '../../domain/types';
import { DayCalendar } from '../components/DeadlineField';
import DeskPopover from '../components/DeskPopover';
import { CategorySwatch } from '../components/CategoryLabel';
import { copy } from '../i18n/zh-CN';
import './workbench-archive.css';

const labels = copy.workbench;
const archive = copy.archive;

const millisecondsPerDay = 86_400_000;
const dayOffsets: Partial<Record<string, number>> = {
  ArrowUp: -1,
  ArrowDown: 1,
  ArrowLeft: -7,
  ArrowRight: 7,
};

type WorkbenchArchiveProps = {
  today: string;
  tasks: Task[];
  categories: Category[];
  saving: boolean;
  onRestore: (id: string) => void;
};

function firstOfYear(year: number) {
  return `${String(year).padStart(4, '0')}-01-01`;
}

function calendarDays(year: number) {
  const firstDay = Date.parse(`${firstOfYear(year)}T00:00:00Z`);
  const days = [];
  const firstWeekOffset = (new Date(firstDay).getUTCDay() + 6) % 7;

  // Use UTC as a date-only coordinate system so skipped or repeated local hours cannot shift cells.
  for (let index = 0; ; index += 1) {
    const day = new Date(firstDay + index * millisecondsPerDay);
    if (day.getUTCFullYear() !== year) break;
    const position = firstWeekOffset + index;
    days.push({
      date: day.toISOString().slice(0, 10),
      row: 2 + (position % 7),
      column: 2 + Math.floor(position / 7),
      firstOfMonth: day.getUTCDate() === 1,
      month: day.getUTCMonth() + 1,
    });
  }
  return days;
}

function intensity(count: number) {
  if (count <= 2) return count;
  if (count <= 4) return 3;
  return 4;
}

export default function WorkbenchArchive({
  today,
  tasks,
  categories,
  saving,
  onRestore,
}: WorkbenchArchiveProps) {
  const todayYear = Number(today.slice(0, 4));
  const [selection, setSelection] = useState({ year: todayYear, date: '' });
  const dayButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const tasksByDay = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.completedOn) continue;
    const records = tasksByDay.get(task.completedOn);
    if (records) records.push(task);
    else tasksByDay.set(task.completedOn, [task]);
  }
  const days = calendarDays(selection.year);
  const yearDays = days.filter((day) => tasksByDay.has(day.date)).reverse();
  const dates = selection.date ? [selection.date] : yearDays.map((day) => day.date);
  const yearTotal = yearDays.reduce(
    (total, day) => total + (tasksByDay.get(day.date)?.length ?? 0),
    0,
  );
  const focusDate =
    selection.date || (selection.year === todayYear ? today : firstOfYear(selection.year));
  function selectYear(year: number) {
    setSelection({ year, date: '' });
  }
  function selectDay(date: string) {
    setSelection({ year: Number(date.slice(0, 4)), date });
  }

  function focusDay(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offset = dayOffsets[event.key];
    const end = days.length - 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? end : index + (offset ?? 0);
    if (next === index && offset === undefined) return;
    event.preventDefault();
    dayButtons.current[Math.min(end, Math.max(0, next))]?.focus();
  }

  return (
    <div className="workbench-archive">
      <div className="workbench-archive__year">
        <button
          type="button"
          disabled={selection.year <= 1}
          onClick={() => selectYear(selection.year - 1)}
        >
          {archive.previousYear}
        </button>
        <h3 aria-live="polite">{archive.year(selection.year)}</h3>
        <button
          type="button"
          disabled={selection.year >= 9999}
          onClick={() => selectYear(selection.year + 1)}
        >
          {archive.nextYear}
        </button>
      </div>
      <div className="workbench-archive__calendar" role="group" aria-label={archive.calendar}>
        {archive.weekdays.map((day, index) => (
          <span key={day} aria-hidden="true" style={{ gridColumn: 1, gridRow: index + 2 }}>
            {day}
          </span>
        ))}
        {days
          .filter(({ firstOfMonth }) => firstOfMonth)
          .map(({ month, column }) => (
            <span key={month} aria-hidden="true" style={{ gridColumn: column, gridRow: 1 }}>
              {archive.month(month)}
            </span>
          ))}
        {days.map(({ date, row, column }, index) => {
          const count = tasksByDay.get(date)?.length ?? 0;
          const selected = date === selection.date;
          const description = archive.dayCount(date, count);
          return (
            <button
              key={date}
              type="button"
              className="workbench-archive__day"
              ref={(element) => {
                dayButtons.current[index] = element;
              }}
              style={{ gridRow: row, gridColumn: column }}
              aria-label={description}
              aria-pressed={selected}
              aria-current={date === today ? 'date' : undefined}
              title={description}
              data-intensity={intensity(count)}
              tabIndex={date === focusDate ? 0 : -1}
              onClick={() => selectDay(date)}
              onKeyDown={(event) => focusDay(event, index)}
            />
          );
        })}
      </div>
      <div className="archive-tools">
        <strong>{archive.total(yearTotal)}</strong>
        <div className="archive-legend">
          {archive.fewer}
          {[0, 1, 2, 3, 4].map((level) => (
            <i
              aria-hidden="true"
              key={level}
              className="workbench-archive__day"
              data-intensity={level}
            />
          ))}
          {archive.more}
        </div>
        <DeskPopover
          label={labels.completedOn}
          description={selection.date || archive.records}
          caption={selection.date || archive.chooseDay}
        >
          {(close) => (
            <DayCalendar
              today={today}
              label={labels.completedOn}
              clearable={false}
              initialDate={focusDate}
              value={selection.date}
              onSelect={(date) => {
                selectDay(date);
                close();
              }}
            />
          )}
        </DeskPopover>
        <button type="button" disabled={!selection.date} onClick={() => selectYear(selection.year)}>
          {archive.fullYear}
        </button>
      </div>
      <div
        key={selection.year + '-' + selection.date}
        className="archive-scroll"
        role="region"
        aria-label={selection.date || archive.records}
        tabIndex={0}
      >
        {!dates.length && <p>{tasksByDay.size ? archive.emptyYear : labels.emptyArchive}</p>}
        {dates.map((date) => {
          const records = (tasksByDay.get(date) ?? [])
            .slice()
            .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
          return (
            <section key={date}>
              <h3>{archive.dayCount(date, records.length)}</h3>
              {!records.length && <p>{archive.emptyDay}</p>}
              <ul className="workbench__records">
                {records.map((task) => {
                  const category = categories.find(({ id }) => id === task.categoryId);
                  return (
                    <li key={task.id}>
                      <div className="workbench-archive__record">
                        <h4>
                          {category && (
                            <span title={category.name} className="workbench-archive__category">
                              <CategorySwatch colour={category.colour} />
                            </span>
                          )}
                          {task.title}
                        </h4>
                        {category && (
                          <p className="workbench-archive__category-name">{category.name}</p>
                        )}
                        {task.notes && <p>{task.notes}</p>}
                      </div>
                      <button type="button" disabled={saving} onClick={() => onRestore(task.id)}>
                        {labels.restore}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
