package com.bookingSeatApplication.service;

import java.time.Clock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import com.bookingSeatApplication.dao.BookingDao;

@Component
public class BookingExpiry {
    private final BookingDao bookings;
    private final Clock clock;

    public BookingExpiry(BookingDao bookings, Clock clock) {
        this.bookings = bookings;
        this.clock = clock;
    }

    @Scheduled(fixedDelay = 5000)
    public void releaseOverdueSeats() {
        bookings.expireUnpaidBookings(clock.instant());
    }
}
