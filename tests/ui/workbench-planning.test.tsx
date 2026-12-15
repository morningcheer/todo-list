// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { fixedClock } from '../../src/game/clock';
import App from '../../src/ui/App';
import { copy } from '../../src/ui/i18n/zh-CN';

const labels = copy.workbench;
const clock = fixedClock('2026-12-11');

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('carries visible defaults into a late, high-priority task and confirms its capture off the desk', async () => {
  render(<App clock={clock} />);
  const input = await screen.findByRole('textbox', { name: labels.captureTitle });
  expect(document.activeElement).toBe(input);

  const defaults = screen.getByRole('group', { name: labels.captureDefaults });
  fireEvent.click(within(defaults).getByRole('button', { name: labels.priority }));
  fireEvent.click(within(defaults).getByRole('button', { name: labels.priorities.high }));
  fireEvent.click(within(defaults).getByRole('button', { name: labels.deadline }));
  fireEvent.change(
    within(defaults).getByRole('group', { name: labels.deadline }).querySelector('input')!,
    {
      target: { value: '2026-12-08' },
    },
  );
  fireEvent.click(within(defaults).getByRole('button', { name: labels.plannedWeek }));
  fireEvent.click(screen.getByRole('button', { name: labels.clearWeek }));
  fireEvent.click(screen.getByRole('button', { name: labels.seed.study }));
  fireEvent.change(input, { target: { value: 'Send the itinerary' } });
  fireEvent.click(screen.getByRole('button', { name: labels.capture }));

  expect(await screen.findByText(labels.capturedOutside('Send the itinerary'))).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Send the itinerary' })).toBeNull();
  expect(document.activeElement).toBe(input);
  fireEvent.click(screen.getByRole('button', { name: labels.dateRange }));
  fireEvent.click(
    within(screen.getByRole('group', { name: labels.dateBasis })).getByRole('button', {
      name: labels.deadline,
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: labels.dateRanges.overdue }));
  expect(screen.queryByRole('button', { name: 'Send the itinerary' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: labels.seed.work }));
  expect(await screen.findByRole('button', { name: 'Send the itinerary' })).toBeTruthy();
  expect(screen.getByText(labels.priorityCue(labels.priorities.high))).toBeTruthy();
  expect(screen.getByText(labels.late(3))).toBeTruthy();
  expect(within(defaults).getByRole('button', { name: labels.priority }).textContent).toBe(
    labels.priorities.high,
  );
});

it('can select the last supported whole week from backlog and filter it by both week boundaries', async () => {
  render(<App clock={clock} />);
  const input = await screen.findByRole('textbox', { name: labels.captureTitle });
  const defaults = screen.getByRole('group', { name: labels.captureDefaults });
  fireEvent.click(within(defaults).getByRole('button', { name: labels.plannedWeek }));
  fireEvent.click(screen.getByRole('button', { name: labels.clearWeek }));
  fireEvent.change(input, { target: { value: 'Keep for later' } });
  fireEvent.click(screen.getByRole('button', { name: labels.capture }));
  await screen.findByText(labels.capturedOutside('Keep for later'));
  fireEvent.click(screen.getByRole('button', { name: labels.dateRange }));
  fireEvent.click(screen.getByRole('button', { name: labels.dateRanges.backlog }));
  fireEvent.click(await screen.findByRole('button', { name: 'Keep for later' }));
  const lastWeek = labels.weekRange('9999-12-27', '12-31');

  function selectLastWeek(opener: HTMLElement) {
    fireEvent.click(opener);
    fireEvent.change(screen.getByLabelText(labels.year), { target: { value: '9999' } });
    fireEvent.change(screen.getByLabelText(labels.month), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: lastWeek }));
  }

  const editor = within(screen.getByRole('region', { name: labels.editTask }));
  selectLastWeek(editor.getByRole('button', { name: labels.plannedWeek }));
  fireEvent.click(editor.getByRole('button', { name: labels.save }));
  await screen.findByText(labels.visibleCount(0));
  fireEvent.click(screen.getByRole('button', { name: labels.dateRange }));
  fireEvent.click(screen.getByRole('button', { name: labels.dateRanges.custom }));
  selectLastWeek(screen.getByRole('button', { name: labels.firstWeek }));
  expect(screen.getByRole('button', { name: labels.lastWeek }).textContent).toBe(lastWeek);
  fireEvent.click(screen.getByRole('button', { name: labels.applyDateRange }));
  expect(await screen.findByRole('button', { name: 'Keep for later' })).toBeTruthy();
});

