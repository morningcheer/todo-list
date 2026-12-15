DROP TRIGGER category_referenced_on_delete;

CREATE TRIGGER category_referenced_on_delete
BEFORE UPDATE OF deleted_at ON category
WHEN OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'workspace requires at least one category')
  WHERE NOT EXISTS (SELECT 1 FROM category WHERE id <> OLD.id AND deleted_at IS NULL);
  SELECT RAISE(ABORT, 'category is still referenced by a task')
  WHERE EXISTS (
    SELECT 1 FROM task WHERE category_id = OLD.id AND deleted_at IS NULL AND status = 'todo'
  );
END;

DROP TRIGGER task_category_on_update;

CREATE TRIGGER task_category_on_update
BEFORE UPDATE OF category_id, deleted_at, status ON task
WHEN NEW.deleted_at IS NULL AND NEW.status = 'todo'
  AND NOT EXISTS (SELECT 1 FROM category WHERE id = NEW.category_id AND deleted_at IS NULL)
BEGIN
  SELECT RAISE(ABORT, 'task requires an available category');
END;
