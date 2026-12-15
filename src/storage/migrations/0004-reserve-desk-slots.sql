-- Replace the allocator without changing saved desk placements.
DROP TRIGGER task_create_desk_placement;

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
        WHERE task.deleted_at IS NULL
          OR task.deleted_at > strftime('%Y-%m-%dT%H:%M:%fZ', NEW.created_at, '-5 seconds')
      )
    ),
    COALESCE(MAX(layer), 0) + 1,
    NEW.updated_at,
    NEW.device_id
  FROM desk_placement;
END;
