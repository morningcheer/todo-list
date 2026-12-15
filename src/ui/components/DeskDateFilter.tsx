import { useState } from 'react';
import { addDays, mondayOf } from '../../domain/calendar';
import {
  deskRanges,
  type DateBasis,
  type DeskFilter,
  type DeskRange,
} from '../../game/workbench-planning';
import { copy } from '../i18n/zh-CN';
import DeskPopover from './DeskPopover';
import DeadlineField from './DeadlineField';
import WeekPicker from './WeekPicker';

const labels = copy.workbench;

function preset(basis: DateBasis, range: Exclude<DeskRange, 'custom'>): DeskFilter {
  if (range === 'backlog') return { basis: 'plan', range };
  if (range === 'today' || range === 'overdue') return { basis: 'due', range };
  return { basis, range };
}

export default function DeskDateFilter({
  filter,
  today,
  onChange,
}: {
  filter: DeskFilter;
  today: string;
  onChange: (filter: DeskFilter) => void;
}) {
  const [pendingBasis, setPendingBasis] = useState<DateBasis | null>(null);
  const basis = pendingBasis ?? filter.basis;
  const [draft, setDraft] = useState<{ from: string; to: string } | null>(null);
  const basisLabel = filter.basis === 'plan' ? labels.plannedWeek : labels.deadline;
  const end = filter.range === 'custom' && filter.basis === 'plan' ? addDays(filter.to, 6) : null;
  const caption = labels.dateCaption(
    basisLabel,
    filter.range === 'custom'
      ? labels.shortWeek(filter.from, end ?? filter.to)
      : labels.dateRanges[filter.range],
  );
  const description =
    filter.range === 'custom'
      ? labels.dateCaption(basisLabel, labels.weekRange(filter.from, end ?? filter.to))
      : caption;

  return (
    <div className="workbench__date-filters">
      <DeskPopover
        label={labels.dateRange}
        onDismiss={() => {
          setDraft(null);
          setPendingBasis(null);
        }}
        caption={caption}
        description={description}
      >
        {(close) => (
          <>
            <div className="workbench__basis" role="group" aria-label={labels.dateBasis}>
              {(['plan', 'due'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={value === basis}
                  onClick={() => {
                    if (value === basis) return;
                    setDraft(null);
                    setPendingBasis(value);
                  }}
                >
                  {value === 'plan' ? labels.plannedWeek : labels.deadline}
                </button>
              ))}
            </div>
            <div className="workbench__date-options">
              {deskRanges[basis].map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={
                    draft ? option === 'custom' : filter.basis === basis && filter.range === option
                  }
                  onClick={() => {
                    if (option !== 'custom') {
                      onChange(preset(basis, option));
                      setDraft(null);
                      close();
                      return;
                    }
                    const from = mondayOf(today);
                    setDraft(
                      filter.basis === basis && filter.range === 'custom'
                        ? { from: filter.from, to: filter.to }
                        : { from, to: basis === 'plan' ? from : addDays(from, 6) },
                    );
                  }}
                >
                  {labels.dateRanges[option]}
                </button>
              ))}
            </div>
            {draft && (
              <div className="workbench__range">
                {(['from', 'to'] as const).map((boundary) => {
                  const setBoundary = (value: string) => {
                    const next = { ...draft, [boundary]: value };
                    if (next.from && next.to && next.from > next.to)
                      next[boundary === 'from' ? 'to' : 'from'] = value;
                    setDraft(next);
                  };
                  return basis === 'plan' ? (
                    <WeekPicker
                      key={boundary}
                      today={today}
                      label={boundary === 'from' ? labels.firstWeek : labels.lastWeek}
                      value={draft[boundary]}
                      onChange={setBoundary}
                    />
                  ) : (
                    <DeadlineField
                      key={boundary}
                      today={today}
                      label={boundary === 'from' ? labels.fromDate : labels.toDate}
                      value={draft[boundary]}
                      onChange={setBoundary}
                    />
                  );
                })}
                <button
                  type="button"
                  className="workbench__apply"
                  disabled={!draft.from || !draft.to}
                  onClick={() => {
                    onChange({ basis, range: 'custom', ...draft });
                    setDraft(null);
                    close();
                  }}
                >
                  {labels.applyDateRange}
                </button>
              </div>
            )}
          </>
        )}
      </DeskPopover>
    </div>
  );
}
