package com.lab1;

import com.lab1.domain.Merchant;
import com.lab1.domain.Payment;
import com.lab1.domain.PaymentStatus;
import com.lab1.repository.MerchantRepository;
import com.lab1.repository.PaymentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** Ticket A2: contract of POST /api/payments/{id}/capture-callback, including simultaneous deliveries. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CaptureCallbackTest {
    private static final int WORKERS = 6;
    private static final int ROUNDS = 5;

    @Autowired private MockMvc mockMvc;
    @Autowired private MerchantRepository merchantRepository;
    @Autowired private PaymentRepository paymentRepository;
    private Merchant merchant;

    @BeforeEach void createMerchant() {
        merchant = merchantRepository.save(new Merchant("M-CAPTURE", "Capture Merchant"));
    }

    @Test void firstCallbackCapturesThePayment() throws Exception {
        UUID payment = payment(PaymentStatus.PENDING);
        assertEquals(200, callback(payment, event(), "PROVIDER-1"));
        assertCaptured(payment, "PROVIDER-1");
    }

    @Test void repeatedCallbackSucceedsWithoutFurtherEffect() throws Exception {
        UUID payment = payment(PaymentStatus.PENDING);
        String event = event();
        assertEquals(200, callback(payment, event, "PROVIDER-1"));
        assertEquals(200, callback(payment, event, "PROVIDER-1"));
        assertCaptured(payment, "PROVIDER-1");
    }

    @Test void eventReusedWithDifferentDataIsAConflict() throws Exception {
        UUID first = payment(PaymentStatus.PENDING);
        UUID second = payment(PaymentStatus.PENDING);
        String event = event();
        assertEquals(200, callback(first, event, "PROVIDER-1"));
        assertEquals(409, callback(second, event, "PROVIDER-1"));
        assertEquals(409, callback(first, event, "PROVIDER-2"));
        assertCaptured(first, "PROVIDER-1");
        assertEquals(PaymentStatus.PENDING, paymentRepository.findById(second).orElseThrow().getStatus());
    }

    @Test void anotherEventCannotCaptureAPaymentThatIsNotPending() throws Exception {
        UUID captured = payment(PaymentStatus.PENDING);
        assertEquals(200, callback(captured, event(), "PROVIDER-1"));
        assertEquals(409, callback(captured, event(), "PROVIDER-2"));
        assertCaptured(captured, "PROVIDER-1");
        UUID failed = payment(PaymentStatus.FAILED);
        assertEquals(409, callback(failed, event(), "PROVIDER-3"));
        assertEquals(PaymentStatus.FAILED, paymentRepository.findById(failed).orElseThrow().getStatus());
    }

    @Test void invalidRequestsAreRejected() throws Exception {
        assertEquals(400, send(payment(PaymentStatus.PENDING), "{\"providerReference\":\"PROVIDER-1\"}"));
        assertEquals(400, send(payment(PaymentStatus.PENDING), "{\"eventId\":\"" + event() + "\"}"));
        // Con el 404 se comprueba además que la ruta existe: un pago pendiente sí responde 200.
        assertEquals(200, callback(payment(PaymentStatus.PENDING), event(), "PROVIDER-1"));
        assertEquals(404, callback(UUID.randomUUID(), event(), "PROVIDER-1"));
    }

    @Test void simultaneousCopiesOfOneEventAllSucceed() throws Exception {
        for (int round = 0; round < ROUNDS; round++) {
            UUID payment = payment(PaymentStatus.PENDING);
            String event = event();
            List<Integer> statuses = atOnce(worker -> callback(payment, event, "PROVIDER-1"));
            assertEquals(Collections.nCopies(WORKERS, 200), statuses);
            assertCaptured(payment, "PROVIDER-1");
        }
    }

    @Test void simultaneousDifferentEventsCaptureOnlyOnce() throws Exception {
        for (int round = 0; round < ROUNDS; round++) {
            UUID payment = payment(PaymentStatus.PENDING);
            List<Integer> statuses = atOnce(worker -> callback(payment, event(), "PROVIDER-" + worker));
            assertEquals(1, Collections.frequency(statuses, 200), statuses.toString());
            assertEquals(WORKERS - 1, Collections.frequency(statuses, 409), statuses.toString());
            assertCaptured(payment, "PROVIDER-" + statuses.indexOf(200));
        }
    }

    @Test void oneEventForSeveralPaymentsAtOnceCapturesOnlyOne() throws Exception {
        for (int round = 0; round < ROUNDS; round++) {
            List<UUID> payments = new ArrayList<>();
            for (int i = 0; i < WORKERS; i++) payments.add(payment(PaymentStatus.PENDING));
            String event = event();
            List<Integer> statuses = atOnce(worker -> callback(payments.get(worker), event, "PROVIDER-1"));
            assertEquals(1, Collections.frequency(statuses, 200), statuses.toString());
            assertEquals(WORKERS - 1, Collections.frequency(statuses, 409), statuses.toString());
        }
    }

    private interface Delivery { int send(int worker) throws Exception; }

    /** Every worker waits at the barrier, so all the requests start together. */
    private List<Integer> atOnce(Delivery delivery) throws Exception {
        CyclicBarrier barrier = new CyclicBarrier(WORKERS);
        ExecutorService pool = Executors.newFixedThreadPool(WORKERS);
        try {
            List<Future<Integer>> futures = new ArrayList<>();
            for (int i = 0; i < WORKERS; i++) {
                int worker = i;
                futures.add(pool.submit(() -> {
                    barrier.await(10, TimeUnit.SECONDS);
                    return delivery.send(worker);
                }));
            }
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> future : futures) statuses.add(future.get(30, TimeUnit.SECONDS));
            return statuses;
        } finally {
            pool.shutdownNow();
        }
    }

    private int callback(UUID payment, String event, String reference) throws Exception {
        return send(payment, "{\"eventId\":\"" + event + "\",\"providerReference\":\"" + reference + "\"}");
    }

    private int send(UUID payment, String body) throws Exception {
        return mockMvc.perform(post("/api/payments/" + payment + "/capture-callback")
                .contentType(MediaType.APPLICATION_JSON).content(body)).andReturn().getResponse().getStatus();
    }

    private UUID payment(PaymentStatus status) {
        return paymentRepository.save(new Payment(UUID.randomUUID(), merchant, new BigDecimal("25.00"), status, null, Instant.now())).getId();
    }

    private void assertCaptured(UUID id, String reference) {
        Payment payment = paymentRepository.findById(id).orElseThrow();
        assertEquals(PaymentStatus.CAPTURED, payment.getStatus());
        assertEquals(reference, payment.getProviderReference());
    }

    private static String event() { return "evt-" + UUID.randomUUID(); }
}
