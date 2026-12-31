package com.lab1;

import com.lab1.domain.Merchant;
import com.lab1.domain.Payment;
import com.lab1.domain.PaymentStatus;
import com.lab1.repository.MerchantRepository;
import com.lab1.repository.PaymentRepository;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Ticket A1: measures the work done, not the time it takes. */
@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MerchantSummaryPerformanceTest {
    @Autowired private MockMvc mockMvc;
    @Autowired private MerchantRepository merchantRepository;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private EntityManagerFactory entityManagerFactory;

    @Test void summaryDoesNotLoadPaymentsIntoMemory() throws Exception {
        Merchant merchant = merchantRepository.save(new Merchant("M-VOLUME", "Volume Merchant"));
        List<Payment> payments = new ArrayList<>();
        for (int i = 0; i < 200; i++) {
            PaymentStatus status = i % 4 == 0 ? PaymentStatus.FAILED : PaymentStatus.CAPTURED;
            payments.add(new Payment(UUID.randomUUID(), merchant, new BigDecimal("0.10"), status, "REF", Instant.now()));
        }
        paymentRepository.saveAll(payments);
        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();

        mockMvc.perform(get("/api/merchants/M-VOLUME/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.capturedCount").value(150))
                .andExpect(jsonPath("$.capturedTotal").value(15.00))
                .andExpect(jsonPath("$.failedCount").value(50));

        assertEquals(0, statistics.getEntityStatistics(Payment.class.getName()).getLoadCount(),
                "Payment entities loaded into memory");
    }
}
