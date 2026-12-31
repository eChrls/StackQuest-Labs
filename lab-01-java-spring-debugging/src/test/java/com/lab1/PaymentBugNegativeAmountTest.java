package com.lab1;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PaymentBugNegativeAmountTest {
    @Autowired private MockMvc mockMvc;

    @Test void shouldRejectZeroAndNegativeAmount() throws Exception {
        for (String amount : new String[]{"0.00", "-10.00"}) {
            String payload = "{\"merchantId\":\"M1\",\"amount\":" + amount
                    + ",\"status\":\"CAPTURED\",\"providerReference\":\"VALID-REF\"}";
            mockMvc.perform(post("/api/payments").contentType(MediaType.APPLICATION_JSON).content(payload))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test void shouldAcceptTheSmallestPositiveAmount() throws Exception {
        mockMvc.perform(post("/api/payments").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"merchantId\":\"M2\",\"amount\":0.01,\"status\":\"CAPTURED\",\"providerReference\":\"VALID-REF\"}"))
                .andExpect(status().isCreated());
    }
}
