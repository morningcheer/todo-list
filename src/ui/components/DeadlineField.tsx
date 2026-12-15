import { useState } from 'react';
import { addDays, mondayOf } from '../../domain/calendar';
import { copy } from '../i18n/zh-CN';
import DeskPopover from './DeskPopover';

const labels = copy.workbench;

export function DayCalendar({
  value,
  today,
  initialDate = today,
  label,
  clearable,
  onSelect,
}: {
  value: string;
  today: string;
  initialDate?: string;
  label: string;
  clearable: boolean;
  onSelect: (value: string) => void;
}) {
  const [month, setMonth] = useState((value || initialDate).slice(0, 7));
  const start = mondayOf(month + '-01');
  const days = [...new Set(Array.from({ length: 42 }, (_, index) => addDays(start, index)))];

  function move(offset: -1 | 1) {
    setMonth(addDays(month + '-01', offset === -1 ? -1 : 32).slice(0, 7));
  }

  return (
    <div className="workbench-calendar">
      <div className="workbench-week__navigation">
        <button
          type="button"
          aria-label={labels.previousMonth}
          disabled={month === '0001-01'}
          onClick={() => move(-1)}
        >
          ‹
        </button>
        <strong aria-live="polite">
          {labels.monthAndYear(Number(month.slice(0, 4)), Number(month.slice(5)))}
        </strong>
        <button
          type="button"
          aria-label={labels.nextMonth}
          disabled={month === '9999-12'}
          onClick={() => move(1)}
        >
          ›
        </button>
      </div>
      <div className="workbench-calendar__days">
        {copy.archive.weekdays.map((day) => (
          <span key={day} aria-hidden="true">
            {day}
          </span>
        ))}
        {days.map((day) => (
          <button
            key={day}
            type="button"
            aria-label={day}
            aria-current={day === today ? 'date' : undefined}
            aria-pressed={day === value}
            data-outside={!day.startsWith(month)}
            onClick={() => onSelect(day)}
          >
            {Number(day.slice(-2))}
          </button>
        ))}
      </div>
      <input
        type="date"
        min="0001-01-01"
        max="9999-12-31"
        aria-label={label}
        value={value}
        onChange={(event) => {
          if (event.currentTarget.value && event.currentTarget.validity.valid)
            onSelect(event.currentTarget.value);
        }}
      />
      {clearable && value && (
        <button type="button" onClick={() => onSelect('')}>
          {labels.clearDeadline}
        </button>
      )}
    </div>
  );
}

export default function DeadlineField({
  value,
  onChange,
  today,
  label = labels.deadline,
  clearable = false,
  compact = false,
}: {
  value: string;
  onChange: (value: string) => void;
  today: string;
  label?: string;
  clearable?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="workbench-choice workbench-deadline">
      <span>{label}</span>
      <DeskPopover
        label={label}
        description={value || labels.noDate}
        caption={(compact ? labels.shortDay(value) : value) || labels.noDate}
      >
        {(close) => (
          <DayCalendar
            value={value}
            today={today}
            label={label}
            clearable={clearable}
            onSelect={(day) => {
              onChange(day);
              close();
            }}
          />
        )}
      </DeskPopover>
    </div>
  );
}
