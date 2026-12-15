import type { DeskPlacement, DeskPoint } from '../domain/desk-placement';
import { mondayOf, requireLocalDate } from '../domain/calendar';
import type { Category, Task } from '../domain/types';
import { uuidv7 } from '../domain/uuid';
import { toInstant, type Clock } from './clock';

export const taskUndoMilliseconds = 5_000;
export const maxCategoryCount = 8;
export const workCategoryId = '01900000-0000-7000-8000-000000000001';

const initialCategories = [
  { key: 'work', id: workCategoryId, colour: '#a8cb9b' },
  { key: 'study', id: '01900000-0000-7000-8000-000000000002', colour: '#9cc4e4' },
  { key: 'life', id: '01900000-0000-7000-8000-000000000003', colour: '#f7b579' },
] as const;

export function resolveCaptureCategoryId(
  categories: readonly Category[],
  preferredId: string | null,
): string | null {
  const findId = (id: string | null) => categories.find((category) => category.id === id)?.id;
  return findId(preferredId) ?? findId(workCategoryId) ?? categories[0]?.id ?? null;
}

export type InitialCategoryNames = Record<(typeof initialCategories)[number]['key'], string>;

export type TaskInput = Pick<Task, 'title' | 'categoryId'> &
  Partial<Pick<Task, 'notes' | 'priority' | 'plannedWeekStart' | 'dueOn'>>;

export type CategoryInput = Pick<Category, 'name' | 'colour'>;

export class CategoryInUseError extends Error {
  constructor() {
    super('The category is still referenced by a task');
  }
}

export class CategoryLimitError extends Error {
  constructor() {
    super('The workspace has reached its category limit');
  }
}

export class LastCategoryError extends Error {
  constructor() {
    super('The workspace requires at least one category');
  }
}

export class CategoryRequiredError extends Error {
  constructor() {
    super('An available category is required to restore the task');
  }
}

export type WorkbenchData = {
  initialize: (deviceId: string, categories: readonly Category[]) => Promise<string>;
  listCategories: () => Promise<Category[]>;
  insertCategory: (category: Category) => Promise<void>;
  updateCategory: (category: Category) => Promise<void>;
  deleteCategory: (id: string, deletedAt: string) => Promise<void>;
  listOpenTaskCategoryIds: () => Promise<{ categoryId: string }[]>;
  listRetiredCategories: () => Promise<Category[]>;
  getCaptureCategoryId: () => Promise<string | null>;
  setCaptureCategoryId: (id: string) => Promise<void>;
  listTasks: () => Promise<Task[]>;
  findTask: (id: string) => Promise<Task | null>;
  insertTask: (task: Task) => Promise<void>;
  updateTask: (task: Task) => Promise<void>;
  listDeskPlacements: () => Promise<DeskPlacement[]>;
  moveDeskSlip: (taskId: string, point: DeskPoint, updatedAt: string) => Promise<DeskPlacement>;
};

export type WorkbenchStore = Awaited<ReturnType<typeof createWorkbenchStore>>;

