import type { Category } from '../domain/types';
import { CategoryInUseError, LastCategoryError, type WorkbenchData } from '../game/workbench';
import type { StorageAdapter } from './types';

export function createSqliteCategories(
  database: Pick<StorageAdapter, 'all' | 'run'>,
): Pick<
  WorkbenchData,
  | 'listCategories'
  | 'insertCategory'
  | 'updateCategory'
  | 'deleteCategory'
  | 'listOpenTaskCategoryIds'
  | 'listRetiredCategories'
  | 'getCaptureCategoryId'
  | 'setCaptureCategoryId'
> {
  return {
    listCategories: () =>
      database.all<Category>(`
        SELECT id, name, colour, updated_at AS updatedAt, device_id AS deviceId, deleted_at AS deletedAt
        FROM category WHERE deleted_at IS NULL ORDER BY id
      `),
    listOpenTaskCategoryIds: () =>
      database.all<{ categoryId: string }>(
        `SELECT DISTINCT category_id AS categoryId FROM task
         WHERE deleted_at IS NULL AND status = 'todo'`,
      ),
    listRetiredCategories: () =>
      database.all<Category>(`
        SELECT id, name, colour, updated_at AS updatedAt, device_id AS deviceId, deleted_at AS deletedAt
        FROM category WHERE deleted_at IS NOT NULL
      `),
    insertCategory: (category) =>
      database.run(
        `INSERT INTO category (id, name, colour, updated_at, device_id)
        VALUES ($1, $2, $3, $4, $5)`,
        [category.id, category.name, category.colour, category.updatedAt, category.deviceId],
      ),
    updateCategory: (category) =>
      database.run(
        `UPDATE category SET name = $2, colour = $3, updated_at = $4
        WHERE id = $1 AND deleted_at IS NULL`,
        [category.id, category.name, category.colour, category.updatedAt],
      ),
    async deleteCategory(id, deletedAt) {
      try {
        await database.run(
          `UPDATE category SET deleted_at = $2, updated_at = $2
          WHERE id = $1 AND deleted_at IS NULL`,
          [id, deletedAt],
        );
      } catch (error) {
        if (String(error).includes('workspace requires at least one category')) {
          throw new LastCategoryError();
        }
        if (String(error).includes('category is still referenced by a task')) {
          throw new CategoryInUseError();
        }
        throw error;
      }
    },
    async getCaptureCategoryId() {
      const [setting] = await database.all<{ value: string }>(
        `SELECT value FROM settings WHERE key = 'captureCategoryId'`,
      );
      return setting?.value ?? null;
    },
    setCaptureCategoryId: (id) =>
      database.run(
        `INSERT INTO settings (key, value) VALUES ('captureCategoryId', $1)
        ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
        [id],
      ),
  };
}
