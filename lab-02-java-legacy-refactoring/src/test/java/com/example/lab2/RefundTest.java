package com.example.lab2;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.*;

/** Real HTTP calls and committed data: concurrent refunds would not collide inside a test transaction. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class RefundTest {
    @Value("${local.server.port}") int port;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient http = HttpClient.newHttpClient();
    private final List<UUID> created = new ArrayList<>();

    @AfterEach
    void removeCreatedPayments() {
        for (UUID id : created) {
            jdbc.update("DELETE FROM refund WHERE payment_id = ?", id);
            jdbc.update("DELETE FROM payment WHERE id = ?", id);
        }
    }

    @Test void partialRefundIsCreated() {
        UUID payment = payment("CAPTURED");
        HttpResponse<String> response = send(payment, "{\"amount\": 25.00}").join();
        assertEquals(201, response.statusCode());
        assertTrue(response.body().contains(payment.toString()), "response contains the payment id: " + response.body());
        assertRefunded("25.00", payment);
    }

    @Test void refundsCanCompleteThePayment() {
        UUID payment = payment("CAPTURED");
        assertEquals(201, refund(payment, "60.00"));
        assertEquals(201, refund(payment, "40.00"));
        assertEquals(409, refund(payment, "0.01"));
        assertRefunded("100.00", payment);
    }

    @Test void refundAboveTheBalanceIsRejected() {
        UUID payment = payment("CAPTURED");
        assertEquals(409, refund(payment, "100.01"));
        assertEquals(201, refund(payment, "60.00"));
        assertEquals(409, refund(payment, "40.01"));
        assertRefunded("60.00", payment);
    }

    @Test void onlyCapturedPaymentsAreRefunded() {
        for (String status : List.of("PENDING", "FAILED", "REFUNDED")) {
            UUID payment = payment(status);
            assertEquals(409, refund(payment, "10.00"), status);
            assertRefunded("0", payment);
        }
    }

    @Test void missingPaymentIsNotFound() {
        assertEquals(201, refund(payment("CAPTURED"), "10.00"), "the endpoint exists");
        assertEquals(404, refund(UUID.randomUUID(), "10.00"));
    }

    @Test void invalidAmountsAreRejected() {
        UUID payment = payment("CAPTURED");
        for (String amount : List.of("0", "-5.00", "10.005", "null")) {
            assertEquals(400, refund(payment, amount), "amount " + amount);
        }
        assertEquals(400, send(payment, "{}").join().statusCode(), "missing amount");
        assertRefunded("0", payment);
    }

    @Test void concurrentRefundsNeverExceedThePayment() {
        for (int round = 0; round < 5; round++) {
            UUID payment = payment("CAPTURED");
            List<CompletableFuture<HttpResponse<String>>> calls = new ArrayList<>();
            for (int i = 0; i < 8; i++) calls.add(send(payment, "{\"amount\": 25.00}"));
            List<Integer> statuses = calls.stream().map(c -> c.join().statusCode()).sorted().toList();
            assertRefunded("100.00", payment);
            assertEquals(List.of(201, 201, 201, 201, 409, 409, 409, 409), statuses);
        }
    }

    private UUID payment(String status) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO payment VALUES (?, 'M1', 100.00, ?, 'prov-refund', true, now())", id, status);
        created.add(id);
        return id;
    }

    private int refund(UUID payment, String amount) {
        return send(payment, "{\"amount\": " + amount + "}").join().statusCode();
    }

    private CompletableFuture<HttpResponse<String>> send(UUID payment, String body) {
        URI uri = URI.create("http://localhost:" + port + "/api/payments/" + payment + "/refunds");
        return http.sendAsync(HttpRequest.newBuilder(uri).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }

    private void assertRefunded(String expected, UUID payment) {
        BigDecimal total = jdbc.queryForObject(
                "SELECT coalesce(sum(amount), 0) FROM refund WHERE payment_id = ?", BigDecimal.class, payment);
        assertEquals(0, new BigDecimal(expected).compareTo(total), "refunded total: expected " + expected + ", got " + total);
    }
}
