package com.lab3.provider;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Stands for the external payment provider: do not change it.
 * Each call takes money, takes a while, and cannot be undone by rolling back a transaction of ours.
 */
@Component
public class PaymentProvider {
    private final JdbcTemplate db;

    public PaymentProvider(JdbcTemplate db) {
        this.db = db;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public String charge(UUID paymentId, BigDecimal amount) {
        String reference = "ch_" + UUID.randomUUID().toString().replace("-", "");
        db.update("INSERT INTO provider_charge VALUES (?, ?, ?, now())", reference, paymentId, amount);
        try {
            Thread.sleep(700);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return reference;
    }
}
