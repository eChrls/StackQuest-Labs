package com.example.lab4;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class E1HighPriorityTest extends SupportRequestApiTest {

    @Test
    void aHighPriorityRequestIsClosedAndStored() throws Exception {
        UUID id = openRequest(ACTIVE_CUSTOMER, "HIGH");

        close(id, VALID_BODY).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CLOSED"));

        assertEquals("CLOSED", storedStatus(id), "status in the database");
    }

    @Test
    void guardALowPriorityRequestIsStillClosed() throws Exception {
        UUID id = openRequest(ACTIVE_CUSTOMER, "LOW");

        close(id, VALID_BODY).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CLOSED"));

        assertEquals("CLOSED", storedStatus(id), "status in the database");
    }
}
