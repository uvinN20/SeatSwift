package com.bookingSeatApplication.service;

import com.bookingSeatApplication.exception.ConflictException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

/** Shared bus locking and journey-window checks for every schedule writer. */
@Component
public class ScheduleConflictGuard {
    private record ExistingTrip(LocalDateTime start, int durationMinutes) {}

    private final JdbcTemplate db;

    public ScheduleConflictGuard(JdbcTemplate db) {
        this.db = db;
    }

    /** Serializes schedule writes for a bus and returns its configured route, or null when absent. */
    public Integer lockBusAndGetRoute(int busId) {
        List<Integer> routeIds = db.queryForList("SELECT route_id FROM buses WHERE bus_id=? FOR UPDATE", Integer.class, busId);
        return routeIds.isEmpty() ? null : routeIds.getFirst();
    }

    public void rejectOverlap(int busId, LocalDate date, LocalTime departure, int durationMinutes, Integer excludedScheduleId) {
        String sql = "SELECT travel_date,departure_time,journey_duration_minutes FROM schedules WHERE bus_id=? " +
            (excludedScheduleId == null ? "" : "AND schedule_id<>? ") + "FOR UPDATE";
        RowMapper<ExistingTrip> mapper = (r,n) -> new ExistingTrip(
            LocalDateTime.of(r.getDate("travel_date").toLocalDate(), r.getTime("departure_time").toLocalTime()),
            r.getInt("journey_duration_minutes"));
        List<ExistingTrip> existing = excludedScheduleId == null
            ? db.query(sql, mapper, busId)
            : db.query(sql, mapper, busId, excludedScheduleId);

        LocalDateTime start = LocalDateTime.of(date, departure);
        LocalDateTime end = start.plusMinutes(durationMinutes + 30L);
        for (ExistingTrip trip : existing) {
            LocalDateTime existingEnd = trip.start().plusMinutes(trip.durationMinutes() + 30L);
            if (start.isBefore(existingEnd) && end.isAfter(trip.start()))
                throw new ConflictException("This departure overlaps another trip for this bus. Include the journey duration and 30-minute turnaround.");
        }
    }
}