export async function createWorkbenchStore(
  data: WorkbenchData,
  clock: Clock,
  names: InitialCategoryNames,
) {
  const seedTime = clock.now();
  const proposedDeviceId = uuidv7(seedTime);
  const deviceId = await data.initialize(
    proposedDeviceId,
    initialCategories.map(({ id, key, colour }) => ({
      id,
      name: names[key],
      colour,
      deviceId: proposedDeviceId,
      updatedAt: toInstant(seedTime),
      deletedAt: null,
    })),
  );

  let pendingWrite: Promise<unknown> = Promise.resolve();

  function write<T>(mutation: () => Promise<T>): Promise<T> {
    const result = pendingWrite.then(mutation);
    pendingWrite = result.catch(() => undefined);
    return result;
  }

  async function requireCategory(id: string): Promise<Category> {
    const category = (await data.listCategories()).find((candidate) => candidate.id === id);
    if (!category) throw new Error('The category is unavailable');
    return category;
  }

  function categoryFields({ name, colour }: CategoryInput): CategoryInput {
    const trimmedName = name.trim();
    if (!trimmedName) throw new Error('Category name is required');
    if (!/^#[0-9a-f]{6}$/i.test(colour)) throw new Error('Category colour is invalid');
    return { name: trimmedName, colour };
  }

  function createCategory(input: CategoryInput): Promise<Category> {
    return write(async () => {
      if ((await data.listCategories()).length >= maxCategoryCount) throw new CategoryLimitError();
      const timestamp = clock.now();
      const category = {
        ...categoryFields(input),
        id: uuidv7(timestamp),
        deviceId,
        updatedAt: toInstant(timestamp),
        deletedAt: null,
      };
      await data.insertCategory(category);
      return category;
    });
  }

  function updateCategory(id: string, input: CategoryInput): Promise<Category> {
    return write(async () => {
      const category = {
        ...(await requireCategory(id)),
        ...categoryFields(input),
        updatedAt: toInstant(clock.now()),
      };
      await data.updateCategory(category);
      return category;
    });
  }

  function deleteCategory(id: string): Promise<void> {
    return write(() => data.deleteCategory(id, toInstant(clock.now())));
  }

  async function getCategoryUsage() {
    await pendingWrite;
    return new Set((await data.listOpenTaskCategoryIds()).map(({ categoryId }) => categoryId));
  }

  async function categoryForRestore(task: Task): Promise<string> {
    const categories = await data.listCategories();
    if (categories.some(({ id }) => id === task.categoryId)) return task.categoryId;
    const fallback = resolveCaptureCategoryId(categories, await data.getCaptureCategoryId());
    if (!fallback) throw new CategoryRequiredError();
    return fallback;
  }

  async function getCaptureCategoryId(): Promise<string | null> {
    const [categories, preferredId] = await Promise.all([
      data.listCategories(),
      data.getCaptureCategoryId(),
    ]);
    return resolveCaptureCategoryId(categories, preferredId);
  }

  function setCaptureCategoryId(id: string): Promise<void> {
    return write(async () => {
      await requireCategory(id);
      await data.setCaptureCategoryId(id);
    });
  }

  async function validate(input: TaskInput) {
    const title = input.title.trim();
    if (!title) throw new Error('Task title is required');
    await requireCategory(input.categoryId);
    return {
      title,
      notes: input.notes ?? '',
      categoryId: input.categoryId,
      priority: input.priority ?? 'normal',
      plannedWeekStart: input.plannedWeekStart == null ? null : mondayOf(input.plannedWeekStart),
      dueOn: input.dueOn == null ? null : requireLocalDate(input.dueOn),
    };
  }

  function createTask(input: TaskInput): Promise<Task> {
    return write(async () => {
      const fields = await validate(input);
      const timestamp = clock.now();
      const instant = toInstant(timestamp);
      const task: Task = {
        ...fields,
        id: uuidv7(timestamp),
        status: 'todo',
        completedAt: null,
        completedOn: null,
        createdAt: instant,
        updatedAt: instant,
        deletedAt: null,
        deviceId,
      };
      await data.insertTask(task);
      return task;
    });
  }

  async function changeTask(
    id: string,
    change: (current: Task) => Task | Promise<Task>,
  ): Promise<Task> {
    return write(async () => {
      const current = await data.findTask(id);
      if (!current) throw new Error('Task is unavailable');

      const task = await change(current);
      if (task !== current) await data.updateTask(task);
      return task;
    });
  }

  function updateTask(id: string, patch: Partial<TaskInput>): Promise<Task> {
    return changeTask(id, async (task) => {
      if (task.deletedAt || task.status === 'done') throw new Error('Task cannot be edited');
      return {
        ...task,
        ...(await validate({ ...task, ...patch })),
        updatedAt: toInstant(clock.now()),
      };
    });
  }

  function completeTask(id: string): Promise<Task> {
    return changeTask(id, (task) => {
      if (task.deletedAt) throw new Error('Task is unavailable');
      if (task.status === 'done') return task;

      const timestamp = clock.now();
      const completedAt = toInstant(timestamp);
      return {
        ...task,
        status: 'done',
        completedAt,
        completedOn: clock.today(timestamp),
        updatedAt: completedAt,
      };
    });
  }

  function restoreTask(id: string): Promise<Task> {
    return changeTask(id, async (task) => {
      if (task.deletedAt) throw new Error('Task is unavailable');
      if (task.status === 'todo') return task;

      return {
        ...task,
        status: 'todo',
        categoryId: await categoryForRestore(task),
        completedAt: null,
        completedOn: null,
        updatedAt: toInstant(clock.now()),
      };
    });
  }

  function deleteTask(id: string): Promise<Task> {
    return changeTask(id, (task) => {
      if (task.deletedAt) return task;
      const deletedAt = toInstant(clock.now());
      return { ...task, deletedAt, updatedAt: deletedAt };
    });
  }

  function restoreDeletedTask(id: string): Promise<Task> {
    return changeTask(id, async (task) => {
      if (!task.deletedAt) return task;
      const timestamp = clock.now();
      if (timestamp - Date.parse(task.deletedAt) >= taskUndoMilliseconds) {
        throw new Error('Task deletion can no longer be undone');
      }
      return {
        ...task,
        categoryId: task.status === 'todo' ? await categoryForRestore(task) : task.categoryId,
        deletedAt: null,
        updatedAt: toInstant(timestamp),
      };
    });
  }

  function moveDeskSlip(taskId: string, point: DeskPoint): Promise<DeskPlacement> {
    return write(async () => {
      const task = await data.findTask(taskId);
      if (!task || task.deletedAt || task.status !== 'todo') throw new Error('Task is unavailable');
      if (![point.x, point.y].every((value) => Number.isSafeInteger(value) && value >= 0)) {
        throw new Error('Invalid desk position');
      }
      return data.moveDeskSlip(taskId, point, toInstant(clock.now()));
    });
  }

  return {
    listDeskPlacements: data.listDeskPlacements,
    moveDeskSlip,
    listCategories: data.listCategories,
    listRetiredCategories: data.listRetiredCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    getCategoryUsage,
    getCaptureCategoryId,
    setCaptureCategoryId,
    listTasks: data.listTasks,
    createTask,
    updateTask,
    completeTask,
    restoreTask,
    deleteTask,
    restoreDeletedTask,
  };
}
