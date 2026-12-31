package com.example.parking;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** Your tests. Add as many as you need, in this file or in new files of this package. */
class ParkingFeeTest {
    private static final Instant ENTRY = Instant.parse("2026-03-02T09:00:00Z");
    private final ParkingFee parking = new ParkingFee();

    private BigDecimal feeAfter(Duration stay) {
        return parking.fee(ENTRY, ENTRY.plus(stay), false, false);
    }

    @Test
    void halfAnHourCostsOneHour() {
        assertEquals(new BigDecimal("2.50"), feeAfter(Duration.ofMinutes(30)));
    }

    // TODO: add the tests that are missing.
}
