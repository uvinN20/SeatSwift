package com.bookingSeatApplication.dao;

import com.bookingSeatApplication.dto.PassengerBookingDto;
import com.bookingSeatApplication.model.Booking;

import java.util.List;

public interface BookingDao {

    /** True when an active booking already holds this seat on this schedule. */
    boolean isSeatAlreadyBooked(int scheduleId, int seatId);

    /** True when the seat physically belongs to the bus running this schedule. */
    boolean isSeatOnScheduleBus(int scheduleId, int seatId);

    int saveBooking(Booking booking);

    int expireUnpaidBookings(java.time.Instant now);

    /** Clears the first-slip deadline only if the booking is still pending and the deadline has not passed. */
    int clearDeadlineForFirstSlip(int bookingId, java.time.Instant now);

    int cancelOwnedUpcoming(int bookingId, int passengerId, java.time.LocalDateTime now);

    /** Updates contact fields only for the owner of a live booking before departure. */
    int updateOwnedUpcomingDetails(int bookingId, int passengerId, String passengerName, String phoneNumber,
                                   java.time.LocalDateTime now);

    Booking findById(int bookingId);

    List<Booking> getAllBookings();

    List<PassengerBookingDto> findPassengerBookings(int passengerId);

    void updateBookingReference(int bookingId, String bookingReference);

    /** Atomic PENDING_PAYMENT -> CONFIRMED. Returns rows changed (0 when the booking was not pending). */
    int confirmIfPendingPayment(int bookingId);
}
