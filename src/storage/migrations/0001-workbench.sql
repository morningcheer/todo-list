CREATE TABLE category (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  colour TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  device_id TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE task (
  id TEXT NOT NULL PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  notes TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES category (id),
  priority TEXT NOT NULL CHECK (priority IN ('low', 'normal', 'high')),
  status TEXT NOT NULL CHECK (status IN ('todo', 'done')),
  planned_week_start TEXT CHECK (
    planned_week_start IS NULL OR (
      date(planned_week_start) IS planned_week_start AND
      strftime('%w', planned_week_start) = '1'
    )
  ),
  due_on TEXT CHECK (due_on IS NULL OR date(due_on) IS due_on),
  completed_at TEXT,
  completed_on TEXT CHECK (completed_on IS NULL OR date(completed_on) IS completed_on),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  device_id TEXT NOT NULL,
  deleted_at TEXT,
  CHECK (
    (status = 'todo' AND completed_at IS NULL AND completed_on IS NULL) OR
    (status = 'done' AND completed_at IS NOT NULL AND completed_on IS NOT NULL)
  )
);

CREATE INDEX task_category ON task (category_id);
CREATE INDEX task_archive ON task (completed_on) WHERE deleted_at IS NULL AND status = 'done';

CREATE TRIGGER task_category_on_insert
BEFORE INSERT ON task
WHEN NOT EXISTS (SELECT 1 FROM category WHERE id = NEW.category_id AND deleted_at IS NULL)
BEGIN
  SELECT RAISE(ABORT, 'task requires an available category');
END;

CREATE TRIGGER task_category_on_update
BEFORE UPDATE OF category_id ON task
WHEN NOT EXISTS (SELECT 1 FROM category WHERE id = NEW.category_id AND deleted_at IS NULL)
BEGIN
  SELECT RAISE(ABORT, 'task requires an available category');
END;

CREATE TABLE settings (
  key TEXT NOT NULL PRIMARY KEY,
  value TEXT NOT NULL
);
