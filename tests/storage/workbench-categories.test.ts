import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { expect, it } from 'vitest';
import { fixedClock, type Clock } from '../../src/game/clock';
import { createWorkbenchStore, workCategoryId } from '../../src/game/workbench';
import workbenchMigration from '../../src/storage/migrations/0001-workbench.sql?raw';
import retirementMigration from '../../src/storage/migrations/0005-retire-categories.sql?raw';
import categoriesMigration from '../../src/storage/migrations/0003-categories.sql?raw';
import { createSqliteWorkbenchData } from '../../src/storage/sqlite-workbench';
import { copy } from '../../src/ui/i18n/zh-CN';

async function openWorkspace(
  database: DatabaseSync,
  clock: Clock = fixedClock('2026-12-11', Date.parse('2026-12-11T07:00:00Z')),
) {
  function bindings(params: readonly unknown[]) {
    return Object.fromEntries(
      params.map((value, index) => [`$${index + 1}`, value as SQLInputValue]),
    );
  }

  const data = createSqliteWorkbenchData({
    all: async <T>(sql: string, params: readonly unknown[] = []) =>
      database.prepare(sql).all(bindings(params)) as T[],
    run: async (sql, params = []) => {
      database.prepare(sql).run(bindings(params));
    },
  });
  return { store: await createWorkbenchStore(data, clock, copy.workbench.seed), data };
}

it('keeps new categories and edits to seed categories across SQLite reopening', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'museum-categories-'));
  const file = join(directory, 'museum.db');
  try {
    let categoryId: string;
    {
      using first = new DatabaseSync(file);
      first.exec(workbenchMigration);
      first.exec(categoriesMigration);
      const { store } = await openWorkspace(first);
      const category = await store.createCategory({ name: '  Reading  ', colour: '#364d78' });
      categoryId = category.id;
      await store.updateCategory(workCategoryId, { name: 'Projects', colour: '#573e60' });
    }

    using reopened = new DatabaseSync(file);
    const { store: reopenedStore } = await openWorkspace(reopened);
    expect(await reopenedStore.listCategories()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: workCategoryId, name: 'Projects', colour: '#573e60' }),
        expect.objectContaining({ id: categoryId, name: 'Reading', colour: '#364d78' }),
      ]),
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('retires a used category after completion and restores the same task under the current default', async () => {
  using database = new DatabaseSync(':memory:');
  database.exec(workbenchMigration + categoriesMigration);
  const { store, data } = await openWorkspace(database);
  const task = await store.createTask({ title: 'File a report', categoryId: workCategoryId });
  const study = (await store.listCategories())[1]!;
  await store.setCaptureCategoryId(study.id);
  await store.updateCategory(workCategoryId, { name: 'Reports', colour: '#456789' });
  await store.completeTask(task.id);

  // Upgrading keeps the existing completion row and its category association.
  database.exec(retirementMigration);
  const deleteCategory = (id: string) => data.deleteCategory(id, '2026-12-11T07:00:00.000Z');
  expect(await store.getCategoryUsage()).toEqual(new Set());
  await deleteCategory(workCategoryId);
  expect(await store.listCategories()).not.toContainEqual(
    expect.objectContaining({ id: workCategoryId }),
  );
  expect(await store.listRetiredCategories()).toContainEqual(
    expect.objectContaining({
      id: workCategoryId,
      name: 'Reports',
      colour: '#456789',
    }),
  );
  expect(await store.listTasks()).toContainEqual(
    expect.objectContaining({
      id: task.id,
      categoryId: workCategoryId,
      status: 'done',
      completedOn: '2026-12-11',
    }),
  );

  await expect(store.restoreTask(task.id)).resolves.toMatchObject({
    id: task.id,
    categoryId: study.id,
    status: 'todo',
    completedOn: null,
    completedAt: null,
  });
  expect(await store.getCategoryUsage()).toEqual(new Set([study.id]));
  await expect(deleteCategory(study.id)).rejects.toThrow('referenced by a task');
});

it('protects the last category even when it has never been used', async () => {
  using database = new DatabaseSync(':memory:');
  database.exec(workbenchMigration + categoriesMigration + retirementMigration);
  const { store } = await openWorkspace(database);
  const [work, study, life] = await store.listCategories();
  await store.deleteCategory(study!.id);
  await store.deleteCategory(life!.id);
  await expect(store.deleteCategory(work!.id)).rejects.toThrow('at least one category');
  expect(await store.listCategories()).toEqual([work]);
});

it('reopens with the chosen capture category and replaces it if it was removed', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'museum-capture-category-'));
  const file = join(directory, 'museum.db');
  try {
    let chosenId: string;
    {
      using database = new DatabaseSync(file);
      database.exec(workbenchMigration);
      database.exec(categoriesMigration + retirementMigration);
      const { store } = await openWorkspace(database);
      expect(await store.getCaptureCategoryId()).toBe(workCategoryId);
      const category = await store.createCategory({ name: 'Reading', colour: '#364d78' });
      await store.setCaptureCategoryId(category.id);
      chosenId = category.id;
    }
    {
      using database = new DatabaseSync(file);
      const { store } = await openWorkspace(database);
      expect(await store.getCaptureCategoryId()).toBe(chosenId);
      await store.deleteCategory(chosenId);
      expect(await store.getCaptureCategoryId()).toBe(workCategoryId);
      for (const { id } of await store.listCategories()) {
        if (id !== workCategoryId) await store.deleteCategory(id);
      }
    }
    using database = new DatabaseSync(file);
    const { store } = await openWorkspace(database);
    expect(await store.listCategories()).toHaveLength(1);
    expect(await store.getCaptureCategoryId()).toBe(workCategoryId);
    await expect(store.setCaptureCategoryId(chosenId)).rejects.toThrow('category');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('counts the seeded categories towards the limit and reuses capacity after removing a category', async () => {
  using database = new DatabaseSync(':memory:');
  database.exec(workbenchMigration);
  database.exec(categoriesMigration + retirementMigration);
  const { store } = await openWorkspace(database);
  const results = await Promise.allSettled(
    Array.from({ length: 6 }, (_, index) =>
      store.createCategory({ name: `Category ${index}`, colour: '#a8cb9b' }),
    ),
  );

  expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(5);
  expect(results.at(-1)).toMatchObject({
    status: 'rejected',
    reason: expect.objectContaining({ message: 'The workspace has reached its category limit' }),
  });
  expect(await store.listCategories()).toHaveLength(8);

  await store.deleteCategory(workCategoryId);
  await store.createCategory({ name: 'Replacement', colour: '#a8cb9b' });
  expect(await store.listCategories()).toHaveLength(8);
});
