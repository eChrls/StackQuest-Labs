package com.example.lab4;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Calls the real endpoint and reads the database. Every test creates its own request. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
abstract class SupportRequestApiTest {

    static final String ACTIVE_CUSTOMER = "11111111-1111-1111-1111-111111111111";
    static final String INACTIVE_CUSTOMER = "22222222-2222-2222-2222-222222222222";
    static final String VALID_BODY = "{\"subject\":\"Printer is down\",\"priority\":\"LOW\"}";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    UUID openRequest(String customer, String priority) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO support_request VALUES (?, ?::uuid, 'Test request', ?, 'OPEN')", id, customer, priority);
        return id;
    }

    ResultActions close(UUID id, String body) throws Exception {
        return mvc.perform(post("/api/support-requests/{id}/close", id).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    String storedStatus(UUID id) {
        return jdbc.queryForObject("SELECT status FROM support_request WHERE id = ?", String.class, id);
    }
}
