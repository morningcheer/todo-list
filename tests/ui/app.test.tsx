// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../src/ui/App';
import { copy } from '../../src/ui/i18n/zh-CN';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('<App />', () => {
  it('renders localized copy from the i18n table, never inline strings', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: copy.app.title })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: copy.workbench.desk })).toBeTruthy();
  });

  it('exposes the derived season to CSS instead of branching on it in markup', () => {
    render(<App />);
    const season = document.querySelector('.shell')?.getAttribute('data-season');
    expect(['spring', 'summer', 'autumn', 'winter']).toContain(season);
  });
});

it('captures a task, keeps focus, and reopens the desk with that saved task', async () => {
  const { unmount } = render(<App />);
  const input = await screen.findByRole('textbox', { name: copy.workbench.captureTitle });
  input.focus();
  fireEvent.change(input, { target: { value: 'Book an appointment' } });
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.capture }));
  await screen.findByRole('button', { name: 'Book an appointment' });
  expect(document.activeElement).toBe(input);
  expect(input).toHaveProperty('value', '');
  unmount();

  render(<App />);
  expect(await screen.findByRole('button', { name: 'Book an appointment' })).toBeTruthy();
});

it('edits the fields on the same task and displays the saved changes when reopened', async () => {
  render(<App />);
  const input = await screen.findByRole('textbox', { name: copy.workbench.captureTitle });
  fireEvent.change(input, { target: { value: 'Buy stamps' } });
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.capture }));
  fireEvent.click(await screen.findByRole('button', { name: 'Buy stamps' }));

  fireEvent.change(screen.getByRole('textbox', { name: copy.workbench.title }), {
    target: { value: 'Mail the invitations' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: copy.workbench.notes }), {
    target: { value: 'First class' },
  });
  const editor = within(screen.getByRole('region', { name: copy.workbench.editTask }));
  fireEvent.click(editor.getByRole('button', { name: copy.workbench.plannedWeek }));
  fireEvent.change(editor.getByLabelText(copy.workbench.year), { target: { value: '2027' } });
  fireEvent.change(editor.getByLabelText(copy.workbench.month), { target: { value: '1' } });
  const week = copy.workbench.weekRange('2027-01-04', '01-10');
  fireEvent.click(editor.getByRole('button', { name: week }));
  fireEvent.click(editor.getByRole('button', { name: copy.workbench.deadline }));
  fireEvent.change(
    editor.getByRole('group', { name: copy.workbench.deadline }).querySelector('input')!,
    {
      target: { value: '2027-03-10' },
    },
  );
  fireEvent.click(editor.getByRole('button', { name: copy.workbench.save }));
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.dateRange }));
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.dateRanges.all }));
  fireEvent.click(await screen.findByRole('button', { name: 'Mail the invitations' }));

  const reopened = within(screen.getByRole('region', { name: copy.workbench.editTask }));
  expect(reopened.getByRole('textbox', { name: copy.workbench.notes })).toHaveProperty(
    'value',
    'First class',
  );
  expect(reopened.getByRole('button', { name: copy.workbench.plannedWeek }).textContent).toBe(week);
  expect(reopened.getByRole('button', { name: copy.workbench.deadline }).textContent).toBe(
    '2027-03-10',
  );
});

it('archives completed work, reopens it after reload, and restores it to the desk', async () => {
  const { unmount } = render(<App />);
  const input = await screen.findByRole('textbox', { name: copy.workbench.captureTitle });
  fireEvent.change(input, { target: { value: 'Post a parcel' } });
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.capture }));
  await screen.findByRole('button', { name: 'Post a parcel' });
  fireEvent.click(
    screen.getByRole('button', { name: copy.workbench.completeTask('Post a parcel') }),
  );
  await screen.findByText(copy.workbench.completed);
  expect(screen.queryByRole('button', { name: 'Post a parcel' })).toBeNull();
  unmount();

  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: copy.workbench.archive }));
  expect(screen.getByText('Post a parcel')).toBeTruthy();
  expect(screen.getByText(copy.workbench.seed.work)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.restore }));
  await screen.findByText(copy.workbench.emptyArchive);

  fireEvent.click(screen.getByRole('button', { name: copy.workbench.backToDesk }));
  expect(screen.getByRole('button', { name: 'Post a parcel' })).toBeTruthy();
});

it('undoes completion and deletion by returning the task to the desk', async () => {
  render(<App />);
  const input = await screen.findByRole('textbox', { name: copy.workbench.captureTitle });
  fireEvent.change(input, { target: { value: 'Wash the cup' } });
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.capture }));
  await screen.findByRole('button', { name: 'Wash the cup' });

  fireEvent.click(
    screen.getByRole('button', { name: copy.workbench.completeTask('Wash the cup') }),
  );
  await screen.findByText(copy.workbench.completed);
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.undo }));

  fireEvent.click(await screen.findByRole('button', { name: 'Wash the cup' }));
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.delete }));
  await screen.findByText(copy.workbench.deleted);
  expect(screen.queryByRole('button', { name: 'Wash the cup' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: copy.workbench.undo }));
  expect(await screen.findByRole('button', { name: 'Wash the cup' })).toBeTruthy();
});

