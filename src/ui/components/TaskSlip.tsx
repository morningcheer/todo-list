import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import type { DeskPlacement, DeskPoint } from '../../domain/desk-placement';
import type { Category, Task } from '../../domain/types';
import { taskDateSignals } from '../../game/workbench-planning';
import { copy } from '../i18n/zh-CN';
import CategoryLabel from './CategoryLabel';
import CompletionSeal, { sealHoldMilliseconds } from './CompletionSeal';
import {
  boundSlip,
  constrainSlip,
  deskSurface,
  fitsDesk,
  slipPosition,
  slipSize,
  trayLanding,
} from './desk-surface';

const labels = copy.workbench;
const dragThreshold = 6;

type Drag = {
  pointerId: number;
  clientX: number;
  clientY: number;
  origin: DeskPoint;
  scale: DeskPoint;
  point: DeskPoint | null;
  frame: number | null;
};

export default function TaskSlip({
  task,
  category,
  today,
  placement,
  frontLayer,
  saving,
  filing,
  arriving,
  onOpen,
  onComplete,
  onMove,
}: {
  task: Task;
  category?: Category;
  today: string;
  placement: DeskPlacement;
  frontLayer: number;
  saving: boolean;
  filing: boolean;
  arriving: boolean;
  onOpen: (button: HTMLButtonElement) => void;
  onComplete: () => void;
  onMove: (point: DeskPoint) => Promise<void>;
}) {
  const metadataId = useId();
  const slip = useRef<HTMLLIElement>(null);
  const interaction = useRef<Drag | null>(null);
  const pendingMove = useRef<DeskPoint | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [placing, setPlacing] = useState(false);
  const point = slipPosition(placement);
  const { overdueDays, slippedWeeks } = taskDateSignals(task, today);
  const due =
    overdueDays > 0
      ? labels.late(overdueDays)
      : task.dueOn === today
        ? labels.dueToday
        : task.dueOn
          ? labels.dueDate(task.dueOn)
          : null;

  const priority =
    task.priority !== 'normal' ? labels.priorityCue(labels.priorities[task.priority]) : null;
  const delay = slippedWeeks > 0 ? labels.slipped(slippedWeeks) : null;
  const description = [task.title, category?.name, due, priority, delay]
    .filter(Boolean)
    .join(' · ');

  function paintOffset(origin: DeskPoint, destination: DeskPoint) {
    const style = slip.current?.style;
    style?.setProperty('--drag-x', `${destination.x - origin.x}px`);
    style?.setProperty('--drag-y', `${destination.y - origin.y}px`);
  }

  function clearOffset() {
    slip.current?.style.removeProperty('--drag-x');
    slip.current?.style.removeProperty('--drag-y');
  }

  useLayoutEffect(() => {
    if (interaction.current) return;
    if (placing && pendingMove.current) {
      paintOffset({ x: point.x, y: point.y }, pendingMove.current);
    } else {
      clearOffset();
    }
  }, [placing, point.x, point.y]);

  useEffect(
    () => () => {
      const frame = interaction.current?.frame;
      if (frame != null) window.cancelAnimationFrame(frame);
    },
    [],
  );

  function beginDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || placing || interaction.current) return;
    const plane = event.currentTarget.closest('.workbench__desk')?.getBoundingClientRect();
    interaction.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      origin: point,
      scale: {
        x: plane?.width ? plane.width / deskSurface.width : 1,
        y: plane?.height ? plane.height / deskSurface.height : 1,
      },
      point: null,
      frame: null,
    };
    suppressClick.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const drag = interaction.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.clientX;
    const dy = event.clientY - drag.clientY;
    if (!drag.point && Math.hypot(dx, dy) < dragThreshold) return;
    if (!drag.point) {
      suppressClick.current = true;
      setDragging(true);
    }
    drag.point = boundSlip({
      x: drag.origin.x + dx / drag.scale.x,
      y: drag.origin.y + dy / drag.scale.y,
    });
    if (drag.frame !== null) return;
    drag.frame = window.requestAnimationFrame(() => {
      drag.frame = null;
      if (interaction.current === drag && drag.point) paintOffset(drag.origin, drag.point);
    });
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    const drag = interaction.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    interaction.current = null;
    if (drag.frame !== null) window.cancelAnimationFrame(drag.frame);
    if (!drag.point) return;
    setDragging(false);
    const destination = constrainSlip(drag.point);
    if (!fitsDesk(destination)) {
      clearOffset();
      return;
    }
    paintOffset(drag.origin, destination);
    pendingMove.current = destination;
    setPlacing(true);
    void onMove(destination).finally(() => {
      pendingMove.current = null;
      setPlacing(false);
    });
  }

  function cancelDrag(event: PointerEvent<HTMLButtonElement>) {
    const drag = interaction.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    interaction.current = null;
    if (drag.frame !== null) window.cancelAnimationFrame(drag.frame);
    clearOffset();
    setDragging(false);
  }

  return (
    <li
      className="task-slip"
      ref={slip}
      data-dragging={dragging || placing}
      data-arriving={arriving}
      data-filing={filing}
      aria-hidden={filing || undefined}
      inert={filing || undefined}
      style={
        {
          left: point.x,
          top: point.y,
          width: slipSize.width,
          height: slipSize.height,
          '--tray-dx': `${trayLanding.x - point.x - slipSize.width / 2}px`,
          '--tray-dy': `${trayLanding.y - point.y - slipSize.height / 2}px`,
          '--clip-colour': category?.colour,
          '--slip-tilt': `${[-1.7, 0.9, -0.6, 1.4][placement.slot % 4]}deg`,
          '--hold-duration': `${sealHoldMilliseconds}ms`,
          zIndex: filing || dragging || placing ? frontLayer + 1 : placement.layer,
        } as CSSProperties
      }
    >
      <span aria-hidden="true" className="task-slip__paper" />
      <button
        type="button"
        className="task-slip__body"
        id={'slip-' + task.id}
        aria-label={task.title}
        title={description}
        aria-describedby={metadataId}
        disabled={saving}
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={cancelDrag}
        onClick={(event) => {
          if (!suppressClick.current || event.detail === 0) onOpen(event.currentTarget);
        }}
      >
        <strong>{task.title}</strong>
        <span className="task-slip__metadata" id={metadataId}>
          {category && <CategoryLabel category={category} />}
          {due && <span data-overdue={overdueDays > 0}>{due}</span>}
          {priority && <span data-priority={task.priority}>{priority}</span>}
          {delay && <span>{delay}</span>}
        </span>
      </button>
      {filing && <span className="task-slip__stamp">{labels.complete}</span>}
      <CompletionSeal
        title={task.title}
        disabled={saving || dragging || placing}
        onComplete={onComplete}
      />
    </li>
  );
}
