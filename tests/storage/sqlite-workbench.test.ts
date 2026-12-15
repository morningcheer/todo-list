import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, expect, it } from 'vitest';
import { createBrowserWorkbenchData } from '../../src/storage/browser-workbench';
import reserveDeskSlotsMigration from '../../src/storage/migrations/0004-reserve-desk-slots.sql?raw';
import categoriesMigration from '../../src/storage/migrations/0003-categories.sql?raw';
import deskPlacementMigration from '../../src/storage/migrations/0002-desk-placement.sql?raw';
import migration from '../../src/storage/migrations/0001-workbench.sql?raw';
import { createSqliteWorkbenchData } from '../../src/storage/sqlite-workbench';
import { createWorkbenchStore, workCategoryId } from '../../src/game/workbench';
import { fixedClock, type Clock } from '../../src/game/clock';
import { copy } from '../../src/ui/i18n/zh-CN';

const directories: string[] = [];
const connections: DatabaseSync[] = [];

afterEach(() => {
  for (const connection of connections.splice(0)) {
    if (connection.isOpen) connection.close();
  }
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

function bindings(params: readonly unknown[]) {
  return Object.fromEntries(
    params.map((value, index) => [`$${index + 1}`, value as SQLInputValue]),
  );
}

async function openWorkspace(
  file: string,
  migrate = false,
  clock: Clock = fixedClock('2026-12-11'),
) {
  const db = new DatabaseSync(file);
  connections.push(db);
  if (migrate) db.exec(migration + deskPlacementMigration + categoriesMigration);
  const data = createSqliteWorkbenchData({
    all: async <T>(sql: string, params: readonly unknown[] = []) =>
      db.prepare(sql).all(bindings(params)) as T[],
    run: async (sql, params = []) => {
      db.prepare(sql).run(bindings(params));
    },
  });
  const store = await createWorkbenchStore(data, clock, copy.workbench.seed);
  return { store, data, db, close: () => db.close() };
}

it('seeds the initial categories and keeps captured work after reopening SQLite', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'museum-workbench-'));
  directories.push(directory);
  const file = join(directory, 'museum.db');
  const first = await openWorkspace(file, true);
  expect((await first.store.listCategories()).map(({ name }) => name)).toEqual([
    copy.workbench.seed.work,
    copy.workbench.seed.study,
    copy.workbench.seed.life,
  ]);

  const task = await first.store.createTask({
    title: '  Send a proof  ',
    categoryId: workCategoryId,
  });
  first.close();

  const reopened = await openWorkspace(file);
  expect(await reopened.store.listCategories()).toHaveLength(3);
  expect(await reopened.store.listTasks()).toEqual([
    expect.objectContaining({ id: task.id, title: 'Send a proof', categoryId: workCategoryId }),
  ]);
});

it('stores planned weeks as Mondays and keeps deadlines independent through edits', async () => {
  const { store } = await openWorkspace(':memory:', true);
  const task = await store.createTask({ title: 'Arrange the desk', categoryId: workCategoryId });

  await store.updateTask(task.id, {
    title: 'Clear the desk',
    notes: 'Save room for a notebook',
    priority: 'high',
    plannedWeekStart: '2026-12-10',
    dueOn: '2027-01-01',
  });
  expect(await store.listTasks()).toEqual([
    expect.objectContaining({
      title: 'Clear the desk',
      notes: 'Save room for a notebook',
      priority: 'high',
      plannedWeekStart: '2026-12-07',
      dueOn: '2027-01-01',
    }),
  ]);

  await store.updateTask(task.id, { plannedWeekStart: null });
  expect(await store.listTasks()).toEqual([
    expect.objectContaining({ plannedWeekStart: null, dueOn: '2027-01-01' }),
  ]);
});

it('reopens completed work with its local date and later records the next completion', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'museum-archive-'));
  directories.push(directory);
  const file = join(directory, 'museum.db');
  const first = await openWorkspace(
    file,
    true,
    fixedClock('2026-12-11', Date.parse('2026-12-10T16:30:00Z')),
  );
  const { id } = await first.store.createTask({
    title: 'Mail a letter',
    categoryId: workCategoryId,
  });
  await first.store.completeTask(id);
  await first.store.completeTask(id);
  first.close();

  const { store } = await openWorkspace(
    file,
    false,
    fixedClock('2026-12-13', Date.parse('2026-12-13T09:30:00Z')),
  );
  expect(await store.listTasks()).toEqual([
    expect.objectContaining({
      id,
      status: 'done',
      completedAt: '2026-12-10T16:30:00.000Z',
      completedOn: '2026-12-11',
      categoryId: workCategoryId,
    }),
  ]);
  await store.restoreTask(id);
  expect(await store.listTasks()).toEqual([
    expect.objectContaining({ id, status: 'todo', completedAt: null, completedOn: null }),
  ]);
  await store.completeTask(id);
  expect(await store.listTasks()).toEqual([
    expect.objectContaining({ id, status: 'done', completedOn: '2026-12-13' }),
  ]);
});

it('hides a soft-deleted task and keeps its identity when undo restores it', async () => {
  const { store } = await openWorkspace(':memory:', true);
  const task = await store.createTask({ title: 'Return a book', categoryId: workCategoryId });
  await store.deleteTask(task.id);
  expect(await store.listTasks()).toEqual([]);
  await store.restoreDeletedTask(task.id);
  expect(await store.listTasks()).toEqual([task]);
});

