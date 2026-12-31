package com.lab3;

import com.lab3.domain.PaymentStatus;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Arrays;
import java.util.UUID;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;

/** Every pair of statuses, through the API. */
@SpringBootTest @AutoConfigureMockMvc
class StatusTransitionTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    private final UUID id = UUID.fromString("00000000-0000-0000-0006-000000000001");

    static Stream<org.junit.jupiter.params.provider.Arguments> everyChange() {
        return Arrays.stream(PaymentStatus.values()).flatMap(from -> Arrays.stream(PaymentStatus.values())
                .map(to -> org.junit.jupiter.params.provider.Arguments.of(from, to)));
    }

    @BeforeEach @AfterEach void remove() {
        db.update("DELETE FROM payment_audit WHERE payment_id = ?", id);
        db.update("DELETE FROM payment WHERE id = ?", id);
    }

    @ParameterizedTest(name = "{0} to {1}")
    @MethodSource("everyChange")
    void onlyAPendingPaymentCanBeCapturedOrFailed(PaymentStatus from, PaymentStatus to) throws Exception {
        db.update("INSERT INTO payment VALUES (?, 'M2', 10.00, ?, now(), 'Transition check')", id, from.name());
        boolean allowed = from == PaymentStatus.PENDING && (to == PaymentStatus.CAPTURED || to == PaymentStatus.FAILED);

        int answer = mvc.perform(patch("/api/payments/" + id + "/status").contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"" + to + "\"}")).andReturn().getResponse().getStatus();

        assertEquals(allowed ? 204 : 409, answer);
        assertEquals((allowed ? to : from).name(), db.queryForObject("SELECT status FROM payment WHERE id = ?", String.class, id));
        assertEquals(allowed ? 1 : 0, db.queryForObject("SELECT count(*) FROM payment_audit WHERE payment_id = ?", Integer.class, id));
    }
}
