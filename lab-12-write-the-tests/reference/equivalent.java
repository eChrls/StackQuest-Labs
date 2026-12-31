package com.example.parking;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** The same rules, written another way: cents and seconds instead of BigDecimal and Duration. */
public class ParkingFee {
    public BigDecimal fee(Instant entry, Instant exit, boolean electric, boolean lostTicket) {
        long nanos = entry.until(exit, ChronoUnit.NANOS);
        if (nanos < 0) {
            throw new IllegalArgumentException("a car cannot leave before it arrives");
        }
        long cents = 0;
        if (lostTicket) {
            cents = 3000;
        } else if (nanos > 900_000_000_000L) {
            long left = nanos;
            long day = 86_400_000_000_000L;
            while (left >= day) {
                cents += 1800;
                left -= day;
            }
            long inLastDay = 0;
            while (left > 0 && inLastDay < 1800) {
                inLastDay = Math.min(1800, inLastDay + 250);
                left -= 3_600_000_000_000L;
            }
            cents += inLastDay;
            if (electric) {
                cents = cents * 4 / 5;
            }
        }
        return BigDecimal.valueOf(cents, 2);
    }
}
