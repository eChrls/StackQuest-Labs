package com.lab3;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest @AutoConfigureMockMvc
class MerchantSummaryTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;

    @AfterEach void remove() {
        db.update("DELETE FROM payment WHERE merchant_id IN ('T7A', 'T7B')");
        db.update("DELETE FROM merchant WHERE id IN ('T7A', 'T7B')");
    }

    private ResultActions summary(String merchant) throws Exception {
        return mvc.perform(get("/api/merchants/" + merchant + "/summary"));
    }

    @Test void countsAndAddsUpThePaymentsByStatus() throws Exception {
        summary("M1").andExpect(status().isOk())
                .andExpect(jsonPath("$.merchantId").value("M1"))
                .andExpect(jsonPath("$.merchantName").value("Northstar Market"))
                .andExpect(jsonPath("$.totalPayments").value(12))
                .andExpect(jsonPath("$.capturedCount").value(5))
                .andExpect(jsonPath("$.capturedAmount").value(625.50))
                .andExpect(jsonPath("$.pendingCount").value(3))
                .andExpect(jsonPath("$.pendingAmount").value(375.00))
                .andExpect(jsonPath("$.failedCount").value(2))
                .andExpect(jsonPath("$.refundedCount").value(2));
    }

    @Test void centsAreExact() throws Exception {
        db.update("INSERT INTO merchant VALUES ('T7A', 'Penny Store', true)");
        for (int i = 0; i < 10; i++) {
            db.update("INSERT INTO payment VALUES (?, 'T7A', 0.10, 'CAPTURED', now(), '')", UUID.randomUUID());
        }
        summary("T7A").andExpect(jsonPath("$.capturedCount").value(10)).andExpect(jsonPath("$.capturedAmount").value(1.0));
    }

    @Test void aMerchantWithoutPaymentsHasZeros() throws Exception {
        db.update("INSERT INTO merchant VALUES ('T7B', 'Brand New', true)");
        summary("T7B").andExpect(status().isOk())
                .andExpect(jsonPath("$.merchantName").value("Brand New"))
                .andExpect(jsonPath("$.totalPayments").value(0))
                .andExpect(jsonPath("$.capturedAmount").value(0.0))
                .andExpect(jsonPath("$.pendingAmount").value(0.0));
    }

    @Test void anUnknownMerchantIsNotFound() throws Exception {
        summary("NOPE").andExpect(status().isNotFound());
    }
}
