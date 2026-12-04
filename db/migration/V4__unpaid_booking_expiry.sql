-- New bookings write a UTC deadline. Existing rows retain NULL and keep their previous behavior.
DROP PROCEDURE IF EXISTS migrate_booking_expiry;
DELIMITER //
CREATE PROCEDURE migrate_booking_expiry()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
      AND table_name='bookings' AND column_name='expires_at') THEN
    ALTER TABLE bookings ADD COLUMN expires_at DATETIME(6) NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE()
      AND table_name='bookings' AND index_name='idx_bookings_expiry') THEN
    ALTER TABLE bookings
      DROP CHECK chk_booking_status,
      ADD CONSTRAINT chk_booking_status_with_expiry
        CHECK (booking_status IN ('PENDING_PAYMENT','CONFIRMED','CANCELLED','EXPIRED')),
      MODIFY COLUMN active_seat_id INT GENERATED ALWAYS AS
        (IF(booking_status IN ('CANCELLED','EXPIRED'), NULL, seat_id)) STORED,
      ADD INDEX idx_bookings_expiry (booking_status, expires_at);
  END IF;
END//
DELIMITER ;
CALL migrate_booking_expiry();
DROP PROCEDURE migrate_booking_expiry;
