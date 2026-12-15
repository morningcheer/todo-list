import { useLayoutEffect, type RefObject } from 'react';

/** Place a picker against the trigger while keeping its final actions inside the window. */
export function usePickerPosition(open: boolean, trigger: RefObject<HTMLButtonElement | null>) {
  useLayoutEffect(() => {
    const button = trigger.current;
    const panel = button?.nextElementSibling;
    if (!open || !button || !(panel instanceof HTMLElement)) return;
    function position(anchor: HTMLButtonElement, popup: HTMLElement) {
      const edge = 10;
      const { left, right, top, bottom } = anchor.getBoundingClientRect();
      const { width, height } = popup.getBoundingClientRect();
      const below = bottom + 5;
      const above = top - height - 5;
      const y =
        below + height <= window.innerHeight - edge
          ? below
          : above >= edge
            ? above
            : window.innerHeight - edge - height;
      const x = left + width <= window.innerWidth - edge ? left : right - width;
      popup.style.left = Math.max(edge, Math.min(x, window.innerWidth - edge - width)) + 'px';
      popup.style.top = Math.max(edge, y) + 'px';
    }
    const update = () => position(button, panel);
    update();
    const initial =
      panel.querySelector<HTMLElement>('button[aria-pressed="true"],button[aria-current="date"]') ??
      panel.querySelector<HTMLElement>('button:enabled');
    initial?.focus({ preventScroll: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(panel);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [open, trigger]);
}
