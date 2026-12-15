// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CompletionSeal from '../../../src/ui/components/CompletionSeal';
import { copy } from '../../../src/ui/i18n/zh-CN';

const title = 'Pack the notebooks';
const primary = { pointerId: 1, isPrimary: true, clientX: 10, clientY: 10, button: 0 };

function renderSeal(onComplete: () => void) {
  const mounted = render(<CompletionSeal title={title} disabled={false} onComplete={onComplete} />);
  const seal = screen.getByRole('button', { name: copy.workbench.completeTask(title) });
  // jsdom has no rendered box or pointer capture for the native button.
  Object.defineProperty(seal, 'setPointerCapture', { value: () => undefined });
  vi.spyOn(seal, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 40, 40));
  return { seal, ...mounted };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('cancels the hold when the pointer leaves the seal or the window loses focus', () => {
  vi.useFakeTimers();
  const onComplete = vi.fn();
  const { seal } = renderSeal(onComplete);
  fireEvent.pointerDown(seal, primary);
  fireEvent.pointerMove(seal, { ...primary, clientX: 20 });
  fireEvent.pointerMove(seal, { ...primary, clientX: 41 });
  fireEvent.pointerUp(seal, primary);
  fireEvent.click(seal, { detail: 1 });
  act(() => vi.advanceTimersByTime(600));
  expect(onComplete).not.toHaveBeenCalled();

  fireEvent.pointerDown(seal, primary);
  fireEvent.blur(window);
  act(() => vi.advanceTimersByTime(600));
  expect(onComplete).not.toHaveBeenCalled();
});

it('only completes once when a primary pointer holds the seal through its threshold', () => {
  vi.useFakeTimers();
  const onComplete = vi.fn();
  const { seal } = renderSeal(onComplete);
  fireEvent.pointerDown(seal, { ...primary, button: 2 });
  fireEvent.pointerDown(seal, { ...primary, isPrimary: false, pointerId: 2 });
  act(() => vi.advanceTimersByTime(600));
  expect(onComplete).not.toHaveBeenCalled();

  fireEvent.pointerDown(seal, primary);
  act(() => vi.advanceTimersByTime(350));
  expect(onComplete).not.toHaveBeenCalled();
  fireEvent.pointerUp(seal, { ...primary, pointerId: 2 });
  fireEvent.pointerDown(seal, primary);
  act(() => vi.advanceTimersByTime(250));
  fireEvent.pointerUp(seal, primary);
  fireEvent.click(seal, { detail: 1 });
  act(() => vi.advanceTimersByTime(600));
  expect(onComplete).toHaveBeenCalledTimes(1);
});

it('cancels a pending hold if the seal becomes disabled or leaves the desk', () => {
  vi.useFakeTimers();
  const onComplete = vi.fn();
  const { seal, rerender, unmount } = renderSeal(onComplete);
  fireEvent.pointerDown(seal, primary);
  rerender(<CompletionSeal title={title} disabled onComplete={onComplete} />);
  act(() => vi.advanceTimersByTime(600));
  expect(onComplete).not.toHaveBeenCalled();

  rerender(<CompletionSeal title={title} disabled={false} onComplete={onComplete} />);
  fireEvent.pointerDown(seal, primary);
  unmount();
  act(() => vi.advanceTimersByTime(600));
  expect(onComplete).not.toHaveBeenCalled();
});
