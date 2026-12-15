import { usePickerPosition } from './use-picker-position';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export default function DeskPopover({
  label,
  description,
  panelLabel = label,
  disabled,
  onDismiss,
  caption,
  children,
}: {
  label: string;
  description?: string;
  panelLabel?: string;
  disabled?: boolean;
  onDismiss?: () => void;
  caption: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const id = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  usePickerPosition(open, button);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (event.target instanceof Node && !anchor.current?.contains(event.target)) {
        setOpen(false);
        onDismiss?.();
      }
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open, onDismiss]);

  function close() {
    setOpen(false);
    onDismiss?.();
    button.current?.focus();
  }

  return (
    <div
      className="desk-popover"
      ref={anchor}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <button
        type="button"
        className="desk-popover__trigger"
        ref={button}
        aria-label={label}
        aria-description={description}
        title={description}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        onClick={() => {
          if (open) close();
          else setOpen(true);
        }}
      >
        <span>{caption}</span>
        <span aria-hidden="true" className="desk-chevron" />
      </button>
      {open && (
        <div className="desk-popover__panel" role="group" aria-label={panelLabel} id={id}>
          {children(close)}
        </div>
      )}
    </div>
  );
}