it('reports a browser storage error without discarding the title and succeeds on retry', async () => {
  render(<App />);
  const input = await screen.findByRole('textbox', { name: copy.workbench.captureTitle });
  fireEvent.change(input, { target: { value: 'Read a chapter' } });
  const writeFailure = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Storage full', 'QuotaExceededError');
  });
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.capture }));
  expect((await screen.findByRole('alert')).textContent).toBe(copy.workbench.saveError);
  expect(input).toHaveProperty('value', 'Read a chapter');

  writeFailure.mockRestore();
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.capture }));
  expect(await screen.findByRole('button', { name: 'Read a chapter' })).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('explains when browser storage is inaccessible', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(() => {
    throw new DOMException('Storage disabled', 'SecurityError');
  });
  render(<App />);
  expect((await screen.findByRole('alert')).textContent).toBe(copy.workbench.loadError);
});

it('opens the collection index from the Museum halls and returns to the desk', async () => {
  const museum = copy.museum;
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: museum.entrance }));
  fireEvent.click(screen.getByRole('button', { name: museum.natureHall }));
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: museum.natureHall }));
  expect(screen.getByRole('heading', { name: museum.collectionIndex })).toBeTruthy();
  expect(screen.getByText(museum.emptyCollectionIndex)).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: museum.backToHalls }));
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: museum.halls }));
  fireEvent.click(screen.getByRole('button', { name: copy.workbench.backToDesk }));
  expect(document.activeElement).toBe(
    screen.getByRole('textbox', { name: copy.workbench.captureTitle }),
  );
});

it('refreshes the season, tray count, and implicit capture week when the window regains focus', async () => {
  const labels = copy.workbench;
  let localDate = '2025-11-30';
  render(<App clock={{ today: () => localDate, now: () => Date.parse(localDate) }} />);
  const input = await screen.findByRole('textbox', { name: labels.captureTitle });
  const capture = (title: string) => {
    fireEvent.change(input, { target: { value: title } });
    fireEvent.click(screen.getByRole('button', { name: labels.capture }));
  };
  capture('Sunday slip');
  await screen.findByRole('button', { name: 'Sunday slip' });
  fireEvent.click(screen.getByRole('button', { name: labels.completeTask('Sunday slip') }));
  await screen.findByText(labels.completed);
  const tray = (count: number) =>
    screen.getByRole('button', { name: labels.archive, description: labels.completedToday(count) });
  expect(tray(1)).toBeTruthy();
  const shell = screen.getByRole('main');
  expect(shell.getAttribute('data-season')).toBe('autumn');
  expect(shell.style.getPropertyValue('--desk-edge-tint')).toBe('#d98e46a6');

  localDate = '2025-12-01';
  fireEvent.focus(window);

  expect(shell.getAttribute('data-season')).toBe('winter');
  expect(shell.style.getPropertyValue('--desk-edge-tint')).toBe('#abcdddcc');
  expect(tray(0)).toBeTruthy();
  capture('Monday slip');
  expect(await screen.findByRole('button', { name: 'Monday slip' })).toBeTruthy();
});

it.each([
  {
    chosen: copy.workbench.weekRange('2025-11-24', '11-30'),
    expected: copy.workbench.weekRange('2025-11-24', '11-30'),
  },
  { chosen: copy.workbench.clearWeek, expected: copy.workbench.noDate },
])(
  'keeps the selected capture week after becoming visible ($chosen)',
  async ({ chosen, expected }) => {
    const labels = copy.workbench;
    let localDate = '2025-11-30';
    let hidden = false;
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
    render(<App clock={{ today: () => localDate, now: () => Date.parse(localDate) }} />);
    const defaults = await screen.findByRole('group', { name: labels.captureDefaults });
    const week = within(defaults).getByRole('button', { name: labels.plannedWeek });
    fireEvent.click(week);
    fireEvent.click(screen.getByRole('button', { name: chosen }));

    hidden = true;
    fireEvent(document, new Event('visibilitychange'));
    localDate = '2025-12-01';
    hidden = false;
    fireEvent(document, new Event('visibilitychange'));

    expect(screen.getByRole('main').getAttribute('data-season')).toBe('winter');
    if (expected === labels.noDate) expect(week.textContent).toBe(expected);
    else expect(week.getAttribute('aria-description')).toBe(expected);
  },
);

it('uses the new current week when capturing a draft in an already focused window', async () => {
  const labels = copy.workbench;
  let localDate = '2025-11-30';
  render(<App clock={{ today: () => localDate, now: () => Date.parse(localDate) }} />);
  const input = await screen.findByRole('textbox', { name: labels.captureTitle });
  fireEvent.change(input, { target: { value: 'Overnight draft' } });

  localDate = '2025-12-01';
  fireEvent.click(screen.getByRole('button', { name: labels.capture }));

  const slip = await screen.findByRole('button', { name: 'Overnight draft' });
  const week = labels.weekRange('2025-12-01', '12-07');
  const defaults = screen.getByRole('group', { name: labels.captureDefaults });
  expect(
    within(defaults)
      .getByRole('button', { name: labels.plannedWeek })
      .getAttribute('aria-description'),
  ).toBe(week);
  fireEvent.click(slip);
  const editor = within(screen.getByRole('region', { name: labels.editTask }));
  expect(editor.getByRole('button', { name: labels.plannedWeek }).textContent).toBe(week);
});