it('rejects incomplete or invalid tasks and still accepts later valid work', async () => {
  const { store, data } = await openWorkspace(':memory:', true);
  const categoryId = workCategoryId;
  await expect(store.createTask({ title: '   ', categoryId })).rejects.toThrow('title');
  await expect(store.createTask({ title: 'Unclassified', categoryId: 'missing' })).rejects.toThrow(
    'category',
  );
  await expect(
    store.createTask({ title: 'Ambiguous', categoryId, dueOn: '02/10/2027' }),
  ).rejects.toThrow('local calendar date');
  await expect(
    store.createTask({ title: 'Impossible', categoryId, dueOn: '2027-02-30' }),
  ).rejects.toThrow('local calendar date');

  const task = await store.createTask({ title: 'Read the notes', categoryId, dueOn: '2027-02-28' });
  await expect(data.insertTask({ ...task, id: 'another', categoryId: 'missing' })).rejects.toThrow(
    'available category',
  );
  await expect(data.updateTask({ ...task, categoryId: 'missing' })).rejects.toThrow(
    'available category',
  );
  expect((await store.listTasks()).map(({ title }) => title)).toEqual(['Read the notes']);
});

it('keeps an expired deletion out of the desk and archive', async () => {
  let now = Date.parse('2026-12-11T07:00:00Z');
  const { store } = await openWorkspace(':memory:', true, {
    today: () => '2026-12-11',
    now: () => now,
  });
  const task = await store.createTask({ title: 'Clear an old draft', categoryId: workCategoryId });
  await store.deleteTask(task.id);
  now += 6_000;

  await expect(store.restoreDeletedTask(task.id)).rejects.toThrow('no longer be undone');
  await expect(store.completeTask(task.id)).rejects.toThrow('unavailable');
  await expect(store.restoreTask(task.id)).rejects.toThrow('unavailable');
  await expect(store.updateTask(task.id, { title: 'Still deleted' })).rejects.toThrow(
    'cannot be edited',
  );
  expect(await store.listTasks()).toEqual([]);
});

it('keeps desk placement and its front-to-back order after reopening without changing dates', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'museum-arrangement-'));
  directories.push(directory);
  const file = join(directory, 'museum.db');
  const first = await openWorkspace(file, true);
  const task = await first.store.createTask({
    title: 'Arranged slip',
    categoryId: workCategoryId,
    plannedWeekStart: '2026-12-07',
    dueOn: '2026-12-11',
  });
  const cover = await first.store.createTask({
    title: 'Covering slip',
    categoryId: workCategoryId,
  });
  await first.store.moveDeskSlip(cover.id, { x: 116, y: 154 });
  const moved = await first.store.moveDeskSlip(task.id, { x: 116, y: 154 });
  await first.store.completeTask(task.id);
  first.close();

  const { store } = await openWorkspace(file);
  expect(await store.listDeskPlacements()).toContainEqual(moved);
  expect(
    (await store.listDeskPlacements()).find(({ taskId }) => taskId === cover.id)?.layer,
  ).toBeLessThan(moved.layer);
  const restored = await store.restoreTask(task.id);
  expect(restored).toMatchObject({
    plannedWeekStart: '2026-12-07',
    dueOn: '2026-12-11',
  });
  expect(await store.listDeskPlacements()).toContainEqual(
    expect.objectContaining({ taskId: task.id, x: 116, y: 154 }),
  );
});

it.each(['SQLite', 'browser'])(
  'reserves the original desk slots of moved, completed, and restorable slips in %s',
  async (backend) => {
    let now = Date.parse('2026-12-11T07:00:00Z');
    const clock = { today: () => '2026-12-11', now: () => now };
    const sqlite = backend === 'SQLite' ? await openWorkspace(':memory:', true, clock) : null;
    const values = new Map<string, string>();
    const store =
      sqlite?.store ??
      (await createWorkbenchStore(
        createBrowserWorkbenchData({
          getItem: (key) => values.get(key) ?? null,
          setItem: (key, value) => void values.set(key, value),
        }),
        clock,
        copy.workbench.seed,
      ));
    const capture = (title: string) => store.createTask({ title, categoryId: workCategoryId });
    const completed = await capture('Completed slip');
    const moved = await capture('Moved slip');
    const deleted = await capture('Recently deleted slip');
    const expired = await capture('Expired slip');
    await store.deleteTask(expired.id);
    now += 5_000;
    await store.completeTask(completed.id);
    await store.moveDeskSlip(moved.id, { x: 210, y: 180 });
    await store.deleteTask(deleted.id);
    const previousPlacements = await store.listDeskPlacements();

    sqlite?.db.exec(reserveDeskSlotsMigration);
    const captured = await capture('New slip');
    await store.restoreTask(completed.id);
    await store.restoreDeletedTask(deleted.id);

    expect(await store.listDeskPlacements()).toEqual(
      expect.arrayContaining([
        ...previousPlacements,
        expect.objectContaining({ taskId: captured.id, slot: 3, x: null, y: null }),
      ]),
    );
  },
);
