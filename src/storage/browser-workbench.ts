import type { DeskPlacement } from '../domain/desk-placement';
import type { Category, Task } from '../domain/types';
import {
  CategoryInUseError,
  LastCategoryError,
  taskUndoMilliseconds,
  type WorkbenchData,
} from '../game/workbench';

type Workspace = {
  deviceId: string;
  categories: Category[];
  tasks: Task[];
  captureCategoryId?: string;
  placements?: DeskPlacement[];
};

function deskPlacements(workspace: Workspace): DeskPlacement[] {
  return (
    workspace.placements ??
    workspace.tasks
      .slice()
      .sort(
        (first, second) =>
          first.createdAt.localeCompare(second.createdAt) || first.id.localeCompare(second.id),
      )
      .map(({ id }, slot) => ({ taskId: id, slot, x: null, y: null, layer: slot + 1 }))
  );
}

function nextLayer(placements: DeskPlacement[]): number {
  return placements.reduce((max, { layer }) => Math.max(max, layer), 0) + 1;
}

const workspaceKey = 'museum.workbench.v1';

export function createBrowserWorkbenchData(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
): WorkbenchData {
  function read(): Workspace | null {
    const content = storage.getItem(workspaceKey);
    return content === null ? null : (JSON.parse(content) as Workspace);
  }

  function workspace(): Workspace {
    const current = read();
    if (!current) throw new Error('Workspace is unavailable');
    return current;
  }

  function save(value: Workspace): void {
    storage.setItem(workspaceKey, JSON.stringify(value));
  }

  function requireAvailableCategory({ categories }: Workspace, id: string): void {
    if (!categories.some((category) => category.id === id && !category.deletedAt)) {
      throw new Error('Task requires an available category');
    }
  }

  return {
    async listDeskPlacements() {
      return deskPlacements(workspace());
    },
    async moveDeskSlip(taskId, point) {
      const current = workspace();
      const placements = deskPlacements(current);
      const previous = placements.find((placement) => placement.taskId === taskId);
      if (!previous) throw new Error('Desk position is unavailable');
      const moved = { ...previous, ...point, layer: nextLayer(placements) };
      current.placements = placements.map((placement) =>
        placement.taskId === taskId ? moved : placement,
      );
      save(current);
      return moved;
    },
    async initialize(deviceId, categories) {
      const current = read();
      if (current) return current.deviceId;
      save({ deviceId, categories: [...categories], tasks: [] });
      return deviceId;
    },
    async listCategories() {
      return workspace().categories.filter(({ deletedAt }) => deletedAt === null);
    },
    async listOpenTaskCategoryIds() {
      return workspace().tasks.filter(({ deletedAt, status }) => !deletedAt && status === 'todo');
    },
    async listRetiredCategories() {
      return workspace().categories.filter(({ deletedAt }) => deletedAt !== null);
    },
    async insertCategory(category) {
      const current = workspace();
      current.categories.push(category);
      save(current);
    },
    async updateCategory(category) {
      const current = workspace();
      current.categories = current.categories.map((candidate) =>
        candidate.id === category.id && !candidate.deletedAt ? category : candidate,
      );
      save(current);
    },
    async deleteCategory(id, deletedAt) {
      const current = workspace();
      if (!current.categories.some((category) => category.id !== id && !category.deletedAt)) {
        throw new LastCategoryError();
      }
      const inUse = current.tasks.some(
        (task) => task.categoryId === id && !task.deletedAt && task.status === 'todo',
      );
      if (inUse) throw new CategoryInUseError();
      current.categories = current.categories.map((category) =>
        category.id === id && !category.deletedAt
          ? { ...category, deletedAt, updatedAt: deletedAt }
          : category,
      );
      save(current);
    },
    async getCaptureCategoryId() {
      return workspace().captureCategoryId ?? null;
    },
    async setCaptureCategoryId(id) {
      const current = workspace();
      requireAvailableCategory(current, id);
      save({ ...current, captureCategoryId: id });
    },
    async listTasks() {
      return workspace().tasks.filter(({ deletedAt }) => deletedAt === null);
    },
    async findTask(id) {
      return workspace().tasks.find((task) => task.id === id) ?? null;
    },
    async insertTask(task) {
      const current = workspace();
      requireAvailableCategory(current, task.categoryId);
      const placements = deskPlacements(current);
      const cutoff = Date.parse(task.createdAt) - taskUndoMilliseconds;
      const reservedIds = new Set(
        current.tasks
          .filter(({ deletedAt }) => deletedAt === null || Date.parse(deletedAt) > cutoff)
          .map(({ id }) => id),
      );
      const occupied = new Set(
        placements.filter(({ taskId }) => reservedIds.has(taskId)).map(({ slot }) => slot),
      );
      let slot = 0;
      while (occupied.has(slot)) slot += 1;
      current.placements = [
        ...placements,
        { taskId: task.id, slot, x: null, y: null, layer: nextLayer(placements) },
      ];
      current.tasks.push(task);
      save(current);
    },
    async updateTask(task) {
      const current = workspace();
      if (task.status === 'todo' && !task.deletedAt)
        requireAvailableCategory(current, task.categoryId);
      current.tasks = current.tasks.map((candidate) =>
        candidate.id === task.id ? task : candidate,
      );
      save(current);
    },
  };
}
