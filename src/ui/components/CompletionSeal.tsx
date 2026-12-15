import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { copy } from '../i18n/zh-CN';

export const sealHoldMilliseconds = 520;

export default function CompletionSeal({
  title,
  disabled,
  onComplete,
}: {
  title: string;
  disabled: boolean;
  onComplete: () => void;
}) {
  const hint = useId();
  const hold = useRef<{ pointerId: number; timer: number } | null>(null);
  const [holding, setHolding] = useState(false);

  function cancelHold() {
    if (!hold.current) return;
    window.clearTimeout(hold.current.timer);
    hold.current = null;
    setHolding(false);
  }

  useEffect(() => {
    window.addEventListener('blur', cancelHold);
    document.addEventListener('visibilitychange', cancelHold);
    return () => {
      window.removeEventListener('blur', cancelHold);
      document.removeEventListener('visibilitychange', cancelHold);
      if (hold.current) window.clearTimeout(hold.current.timer);
    };
  }, []);

  function beginHold(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || hold.current || disabled) return;
    const { pointerId, currentTarget } = event;
    currentTarget.setPointerCapture(pointerId);
    setHolding(true);
    hold.current = {
      pointerId,
      timer: window.setTimeout(() => {
        cancelHold();
        if (!currentTarget.disabled) onComplete();
      }, sealHoldMilliseconds),
    };
  }

  function moveHold(event: PointerEvent<HTMLButtonElement>) {
    if (hold.current?.pointerId !== event.pointerId) return;
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    if (
      event.clientX < left ||
      event.clientX > right ||
      event.clientY < top ||
      event.clientY > bottom
    )
      cancelHold();
  }

  function endHold(event: PointerEvent<HTMLButtonElement>) {
    if (hold.current?.pointerId === event.pointerId) cancelHold();
  }

  return (
    <button
      type="button"
      className="task-slip__seal"
      aria-label={copy.workbench.completeTask(title)}
      aria-describedby={hint}
      title={copy.workbench.completeHint}
      disabled={disabled}
      data-holding={holding}
      style={{ '--hold-duration': `${sealHoldMilliseconds}ms` } as CSSProperties}
      onPointerDown={beginHold}
      onPointerMove={moveHold}
      onPointerUp={endHold}
      onPointerCancel={endHold}
      onLostPointerCapture={endHold}
      onBlur={cancelHold}
      onClick={(event) => {
        if (event.detail === 0) {
          cancelHold();
          onComplete();
        }
      }}
    >
      <span className="task-slip__seal-mark" aria-hidden="true">
        ✓
      </span>
      <span aria-hidden="true">{copy.workbench.holdToComplete}</span>
      <span id={hint} hidden>
        {copy.workbench.completeHint}
      </span>
    </button>
  );
}
