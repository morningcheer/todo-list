import DeskPopover from './DeskPopover';
import { useState } from 'react';
import { addDays, mondayOf } from '../../domain/calendar';
import { copy } from '../i18n/zh-CN';

const labels = copy.workbench;
const months = Array.from({ length: 12 }, (_, index) => index + 1);
const firstDate = '0001-01-01';
const lastDate = '9999-12-31';

export function describeWeek(start: string): string {
  if (!start) return labels.noDate;
  const end = addDays(start, 6);
  return labels.weekRange(start, end.startsWith(start.slice(0, 4)) ? end.slice(5) : end);
}

function monthStart(year: number, month: number) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
}

function monthWeeks(year: number, month: number) {
  const first = monthStart(year, month);
  const next = month === 12 ? monthStart(year + 1, 1) : monthStart(year, month + 1);
  const last = year === 9999 && month === 12 ? lastDate : addDays(next, -1);
  const weeks: string[] = [];
  for (let start = mondayOf(first); start <= last; start = addDays(start, 7)) {
    weeks.push(start);
    if (start >= '9999-12-27') break;
  }
  return weeks;
}

export default function WeekPicker({
  label,
  value,
  today,
  onChange,
  clearable = false,
  compact = false,
}: {
  label: string;
  value: string;
  today: string;
  onChange: (value: string) => void;
  clearable?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="workbench-choice">
      <span>{label}</span>
      <DeskPopover
        label={label}
        panelLabel={labels.chooseWeek(label)}
        description={describeWeek(value)}
        caption={
          compact && value ? labels.shortWeek(value, addDays(value, 6)) : describeWeek(value)
        }
      >
        {(close) => (
          <WeekCalendar
            value={value}
            today={today}
            onChange={onChange}
            clearable={clearable}
            close={close}
          />
        )}
      </DeskPopover>
    </div>
  );
}

function WeekCalendar({
  value,
  today,
  onChange,
  clearable,
  close,
}: {
  value: string;
  today: string;
  onChange: (start: string) => void;
  clearable: boolean;
  close: () => void;
}) {
  const [year, setYear] = useState(() => String(Number((value || today).slice(0, 4))));
  const [month, setMonth] = useState(() => Number((value || today).slice(5, 7)));
  const numericYear = Number(year);
  const validYear = Number.isInteger(numericYear) && numericYear >= 1 && numericYear <= 9999;
  const weeks = validYear ? monthWeeks(numericYear, month) : [];

  function moveMonth(step: -1 | 1) {
    const start = monthStart(numericYear, month);
    if (start <= firstDate && step === -1) return;
    if (start === '9999-12-01' && step === 1) return;
    const next = addDays(start, step === 1 ? 32 : -1);
    setYear(String(Number(next.slice(0, 4))));
    setMonth(Number(next.slice(5, 7)));
  }

  function choose(start: string) {
    onChange(start);
    close();
  }

  return (
    <div className="workbench-calendar">
      <div className="workbench-week__navigation">
        <button
          type="button"
          aria-label={labels.previousMonth}
          disabled={!validYear || (numericYear === 1 && month === 1)}
          onClick={() => moveMonth(-1)}
        >
          ‹
        </button>
        <select
          value={month}
          aria-label={labels.month}
          onChange={(event) => setMonth(Number(event.currentTarget.value))}
        >
          {months.map((value) => (
            <option key={value} value={value}>
              {labels.monthOption(value)}
            </option>
          ))}
        </select>
        <input
          type="number"
          aria-label={labels.year}
          value={year}
          min={1}
          max={9999}
          onChange={(event) => setYear(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.preventDefault();
          }}
        />
        <button
          type="button"
          aria-label={labels.nextMonth}
          disabled={!validYear || (numericYear === 9999 && month === 12)}
          onClick={() => moveMonth(1)}
        >
          ›
        </button>
      </div>
      <div className="weekdays" aria-hidden="true">
        {copy.archive.weekdays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="workbench-week__options">
        {weeks.map((start) => (
          <button
            type="button"
            key={start}
            aria-label={describeWeek(start)}
            title={describeWeek(start)}
            aria-pressed={start === value}
            onClick={() => choose(start)}
          >
            {Array.from({ length: 7 }, (_, i) => {
              const day = addDays(start, i);
              if (i && day === addDays(start, i - 1)) return null;
              return (
                <span
                  key={day}
                  data-outside={Number(day.slice(5, 7)) !== month}
                  aria-current={day === today ? 'date' : undefined}
                >
                  {Number(day.slice(-2))}
                </span>
              );
            })}
          </button>
        ))}
      </div>
      <div className="workbench__actions">
        {clearable && (
          <button type="button" onClick={() => choose('')}>
            {labels.clearWeek}
          </button>
        )}
        <button type="button" onClick={close}>
          {labels.closePicker}
        </button>
      </div>
    </div>
  );
}
