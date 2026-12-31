package com.lab1;

import com.lab1.domain.Merchant;
import com.lab1.domain.Payment;
import com.lab1.domain.PaymentStatus;
import com.lab1.repository.MerchantRepository;
import com.lab1.repository.PaymentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Ticket I2: contract of GET /api/merchants/{id}/summary. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MerchantSummaryTest {
    @Autowired private MockMvc mockMvc;
    @Autowired private MerchantRepository merchantRepository;
    @Autowired private PaymentRepository paymentRepository;

    @Test void summaryCountsAndAddsOnlyTheRelevantPayments() throws Exception {
        Merchant merchant = merchantRepository.save(new Merchant("M-SUMMARY", "Summary Merchant"));
        save(merchant, "100.10", PaymentStatus.CAPTURED);
        save(merchant, "50.20", PaymentStatus.CAPTURED);
        save(merchant, "30.00", PaymentStatus.FAILED);
        save(merchant, "25.00", PaymentStatus.PENDING);
        save(merchant, "10.00", PaymentStatus.REFUNDED);

        mockMvc.perform(get("/api/merchants/M-SUMMARY/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.merchantId").value("M-SUMMARY"))
                .andExpect(jsonPath("$.capturedCount").value(2))
                .andExpect(jsonPath("$.capturedTotal").value(150.30))
                .andExpect(jsonPath("$.failedCount").value(1));
    }

    @Test void merchantWithoutPaymentsReturnsZeros() throws Exception {
        merchantRepository.save(new Merchant("M-EMPTY", "Empty Merchant"));

        mockMvc.perform(get("/api/merchants/M-EMPTY/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.capturedCount").value(0))
                .andExpect(jsonPath("$.capturedTotal").value(0))
                .andExpect(jsonPath("$.failedCount").value(0));
    }

    @Test void unknownMerchantIsNotFoundWithAMessage() throws Exception {
        mockMvc.perform(get("/api/merchants/M-MISSING/summary"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    private void save(Merchant merchant, String amount, PaymentStatus status) {
        paymentRepository.save(new Payment(UUID.randomUUID(), merchant, new BigDecimal(amount), status, "REF", Instant.now()));
    }
}
