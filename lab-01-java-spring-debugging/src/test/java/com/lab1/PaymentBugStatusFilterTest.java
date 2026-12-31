package com.lab1;

import com.lab1.domain.Merchant;
import com.lab1.domain.Payment;
import com.lab1.domain.PaymentStatus;
import com.lab1.repository.MerchantRepository;
import com.lab1.repository.PaymentRepository;
import com.lab1.service.PaymentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PaymentBugStatusFilterTest {
    @Autowired private MerchantRepository merchantRepository;
    @Autowired private PaymentRepository paymentRepository;
    @Autowired private PaymentService paymentService;
    @Autowired private MockMvc mockMvc;

    @Test void shouldReturnOnlyCapturedPayments() {
        Merchant merchant = merchantRepository.save(new Merchant("M-FILTER", "Filter Merchant"));
        paymentRepository.save(new Payment(UUID.randomUUID(), merchant, new BigDecimal("10.00"), PaymentStatus.CAPTURED, "C1", Instant.now()));
        paymentRepository.save(new Payment(UUID.randomUUID(), merchant, new BigDecimal("20.00"), PaymentStatus.FAILED, "F1", Instant.now()));
        List<Payment> payments = paymentService.getPaymentsByMerchant(merchant.getId(), PaymentStatus.CAPTURED);
        assertEquals(1, payments.size());
        assertEquals(2, paymentService.getPaymentsByMerchant(merchant.getId(), null).size());
    }

    @Test void statusParameterFiltersTheHttpResponse() throws Exception {
        mockMvc.perform(get("/api/merchants/M1/payments").param("status", "FAILED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].status").value(everyItem(is("FAILED"))))
                .andExpect(jsonPath("$[*].id").value(hasItem("33333333-3333-4333-8333-333333333333")));
    }

    @Test void unknownStatusIsABadRequest() throws Exception {
        mockMvc.perform(get("/api/merchants/M1/payments").param("status", "UNKNOWN"))
                .andExpect(status().isBadRequest());
    }
}
