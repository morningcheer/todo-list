// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
  within,
} from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import App from '../../src/ui/App';
import { copy } from '../../src/ui/i18n/zh-CN';

const labels = copy.workbench;
const settings = copy.settings;

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it('retains a renamed and recoloured category and explains why a used category cannot be removed', async () => {
  const { unmount } = render(<App />);
  const capture = await screen.findByRole('textbox', { name: labels.captureTitle });
  fireEvent.change(capture, { target: { value: 'Send the report' } });
  fireEvent.click(screen.getByRole('button', { name: labels.capture }));
  await screen.findByRole('button', { name: 'Send the report' });

  fireEvent.click(screen.getByRole('button', { name: settings.title }));
  const group = screen.getByRole('group', { name: labels.seed.work });
  fireEvent.click(within(group).getByRole('button', { name: settings.edit }));
  fireEvent.change(within(group).getByRole('textbox', { name: settings.name }), {
    target: { value: 'Projects' },
  });
  fireEvent.change(within(group).getByLabelText(settings.colour), {
    target: { value: '#345678' },
  });
  fireEvent.click(within(group).getByRole('button', { name: labels.save }));
  const renamed = await screen.findByRole('group', { name: 'Projects' });
  expect(within(renamed).getByRole('button', { name: labels.delete })).toHaveProperty(
    'disabled',
    true,
  );
  expect(within(renamed).getByText(settings.categoryInUse('Projects'))).toBeTruthy();

  unmount();
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: settings.title }));
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Projects' })).getByRole('button', {
      name: settings.edit,
    }),
  );
  expect(
    within(screen.getByRole('group', { name: 'Projects' })).getByLabelText(settings.colour),
  ).toHaveProperty('value', '#345678');
});

it('shows a retired category in the archive and restores the task under the capture default', async () => {
  render(<App />);
  const capture = await screen.findByRole('textbox', { name: labels.captureTitle });
  fireEvent.change(capture, { target: { value: 'File the report' } });
  fireEvent.click(screen.getByRole('button', { name: labels.capture }));
  fireEvent.click(
    await screen.findByRole('button', { name: labels.completeTask('File the report') }),
  );
  await screen.findByText(labels.completed);

  fireEvent.click(screen.getByRole('button', { name: settings.title }));
  const work = screen.getByRole('group', { name: labels.seed.work });
  fireEvent.click(within(work).getByRole('button', { name: settings.edit }));
  fireEvent.change(within(work).getByRole('textbox', { name: settings.name }), {
    target: { value: 'Reports' },
  });
  fireEvent.change(within(work).getByLabelText(settings.colour), { target: { value: '#345678' } });
  fireEvent.click(within(work).getByRole('button', { name: labels.save }));
  const renamed = await screen.findByRole('group', { name: 'Reports' });
  const remove = within(renamed).getByRole('button', { name: labels.delete });
  await waitFor(() => expect(remove).toHaveProperty('disabled', false));
  fireEvent.click(remove);
  await waitForElementToBeRemoved(renamed);

  fireEvent.click(screen.getByRole('button', { name: labels.backToDesk }));
  const defaults = within(screen.getByRole('group', { name: labels.captureDefaults }));
  fireEvent.click(defaults.getByRole('button', { name: labels.category }));
  fireEvent.click(defaults.getByRole('button', { name: labels.seed.life }));
  await waitFor(() =>
    expect(defaults.getByRole('button', { name: labels.category }).textContent).toBe(
      labels.seed.life,
    ),
  );
  fireEvent.click(screen.getByRole('button', { name: labels.archive }));
  expect(screen.getByRole('heading', { name: 'File the report' })).toBeTruthy();
  expect(screen.getByText('Reports')).toBeTruthy();
  expect(screen.getByTitle('Reports').querySelector('span')?.style.backgroundColor).toBe(
    'rgb(52, 86, 120)',
  );
  fireEvent.click(screen.getByRole('button', { name: labels.restore }));
  await screen.findByText(labels.emptyArchive);
  fireEvent.click(screen.getByRole('button', { name: labels.backToDesk }));
  fireEvent.click(await screen.findByRole('button', { name: 'File the report' }));
  const editor = screen.getByRole('region', { name: labels.editTask });
  expect(within(editor).getByRole('option', { name: labels.seed.life })).toHaveProperty(
    'selected',
    true,
  );
});

it('disables the last untouched category before any delete attempt', async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: settings.title }));
  for (const name of [labels.seed.study, labels.seed.life]) {
    const group = screen.getByRole('group', { name });
    const remove = within(group).getByRole('button', { name: labels.delete });
    await waitFor(() => expect(remove).toHaveProperty('disabled', false));
    fireEvent.click(remove);
    await waitForElementToBeRemoved(group);
  }
  const last = screen.getByRole('group', { name: labels.seed.work });
  expect(within(last).getByRole('button', { name: labels.delete })).toHaveProperty(
    'disabled',
    true,
  );
  expect(within(last).getByText(settings.lastCategory)).toBeTruthy();
});

it('disables adding a category at eight and reenables it when a category is removed', async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: settings.title }));
  const add = within(screen.getByRole('group', { name: settings.add }));
  for (let index = 0; index < 5; index += 1) {
    const name = `Category ${index}`;
    fireEvent.change(add.getByRole('textbox', { name: settings.name }), {
      target: { value: name },
    });
    fireEvent.click(add.getByRole('button', { name: settings.add }));
    await screen.findByRole('group', { name });
  }

  expect(screen.getByText(settings.categoryLimit(8))).toBeTruthy();
  const input = add.getByRole('textbox', { name: settings.name });
  expect(input.closest('fieldset')).toHaveProperty('disabled', true);
  const work = screen.getByRole('group', { name: labels.seed.work });
  fireEvent.click(within(work).getByRole('button', { name: labels.delete }));
  await waitForElementToBeRemoved(work);
  expect(input.closest('fieldset')).toHaveProperty('disabled', false);
});

it('focuses the editable category and returns to its action when cancelling', async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: settings.title }));
  const row = within(screen.getByRole('group', { name: labels.seed.work }));
  fireEvent.click(row.getByRole('button', { name: settings.edit }));
  const field = row.getByRole('textbox', { name: settings.name });
  expect(document.activeElement).toBe(field);
  fireEvent.change(field, { target: { value: 'Transient' } });
  fireEvent.click(row.getByRole('button', { name: labels.cancel }));
  expect(document.activeElement).toBe(row.getByRole('button', { name: settings.edit }));
  fireEvent.click(row.getByRole('button', { name: settings.edit }));
  expect(row.getByRole('textbox', { name: settings.name })).toHaveProperty(
    'value',
    labels.seed.work,
  );
});
