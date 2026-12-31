package com.example.lab4;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class I2CloseRulesTest extends SupportRequestApiTest {

    @Test
    void anInactiveCustomerIsForbidden() throws Exception {
        UUID id = openRequest(INACTIVE_CUSTOMER, "LOW");

        close(id, VALID_BODY).andExpect(status().isForbidden());

        assertEquals("OPEN", storedStatus(id), "status in the database");
    }

    @Test
    void anUnknownRequestIsNotFound() throws Exception {
        close(UUID.randomUUID(), VALID_BODY).andExpect(status().isNotFound());
    }

    @Test
    void aBlankSubjectIsRejected() throws Exception {
        assertRejected("{\"subject\":\"   \",\"priority\":\"LOW\"}");
    }

    @Test
    void aMissingSubjectIsRejected() throws Exception {
        assertRejected("{\"priority\":\"LOW\"}");
    }

    @Test
    void aSubjectLongerThan200CharactersIsRejected() throws Exception {
        assertRejected("{\"subject\":\"" + "x".repeat(201) + "\",\"priority\":\"LOW\"}");
    }

    @Test
    void anUnknownPriorityIsRejected() throws Exception {
        assertRejected("{\"subject\":\"Printer is down\",\"priority\":\"URGENT\"}");
    }

    @Test
    void guardAValidRequestOfAnActiveCustomerIsClosed() throws Exception {
        UUID id = openRequest(ACTIVE_CUSTOMER, "LOW");

        close(id, VALID_BODY).andExpect(status().isOk());

        assertEquals("CLOSED", storedStatus(id), "status in the database");
    }

    private void assertRejected(String body) throws Exception {
        UUID id = openRequest(ACTIVE_CUSTOMER, "LOW");

        close(id, body).andExpect(status().isBadRequest());

        assertEquals("OPEN", storedStatus(id), "status in the database");
    }
}
