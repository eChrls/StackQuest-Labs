package com.lab3;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

// No @Transactional: simultaneous requests need their own transactions.
@SpringBootTest @AutoConfigureMockMvc
class ChargeOnceTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;

    record Answer(int status, String reference) {}

    @BeforeEach void merchant() {
        db.update("INSERT INTO merchant VALUES ('A2T', 'Charge Test', true) ON CONFLICT DO NOTHING");
    }

    @AfterEach void repairProvider() {
        db.execute("ALTER TABLE provider_charge DROP CONSTRAINT IF EXISTS provider_down");
    }

    private UUID pending() {
        UUID id = UUID.randomUUID();
        db.update("INSERT INTO payment VALUES (?, 'A2T', 10.00, 'PENDING', now(), 'Charge check')", id);
        return id;
    }

    private static String key() { return UUID.randomUUID().toString(); }

    private Answer charge(UUID id, String key) {
        try {
            var request = post("/api/payments/" + id + "/charge");
            if (key != null) request.header("Idempotency-Key", key);
            var response = mvc.perform(request).andReturn().getResponse();
            String body = response.getContentAsString();
            return new Answer(response.getStatus(), response.getStatus() == 200 ? JsonPath.read(body, "$.providerReference") : null);
        } catch (Exception e) {
            return new Answer(500, null);
        }
    }

    /** All the requests start at the same time. */
    private List<Answer> together(int times, java.util.function.IntFunction<Answer> request) throws Exception {
        var pool = Executors.newFixedThreadPool(times);
        try {
            var start = new CountDownLatch(1);
            List<Future<Answer>> running = new ArrayList<>();
            for (int i = 0; i < times; i++) {
                int n = i;
                running.add(pool.submit(() -> { start.await(); return request.apply(n); }));
            }
            start.countDown();
            List<Answer> answers = new ArrayList<>();
            for (var future : running) answers.add(future.get(30, TimeUnit.SECONDS));
            return answers;
        } finally {
            pool.shutdownNow();
        }
    }

    private int charges(UUID id) { return db.queryForObject("SELECT count(*) FROM provider_charge WHERE payment_id = ?", Integer.class, id); }
    private String status(UUID id) { return db.queryForObject("SELECT status FROM payment WHERE id = ?", String.class, id); }
    private int history(UUID id) { return db.queryForObject("SELECT count(*) FROM payment_audit WHERE payment_id = ?", Integer.class, id); }

    @Test void chargesAPendingPayment() {
        UUID id = pending();

        Answer answer = charge(id, key());

        assertEquals(200, answer.status());
        assertTrue(answer.reference().startsWith("ch_"));
        assertEquals(1, charges(id));
        assertEquals("CAPTURED", status(id));
        assertEquals(1, history(id));
    }

    @Test void aRepeatedRequestGetsTheSameAnswerWithoutChargingAgain() {
        UUID id = pending();
        String key = key();

        Answer first = charge(id, key);
        Answer second = charge(id, key);

        assertEquals(first, second);
        assertEquals(200, second.status());
        assertEquals(1, charges(id));
        assertEquals(1, history(id));
    }

    @Test void theSameRequestArrivingSeveralTimesAtOnceChargesOnce() throws Exception {
        UUID id = pending();
        String key = key();

        List<Answer> answers = together(6, n -> charge(id, key));

        assertEquals(1, charges(id), "charges");
        assertEquals(1, answers.stream().distinct().count(), "every copy gets the same answer: " + answers);
        assertEquals(200, answers.get(0).status());
        assertEquals(1, history(id));
    }

    @Test void twoScreensChargingTheSamePaymentAtOnceChargeItOnce() throws Exception {
        UUID id = pending();

        List<Answer> answers = together(6, n -> charge(id, key()));

        assertEquals(1, charges(id), "charges");
        assertEquals(1, answers.stream().filter(a -> a.status() == 200).count(), answers.toString());
        assertEquals(5, answers.stream().filter(a -> a.status() == 409).count(), answers.toString());
    }

    @Test void aChargedPaymentRejectsANewRequest() {
        UUID id = pending();
        charge(id, key());

        assertEquals(409, charge(id, key()).status());
        assertEquals(1, charges(id));
    }

    @Test void aKeyBelongsToOnePayment() {
        UUID first = pending();
        UUID second = pending();
        String key = key();
        charge(first, key);

        assertEquals(409, charge(second, key).status());
        assertEquals(0, charges(second));
        assertEquals("PENDING", status(second));
    }

    @Test void aKeySentForTwoPaymentsAtOnceChargesOnlyOne() throws Exception {
        UUID[] ids = {pending(), pending()};
        String key = key();

        List<Answer> answers = together(2, n -> charge(ids[n], key));

        assertEquals(1, charges(ids[0]) + charges(ids[1]), "charges");
        assertEquals(1, answers.stream().filter(a -> a.status() == 409).count(), answers.toString());
    }

    @Test void aRequestThatFailedAtTheProviderCanBeRepeated() {
        UUID id = pending();
        String key = key();
        db.execute("ALTER TABLE provider_charge ADD CONSTRAINT provider_down CHECK (false) NOT VALID");

        assertFalse(charge(id, key).status() < 400, "the failed request must not report success");
        assertEquals("PENDING", status(id));

        repairProvider();
        assertEquals(200, charge(id, key).status());
        assertEquals(1, charges(id));
    }

    @Test void theKeyIsRequired() {
        assertEquals(400, charge(pending(), null).status());
    }

    @Test void anUnknownPaymentIsNotFound() {
        assertEquals(404, charge(UUID.randomUUID(), key()).status());
    }
}
