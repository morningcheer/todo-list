CREATE TABLE desk_placement (
  task_id TEXT NOT NULL PRIMARY KEY REFERENCES task (id),
  slot INTEGER NOT NULL CHECK (slot >= 0),
  x INTEGER CHECK (x >= 0),
  y INTEGER CHECK (y >= 0),
  layer INTEGER NOT NULL CHECK (layer >= 0),
  updated_at TEXT NOT NULL,
  device_id TEXT NOT NULL,
  deleted_at TEXT,
  CHECK ((x IS NULL) = (y IS NULL))
);

INSERT INTO desk_placement (task_id, slot, layer, updated_at, device_id)
SELECT id,
  row_number() OVER (ORDER BY created_at, id) - 1,
  row_number() OVER (ORDER BY created_at, id),
  updated_at, device_id
FROM task;

CREATE TRIGGER task_create_desk_placement
AFTER INSERT ON task
BEGIN
  INSERT INTO desk_placement (task_id, slot, layer, updated_at, device_id)
  SELECT
    NEW.id,
    (
      SELECT min(candidate) FROM (
        SELECT 0 AS candidate
        UNION SELECT slot + 1 FROM desk_placement
      )
      WHERE candidate NOT IN (
        SELECT slot FROM desk_placement
        JOIN task ON task.id = desk_placement.task_id
        WHERE x IS NULL AND task.status = 'todo' AND task.deleted_at IS NULL
      )
    ),
    COALESCE(MAX(layer), 0) + 1,
    NEW.updated_at,
    NEW.device_id
  FROM desk_placement;
END;
