package com.bookingSeatApplication.service;

import com.bookingSeatApplication.dao.impl.ScheduleDaoImpl;
import com.bookingSeatApplication.dto.ScheduleRequestDto;
import com.bookingSeatApplication.exception.ConflictException;
import com.bookingSeatApplication.service.impl.ScheduleServiceImpl;
import com.bookingSeatApplication.service.ScheduleService;
import org.h2.jdbcx.JdbcDataSource;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.annotation.EnableTransactionManagement;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class ScheduleServiceTest {
    @Configuration
    @EnableTransactionManagement
    @Import({ScheduleServiceImpl.class, ScheduleDaoImpl.class, BookingWindow.class, ScheduleConflictGuard.class})
    static class Config {
        @Bean DataSource dataSource() {
            var ds = new JdbcDataSource();
            ds.setURL("jdbc:h2:mem:admin-schedules" + UUID.randomUUID() + ";MODE=MySQL;DB_CLOSE_DELAY=-1");
            return ds;
        }
        @Bean JdbcTemplate jdbcTemplate(DataSource ds) { return new JdbcTemplate(ds); }
        @Bean DataSourceTransactionManager transactionManager(DataSource ds) { return new DataSourceTransactionManager(ds); }
        @Bean Clock clock() { return Clock.fixed(Instant.parse("2026-10-21T02:30:00Z"), ZoneId.of("Asia/Colombo")); }
    }

    private AnnotationConfigApplicationContext context;
    private JdbcTemplate db;
    private ScheduleService service;
    private final LocalDate travelDate = LocalDate.of(2026, 10, 22);

    @BeforeEach void setUp() {
        context = new AnnotationConfigApplicationContext(Config.class);
        db = context.getBean(JdbcTemplate.class);
        service = context.getBean(ScheduleService.class);
        String schema = """
            CREATE TABLE routes(route_id INT PRIMARY KEY,source VARCHAR(80),destination VARCHAR(80));
            INSERT INTO routes VALUES (1,'Colombo','Kandy'),(2,'Galle','Matara');
            CREATE TABLE buses(bus_id INT PRIMARY KEY,route_id INT,total_seats INT);
            INSERT INTO buses VALUES (1,1,40),(2,2,40);
            CREATE TABLE schedules(schedule_id INT AUTO_INCREMENT PRIMARY KEY,route_id INT,bus_id INT,travel_date DATE,departure_time TIME,journey_duration_minutes INT NOT NULL DEFAULT 60,price DECIMAL(10,2));
            """;
        for (String statement : schema.split(";")) if (!statement.isBlank()) db.execute(statement);
    }

    @AfterEach void close() { context.close(); }

    private ScheduleRequestDto request(int routeId, int busId, String time, int duration) {
        var request = new ScheduleRequestDto();
        request.setRouteId(routeId);
        request.setBusId(busId);
        request.setTravelDate(travelDate);
        request.setDepartureTime(LocalTime.parse(time));
        request.setJourneyDurationMinutes(duration);
        request.setPrice(new BigDecimal("1500.00"));
        return request;
    }

    @Test void adminScheduleUsesActualBusRouteAndPersistsJourneyDuration() {
        service.addSchedule(request(1, 1, "09:00", 120));
        assertEquals(120, db.queryForObject("SELECT journey_duration_minutes FROM schedules", Integer.class));
        assertThrows(IllegalArgumentException.class, () -> service.addSchedule(request(1, 2, "13:00", 60)));
        assertEquals(1, db.queryForObject("SELECT COUNT(*) FROM schedules", Integer.class));
    }

    @Test void adminCannotCreateOverlappingBusDeparturesButCanUseExactTurnaroundBoundary() {
        service.addSchedule(request(1, 1, "09:00", 120));
        assertThrows(ConflictException.class, () -> service.addSchedule(request(1, 1, "11:29", 30)));
        service.addSchedule(request(1, 1, "11:30", 60));
        assertEquals(2, db.queryForObject("SELECT COUNT(*) FROM schedules", Integer.class));
    }

    @Test void adminJourneyDurationMustBeWithinTheSupportedRange() {
        assertThrows(IllegalArgumentException.class, () -> service.addSchedule(request(1, 1, "09:00", 14)));
        assertThrows(IllegalArgumentException.class, () -> service.addSchedule(request(1, 1, "09:00", 1441)));
        assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM schedules", Integer.class));
    }
}