async function captureSlip(title: string) {
  const input = await screen.findByRole('textbox', { name: labels.captureTitle });
  fireEvent.change(input, { target: { value: title } });
  fireEvent.click(screen.getByRole('button', { name: labels.capture }));
  const body = await screen.findByRole('button', { name: title });
  Object.defineProperty(body, 'setPointerCapture', { value: vi.fn() });
  const slip = body.closest('li')!;
  return { body, slip };
}

function point(clientX: number, clientY: number, pointerId = 1) {
  return { clientX, clientY, pointerId, button: 0, isPrimary: pointerId === 1 };
}

it('cancels a lost pointer, rejects a reserved-area drop, and keeps the editor closed', async () => {
  render(<App clock={clock} />);
  const { body, slip } = await captureSlip('Draft the programme');
  const origin = slip.style.left;

  fireEvent.pointerDown(body, point(70, 120, 2));
  fireEvent.pointerMove(body, point(170, 220, 2));
  expect(slip.style.left).toBe(origin);

  fireEvent.pointerDown(body, point(70, 120));
  fireEvent.pointerMove(body, point(72, 120));
  fireEvent.pointerMove(body, point(170, 220, 2));
  expect(slip.style.left).toBe(origin);
  fireEvent.pointerMove(body, point(170, 220));
  await waitFor(() => expect(slip.style.getPropertyValue('--drag-x')).toBe('100px'));
  expect(slip.style.left).toBe(origin);

  fireEvent.lostPointerCapture(body, point(170, 220, 2));
  expect(slip.style.getPropertyValue('--drag-x')).toBe('100px');
  fireEvent.lostPointerCapture(body, point(170, 220));
  expect(slip.style.getPropertyValue('--drag-x')).toBe('');
  expect(slip.style.left).toBe(origin);

  fireEvent.pointerDown(body, point(70, 120));
  fireEvent.pointerMove(body, point(860, 490));
  await waitFor(() => expect(slip.style.getPropertyValue('--drag-x')).toBe('786px'));
  expect(slip.style.left).toBe(origin);
  fireEvent.pointerUp(body, point(860, 490));
  fireEvent.click(body, { detail: 1 });
  expect(slip.style.left).toBe(origin);
  expect(screen.queryByRole('region', { name: labels.editTask })).toBeNull();
});

it('saves a clamped position and accepts keyboard activation after the drag', async () => {
  const { unmount } = render(<App clock={clock} />);
  const { body, slip } = await captureSlip('Order display labels');
  fireEvent.pointerDown(body, point(70, 120));
  fireEvent.pointerUp(body, point(70, 120, 2));
  fireEvent.pointerMove(body, point(-20, -30));
  fireEvent.pointerUp(body, point(-20, -30));
  fireEvent.click(body, { detail: 1 });
  expect(screen.queryByRole('region', { name: labels.editTask })).toBeNull();

  await waitFor(() => {
    expect(slip.dataset.dragging).toBe('false');
    expect(slip.style.left).toBe('45px');
    expect(slip.style.top).toBe('63px');
  });
  body.focus();
  fireEvent.click(body, { detail: 0 });
  expect(screen.getByRole('region', { name: labels.editTask })).toBeTruthy();

  unmount();
  render(<App clock={clock} />);
  const restored = await screen.findByRole('button', { name: 'Order display labels' });
  expect(restored.closest('li')?.style.left).toBe('45px');
  expect(restored.closest('li')?.style.top).toBe('63px');
});

it('confirms a capture outside the filters selected while the save was pending', async () => {
  render(<App clock={clock} />);
  const input = await screen.findByRole('textbox', { name: labels.captureTitle });
  fireEvent.change(input, { target: { value: 'Mail the invitation' } });
  fireEvent.click(screen.getByRole('button', { name: labels.capture }));
  fireEvent.click(screen.getByRole('button', { name: labels.seed.study }));

  expect(await screen.findByText(labels.capturedOutside('Mail the invitation'))).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Mail the invitation' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: labels.seed.work }));
  expect(await screen.findByRole('button', { name: 'Mail the invitation' })).toBeTruthy();
  expect(screen.queryByText(labels.capturedOutside('Mail the invitation'))).toBeNull();
});

