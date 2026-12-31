package com.lab1;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PaymentControllerSmokeTest {
    @Autowired private MockMvc mockMvc;

    @Test void merchantsEndpointHandlesNullableProviderReference() throws Exception {
        mockMvc.perform(get("/api/merchants/M1/payments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.status=='PENDING')]").isNotEmpty())
                // Ausente o null, pero nunca inventada.
                .andExpect(jsonPath("$[?(@.status=='PENDING')].providerReference").value(everyItem(nullValue())))
                .andExpect(jsonPath("$[?(@.id=='11111111-1111-4111-8111-111111111111')].providerReference").value("PROVIDER-123"));
    }
}
