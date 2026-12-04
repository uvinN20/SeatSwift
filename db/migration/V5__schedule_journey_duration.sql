-- Legacy schedules are assigned a one-hour estimate; owners can replace it with the actual journey duration.
DROP PROCEDURE IF EXISTS migrate_schedule_duration;
DELIMITER //
CREATE PROCEDURE migrate_schedule_duration()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
      AND table_name='schedules' AND column_name='journey_duration_minutes') THEN
    ALTER TABLE schedules ADD COLUMN journey_duration_minutes INT NOT NULL DEFAULT 60;
  END IF;
END//
DELIMITER ;
CALL migrate_schedule_duration();
DROP PROCEDURE migrate_schedule_duration;
