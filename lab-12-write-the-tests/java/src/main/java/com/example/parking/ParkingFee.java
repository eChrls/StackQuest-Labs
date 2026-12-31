package com.example.parking;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;

/** What a car pays when it leaves the car park. The rules are in the statement of the exercise. */
public class ParkingFee {
    private static final Duration FREE = Duration.ofMinutes(15);
    private static final Duration DAY = Duration.ofHours(24);
    private static final BigDecimal HOUR_PRICE = new BigDecimal("2.50");
    private static final BigDecimal DAY_MAXIMUM = new BigDecimal("18.00");
    private static final BigDecimal LOST_TICKET = new BigDecimal("30.00");
    private static final BigDecimal ELECTRIC_FACTOR = new BigDecimal("0.80");

    public BigDecimal fee(Instant entry, Instant exit, boolean electric, boolean lostTicket) {
        if (exit.isBefore(entry)) {
            throw new IllegalArgumentException("exit is before entry");
        }
        if (lostTicket) {
            return LOST_TICKET;
        }
        Duration stay = Duration.between(entry, exit);
        if (stay.compareTo(FREE) <= 0) {
            return BigDecimal.ZERO.setScale(2);
        }
        BigDecimal total = DAY_MAXIMUM.multiply(BigDecimal.valueOf(stay.dividedBy(DAY)))
                .add(period(stay.minus(DAY.multipliedBy(stay.dividedBy(DAY)))));
        if (electric) {
            total = total.multiply(ELECTRIC_FACTOR);
        }
        return total.setScale(2, RoundingMode.HALF_UP);
    }

    /** The price of up to 24 hours. */
    private BigDecimal period(Duration time) {
        long hours = time.plusHours(1).minusNanos(1).toHours();
        return HOUR_PRICE.multiply(BigDecimal.valueOf(hours)).min(DAY_MAXIMUM);
    }
}
