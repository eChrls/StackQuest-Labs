package com.lab3;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;

// The database itself refuses one of the writes, so it does not matter how the application writes.
// No @Transactional here: what stays in the database after the request is what is being checked.
@SpringBootTest @AutoConfigureMockMvc
class PaymentAuditAtomicityTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    private final UUID id = UUID.fromString("00000000-0000-0000-0005-000000000001");

    @BeforeEach void pendingPayment() {
        cleanUp();
        db.update("INSERT INTO payment VALUES (?, 'M2', 10.00, 'PENDING', now(), 'Atomicity check')", id);
        // A captured payment is never moved back by hand.
        db.execute("""
            CREATE OR REPLACE FUNCTION no_way_back() RETURNS trigger AS $$
            BEGIN
              IF OLD.status = 'CAPTURED' AND NEW.status = 'PENDING' THEN RAISE EXCEPTION 'a captured payment cannot go back'; END IF;
              RETURN NEW;
            END $$ LANGUAGE plpgsql""");
        db.execute("CREATE TRIGGER no_way_back BEFORE UPDATE ON payment FOR EACH ROW EXECUTE FUNCTION no_way_back()");
    }

    @AfterEach void cleanUp() {
        db.execute("DROP TRIGGER IF EXISTS no_way_back ON payment");
        db.execute("ALTER TABLE payment_audit DROP CONSTRAINT IF EXISTS refuse_audit");
        db.execute("ALTER TABLE payment DROP CONSTRAINT IF EXISTS refuse_capture");
        db.update("DELETE FROM payment_audit WHERE payment_id = ?", id);
        db.update("DELETE FROM payment WHERE id = ?", id);
    }

    @Test void thePaymentDoesNotChangeWhenItsHistoryCannotBeWritten() {
        db.execute("ALTER TABLE payment_audit ADD CONSTRAINT refuse_audit CHECK (false) NOT VALID");

        assertTrue(captureFails(), "the request must not report success");

        assertEquals("PENDING", status());
    }

    @Test void noHistoryIsWrittenWhenThePaymentCannotChange() {
        db.execute("ALTER TABLE payment ADD CONSTRAINT refuse_capture CHECK (status <> 'CAPTURED') NOT VALID");

        assertTrue(captureFails(), "the request must not report success");

        assertEquals(0, history());
    }

    @Test void bothAreWrittenWhenNothingFails() {
        assertFalse(captureFails());

        assertEquals("CAPTURED", status());
        assertEquals(1, history());
    }

    private boolean captureFails() {
        try {
            return mvc.perform(patch("/api/payments/" + id + "/status").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"status\":\"CAPTURED\"}")).andReturn().getResponse().getStatus() >= 400;
        } catch (Exception e) {
            return true;
        }
    }

    private String status() { return db.queryForObject("SELECT status FROM payment WHERE id = ?", String.class, id); }
    private int history() { return db.queryForObject("SELECT count(*) FROM payment_audit WHERE payment_id = ?", Integer.class, id); }
}
