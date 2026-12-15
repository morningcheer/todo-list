// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { fixedClock } from '../../../src/game/clock';
import App from '../../../src/ui/App';
import { copy } from '../../../src/ui/i18n/zh-CN';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('shows zero completions on an empty desk tray', async () => {
  render(<App clock={fixedClock('2024-02-29')} />);

  const tray = await screen.findByRole('button', {
    name: copy.workbench.archive,
    description: copy.workbench.completedToday(0),
  });
  expect(tray.textContent).toContain('0');
});

it('opens on the current local year, includes leap days, and switches to another year', async () => {
  render(<App clock={fixedClock('2024-02-29')} />);
  fireEvent.click(await screen.findByRole('button', { name: copy.workbench.archive }));

  const calendar = screen.getByRole('group', { name: copy.archive.calendar });
  expect(within(calendar).getAllByRole('button')).toHaveLength(366);
  expect(
    within(calendar).getByRole('button', {
      name: copy.archive.dayCount('2024-02-29', 0),
      pressed: false,
    }),
  ).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: copy.archive.nextYear }));
  expect(within(calendar).getAllByRole('button')).toHaveLength(365);
  expect(
    within(calendar).getByRole('button', {
      name: copy.archive.dayCount('2025-01-01', 0),
      pressed: false,
    }),
  ).toBeTruthy();
  expect(screen.getByText(copy.workbench.emptyArchive)).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: copy.archive.previousYear }));
  expect(
    within(calendar).getByRole('button', {
      name: copy.archive.dayCount('2024-02-29', 0),
      pressed: false,
    }),
  ).toBeTruthy();
});

async function captureAndComplete(title: string) {
  const input = await screen.findByRole('textbox', { name: copy.workbench.captureTitle });
  fireEvent.change(input, { target: { value: title } });
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.capture }));
  await screen.findByRole('button', { name: title });
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.completeTask(title) }));
  await screen.findByText(copy.workbench.completed);
}

it('restores a completion and records its next completion on the new local day and year', async () => {
  const title = 'File the report';
  const { unmount } = render(<App clock={fixedClock('2024-12-31', Date.UTC(2025, 0, 1, 4, 59))} />);
  await captureAndComplete(title);

  const archiveButton = () => screen.getByRole('button', { name: copy.workbench.archive });
  const dayName = (date: string, count: number) => copy.archive.dayCount(date, count);

  expect(archiveButton().textContent).toContain(copy.workbench.completedToday(1));
  fireEvent.click(archiveButton());
  expect(screen.getByRole('heading', { name: dayName('2024-12-31', 1) })).toBeTruthy();
  expect(screen.getByText(copy.workbench.seed.work)).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: copy.workbench.restore }));
  await screen.findByRole('button', { name: dayName('2024-12-31', 0), pressed: false });
  expect(screen.queryByText(title)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.backToDesk }));
  expect(archiveButton().textContent).toContain(copy.workbench.completedToday(0));
  unmount();

  render(<App clock={fixedClock('2025-01-01', Date.UTC(2025, 0, 1, 5))} />);
  await screen.findByRole('button', { name: title });
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.completeTask(title) }));
  await screen.findByText(copy.workbench.completed);
  expect(archiveButton().textContent).toContain(copy.workbench.completedToday(1));

  fireEvent.click(archiveButton());
  expect(screen.getByRole('heading', { name: dayName('2025-01-01', 1) })).toBeTruthy();
  expect(screen.getByText(title)).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: copy.archive.previousYear }));
  expect(screen.getByRole('button', { name: dayName('2024-12-31', 0) })).toBeTruthy();
  expect(screen.queryByText(title)).toBeNull();
});

it('lets the keyboard inspect a different day and exposes its exact date and count', async () => {
  render(<App clock={fixedClock('2026-03-08')} />);
  fireEvent.click(await screen.findByRole('button', { name: copy.workbench.archive }));

  const current = screen.getByRole('button', {
    name: copy.archive.dayCount('2026-03-08', 0),
    pressed: false,
  });
  current.focus();
  fireEvent.keyDown(current, { key: 'ArrowRight' });

  const followingSunday = screen.getByRole('button', {
    name: copy.archive.dayCount('2026-03-15', 0),
    pressed: false,
  });
  expect(document.activeElement).toBe(followingSunday);
  fireEvent.click(followingSunday);
  expect(
    screen.getByRole('heading', { name: copy.archive.dayCount('2026-03-15', 0) }),
  ).toBeTruthy();
});

it('shows the whole year on an empty today, filters to a day and resets on year change', async () => {
  const jan = render(<App clock={fixedClock('2026-01-02')} />);
  await captureAndComplete('January');
  jan.unmount();
  const dec = render(<App clock={fixedClock('2026-12-10')} />);
  await captureAndComplete('December');
  dec.unmount();
  render(<App clock={fixedClock('2026-12-15')} />);
  fireEvent.click(await screen.findByRole('button', { name: copy.workbench.archive }));
  const rows = screen.getAllByRole('heading', { level: 4 });
  expect(rows.map((row) => row.textContent)).toEqual(['December', 'January']);
  fireEvent.click(screen.getByRole('button', { name: copy.archive.dayCount('2026-01-02', 1) }));
  expect(screen.queryByText('December')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: copy.archive.fullYear }));
  expect(screen.getByText('December')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: copy.archive.dayCount('2026-12-15', 0) }));
  expect(screen.getByText(copy.archive.emptyDay)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: copy.archive.previousYear }));
  expect(screen.getByText(copy.archive.emptyYear)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: copy.archive.nextYear }));
  expect(screen.getByText('January')).toBeTruthy();
  expect(screen.getByText('December')).toBeTruthy();
});

it('leaves the date blank in annual mode and keeps focus when jumping across years', async () => {
  render(<App clock={fixedClock('2026-12-15')} />);
  fireEvent.click(await screen.findByRole('button', { name: copy.workbench.archive }));
  const trigger = screen.getByRole('button', { name: copy.workbench.completedOn });
  fireEvent.click(trigger);
  const input = screen.getByLabelText(copy.workbench.completedOn, {
    selector: 'input',
  }) as HTMLInputElement;
  expect(input.value).toBe('');
  fireEvent.change(input, { target: { value: '2025-05-20' } });
  expect(document.activeElement).toBe(trigger);
  expect(
    screen.getByRole('button', { name: copy.archive.dayCount('2025-05-20', 0), pressed: true }),
  ).toBeTruthy();
});
