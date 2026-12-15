import type { DeskPlacement } from '../domain/desk-placement';
import type { Task } from '../domain/types';
import type { WorkbenchData } from '../game/workbench';
import { createSqliteCategories } from './sqlite-categories';
import type { StorageAdapter } from './types';

const taskColumns = `
  id, title, notes, category_id AS categoryId, priority, status,
  planned_week_start AS plannedWeekStart, due_on AS dueOn,
  completed_at AS completedAt, completed_on AS completedOn,
  created_at AS createdAt, updated_at AS updatedAt, device_id AS deviceId, deleted_at AS deletedAt
`;

export function createSqliteWorkbenchData(
  database: Pick<StorageAdapter, 'all' | 'run'>,
): WorkbenchData {
  return {
    listDeskPlacements: () =>
      database.all<DeskPlacement>(
        'SELECT task_id AS taskId, slot, x, y, layer FROM desk_placement',
      ),
    async moveDeskSlip(taskId, point, updatedAt) {
      await database.run(
        `UPDATE desk_placement SET x = $2, y = $3, updated_at = $4,
          layer = (SELECT COALESCE(MAX(layer), 0) + 1 FROM desk_placement)
          WHERE task_id = $1`,
        [taskId, point.x, point.y, updatedAt],
      );
      const [placement] = await database.all<DeskPlacement>(
        'SELECT task_id AS taskId, slot, x, y, layer FROM desk_placement WHERE task_id = $1',
        [taskId],
      );
      if (!placement) throw new Error('Desk position is unavailable');
      return placement;
    },
    async initialize(deviceId, categories) {
      await database.run(
        `INSERT INTO settings (key, value) VALUES ('deviceId', $1)
        ON CONFLICT (key) DO NOTHING`,
        [deviceId],
      );
      const [setting] = await database.all<{ value: string }>(
        `SELECT value FROM settings WHERE key = 'deviceId'`,
      );
      if (!setting) throw new Error('Workspace device ID is unavailable');

      for (const category of categories) {
        await database.run(
          `INSERT INTO category (id, name, colour, updated_at, device_id)
          VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING`,
          [category.id, category.name, category.colour, category.updatedAt, setting.value],
        );
      }
      return setting.value;
    },
    ...createSqliteCategories(database),
    listTasks: () =>
      database.all<Task>(
        `SELECT ${taskColumns} FROM task WHERE deleted_at IS NULL ORDER BY created_at, id`,
      ),
    async findTask(id) {
      const [task] = await database.all<Task>(`SELECT ${taskColumns} FROM task WHERE id = $1`, [
        id,
      ]);
      return task ?? null;
    },
    insertTask: (task) =>
      database.run(
        `INSERT INTO task (
          id, title, notes, category_id, priority, status, planned_week_start, due_on,
          completed_at, completed_on, created_at, updated_at, device_id, deleted_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          task.id,
          task.title,
          task.notes,
          task.categoryId,
          task.priority,
          task.status,
          task.plannedWeekStart,
          task.dueOn,
          task.completedAt,
          task.completedOn,
          task.createdAt,
          task.updatedAt,
          task.deviceId,
          task.deletedAt,
        ],
      ),
    updateTask: (task) =>
      database.run(
        `UPDATE task SET title = $2, notes = $3, category_id = $4, priority = $5, status = $6,
          planned_week_start = $7, due_on = $8, completed_at = $9, completed_on = $10,
          updated_at = $11, deleted_at = $12 WHERE id = $1`,
        [
          task.id,
          task.title,
          task.notes,
          task.categoryId,
          task.priority,
          task.status,
          task.plannedWeekStart,
          task.dueOn,
          task.completedAt,
          task.completedOn,
          task.updatedAt,
          task.deletedAt,
        ],
      ),
  };
}
