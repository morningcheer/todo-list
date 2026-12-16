import { useId } from 'react';
import { copy } from '../i18n/zh-CN';
import type { DeskLayout } from './desk-surface';
import './archive-tray.css';

const paperLimit = 5;

export default function ArchiveTray({
  desk,
  count,
  received,
  onOpen,
}: {
  desk: DeskLayout;
  count: number;
  received: boolean;
  onOpen: () => void;
}) {
  const countId = useId();

  return (
    <button
      type="button"
      className="archive-tray"
      style={desk.reservations.tray}
      data-received={received}
      aria-label={copy.workbench.archive}
      aria-describedby={countId}
      onClick={onOpen}
    >
      <span className="archive-tray__stack" aria-hidden="true">
        {Array.from({ length: Math.min(count, paperLimit) }, (_, index) => (
          <span className="archive-tray__sheet" key={index} />
        ))}
      </span>
      <span className="archive-tray__label">
        {copy.workbench.archive} · {count}
        <span className="workbench__sr-only" id={countId}>
          {copy.workbench.completedToday(count)}
        </span>
      </span>
    </button>
  );
}