it('keeps custom deadline edits in the popover until applied and restores focus when dismissed', async () => {
  render(<App clock={clock} />);
  await screen.findByRole('textbox', { name: labels.captureTitle });
  fireEvent.click(screen.getByRole('button', { name: labels.dateRange }));
  fireEvent.click(
    within(screen.getByRole('group', { name: labels.dateBasis })).getByRole('button', {
      name: labels.deadline,
    }),
  );
  const trigger = screen.getByRole('button', { name: labels.dateRange });
  fireEvent.click(screen.getByRole('button', { name: labels.dateRanges.custom }));
  fireEvent.click(screen.getByRole('button', { name: labels.fromDate }));
  fireEvent.click(screen.getByRole('button', { name: labels.nextMonth }));
  fireEvent.click(screen.getByRole('button', { name: '2027-01-08' }));
  expect(screen.getByRole('button', { name: labels.toDate }).textContent).toContain('2027-01-08');
  fireEvent.keyDown(trigger, { key: 'Escape' });
  expect(document.activeElement).toBe(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  expect(trigger.textContent).toBe(
    labels.dateCaption(labels.plannedWeek, labels.dateRanges.thisWeek),
  );
  fireEvent.click(trigger);
  expect(screen.queryByRole('button', { name: labels.fromDate })).toBeNull();
  fireEvent.pointerDown(screen.getByRole('heading', { name: copy.app.title }));
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
});

it('retains the editor draft after a failed write and allows a retry', async () => {
  render(<App clock={clock} />);
  const { body } = await captureSlip('Original');
  fireEvent.click(body);
  const field = screen.getByRole('textbox', { name: labels.title });
  fireEvent.change(field, { target: { value: 'Unsaved' } });
  const failure = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new Error('Storage full');
  });
  try {
    fireEvent.click(screen.getByRole('button', { name: labels.save }));
    const editor = screen.getByRole('dialog');
    expect(await within(editor).findByRole('alert')).toHaveProperty(
      'textContent',
      labels.saveError,
    );
    expect(field).toHaveProperty('value', 'Unsaved');
  } finally {
    failure.mockRestore();
  }
  fireEvent.click(screen.getByRole('button', { name: labels.save }));
  expect(await screen.findByRole('button', { name: 'Unsaved' })).toBeTruthy();
});

it('keeps drafts through a cancelled discard and restores the original on explicit discard', async () => {
  render(<App clock={clock} />);
  const { body } = await captureSlip('Original');
  fireEvent.click(body);
  const editor = within(screen.getByRole('dialog'));
  const title = editor.getByLabelText(labels.title);
  fireEvent.change(title, { target: { value: 'Amended' } });
  const cancel = editor.getByRole('button', { name: labels.cancel });
  fireEvent.click(cancel);
  fireEvent.click(editor.getByRole('button', { name: labels.keepEditing }));
  expect(document.activeElement).toBe(title);
  expect((title as HTMLInputElement).value).toBe('Amended');
  fireEvent.click(cancel);
  fireEvent.click(cancel);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await screen.findByRole('button', { name: 'Original' })).toBe(body);
});

it('recovers a hidden slip from the filtered desk', async () => {
  render(<App clock={clock} />);
  await captureSlip('Visible');
  fireEvent.click(screen.getByRole('button', { name: labels.seed.study }));
  expect(screen.queryByRole('button', { name: 'Visible' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: labels.showAll(1) }));
  expect(await screen.findByRole('button', { name: 'Visible' })).toBeTruthy();
});

it('dismisses and reopens the local stack before promoting a buried slip', async () => {
  render(<App clock={clock} />);
  for (let i = 0; i < 14; i++) await captureSlip('Note ' + i);
  const pin = screen.getByRole('button', { name: labels.openStack('Note 13', 2) });
  const choice = () => screen.getByRole('button', { name: labels.raiseSlip('Note 0') });
  fireEvent.click(pin);
  fireEvent.keyDown(choice(), { key: 'Escape' });
  expect(document.activeElement).toBe(pin);
  fireEvent.click(pin);
  fireEvent.click(choice());
  expect(await screen.findByRole('button', { name: labels.openStack('Note 0', 2) })).toBeTruthy();
});
