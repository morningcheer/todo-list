-- Keep the five-second task deletion undo window protected by the same write
-- that retires a category. The category's deleted_at is supplied by the workbench clock.
CREATE TRIGGER category_referenced_on_delete
BEFORE UPDATE OF deleted_at ON category
WHEN OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL AND EXISTS (
  SELECT 1 FROM task WHERE category_id = OLD.id AND (
    deleted_at IS NULL OR deleted_at > strftime('%Y-%m-%dT%H:%M:%fZ', NEW.deleted_at, '-5 seconds')
  )
)
BEGIN
  SELECT RAISE(ABORT, 'category is still referenced by a task');
END;

DROP TRIGGER task_category_on_update;

CREATE TRIGGER task_category_on_update
BEFORE UPDATE OF category_id, deleted_at ON task
WHEN NOT EXISTS (SELECT 1 FROM category WHERE id = NEW.category_id AND deleted_at IS NULL)
BEGIN
  SELECT RAISE(ABORT, 'task requires an available category');
END;
