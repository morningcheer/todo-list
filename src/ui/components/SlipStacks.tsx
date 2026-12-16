import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DeskPlacement, DeskPoint } from '../../domain/desk-placement';
import type { Category, Task } from '../../domain/types';
import { copy } from '../i18n/zh-CN';
import { type DeskLayout, slipPosition, slipSize } from './desk-surface';

const labels = copy.workbench;
type Member = { task: Task; point: DeskPoint; layer: number };
const pageSize = 5;

function stacksFor(tasks: Task[], positions: Map<string, DeskPlacement>, desk: DeskLayout) {
  const rest = new Set<Member>();
  for (const task of tasks) {
    const placement = positions.get(task.id);
    if (placement) rest.add({ task, point: slipPosition(placement, desk), layer: placement.layer });
  }
  const stacks: Member[][] = [];
  for (const first of rest) {
    rest.delete(first);
    const group = [first];
    // Include indirect overlaps so that a slip belongs to exactly one stack.
    for (const { point } of group) {
      for (const candidate of rest) {
        if (
          Math.abs(point.x - candidate.point.x) < slipSize.width * 0.94 &&
          Math.abs(point.y - candidate.point.y) < slipSize.height * 0.9
        ) {
          group.push(candidate);
          rest.delete(candidate);
        }
      }
    }
    if (group.length > 1) stacks.push(group.sort((a, b) => b.layer - a.layer));
  }
  return stacks;
}

export default function SlipStacks({
  desk,
  children,
  categories,
  tasks,
  positions,
  frontLayer,
  onRaise,
}: {
  desk: DeskLayout;
  children: (fanned: ReadonlySet<string>) => ReactNode;
  categories: Category[];
  tasks: Task[];
  positions: Map<string, DeskPlacement>;
  frontLayer: number;
  onRaise: (id: string, point: DeskPoint) => Promise<void>;
}) {
  const [open, setOpen] = useState<Member[] | null>(null);
  const [offset, setOffset] = useState(0);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const fan = useRef<HTMLDivElement>(null);
  const stacks = useMemo(() => stacksFor(tasks, positions, desk), [tasks, positions, desk]);
  const group = open && stacks.includes(open) ? open : null;
  const origin = group?.[0]?.point;
  const page = group?.slice(offset, offset + pageSize) ?? [];
  function close() {
    setOpen(null);
    trigger.current?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    if (open) fan.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [open, offset]);
  return (
    <>
      {children(new Set(group?.map(({ task }) => task.id)))}
      {stacks.map((stack) => {
        const top = stack[0]!;
        return (
          <button
            key={top.task.id}
            type="button"
            className="stack-pin"
            aria-expanded={group === stack}
            aria-label={labels.openStack(top.task.title, stack.length)}
            style={{ left: top.point.x + 155, top: top.point.y - 9, zIndex: frontLayer + 1 }}
            onClick={(event) => {
              trigger.current = event.currentTarget;
              setOffset(0);
              setOpen(stack);
            }}
          >
            {labels.stackCount(stack.length)}
          </button>
        );
      })}
      {origin && group && (
        <div
          className="stack-cover"
          style={{ zIndex: frontLayer + 2 }}
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') close();
          }}
        >
          <div
            className="stack-fan"
            ref={fan}
            role="group"
            aria-label={labels.stackCount(group.length)}
            onBlur={(event) => {
              if (
                event.relatedTarget instanceof Node &&
                !event.currentTarget.contains(event.relatedTarget)
              )
                setOpen(null);
            }}
            style={{
              left: origin.x,
              top: Math.max(
                12,
                Math.min(origin.y - (page.length - 1) * 48, desk.height - 98 * page.length - 64),
              ),
            }}
          >
            {page.map(({ task, point }, index) => (
              <button
                type="button"
                className="stack-choice"
                title={task.title}
                key={task.id}
                aria-label={labels.raiseSlip(task.title)}
                style={{
                  transform: `translateX(${(origin.x > desk.width / 2 ? -1 : 1) * Math.sin((Math.PI * (index + 1)) / (page.length + 1)) * 36}px) rotate(${(index - (page.length - 1) / 2) * 2.5}deg)`,
                }}
                onClick={async () => {
                  setOpen(null);
                  const saved = positions.get(task.id);
                  await onRaise(
                    task.id,
                    saved && saved.x !== null && saved.y !== null
                      ? { x: saved.x, y: saved.y }
                      : point,
                  );
                  document.getElementById('slip-' + task.id)?.focus({ preventScroll: true });
                }}
              >
                <i
                  aria-hidden="true"
                  style={{
                    backgroundColor: categories.find((c) => c.id === task.categoryId)?.colour,
                  }}
                />
                <strong>{task.title}</strong>
              </button>
            ))}
            <div className="workbench__actions">
              <button type="button" onClick={close}>
                {labels.closeStack}
              </button>
              {group.length > pageSize && (
                <button
                  type="button"
                  onClick={() =>
                    setOffset(offset + pageSize >= group.length ? 0 : offset + pageSize)
                  }
                >
                  {labels.nextStack}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
