package com.lab10.advanced;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
class InvalidStateTransitionTest {
    @Autowired TransferRepository repository;
    @Autowired TransferService service;

    @BeforeEach void clean() { repository.deleteAll(); }

    @Test @Tag("public")
    void completedTransferCannotReturnToPending() {
        Transfer transfer = service.createTransfer("user-1", new BigDecimal("10.00"), "state-1").transfer();
        service.updateStatus(transfer.getId(), "COMPLETED");
        assertThrows(InvalidTransferStateException.class,
                () -> service.updateStatus(transfer.getId(), "PENDING"));
    }

    @Test @Tag("hidden")
    void finishedTransfersNeverChangeAgain() {
        String[][] moves = {{"FAILED", "PENDING"}, {"FAILED", "COMPLETED"}, {"COMPLETED", "FAILED"}};
        for (String[] move : moves) {
            long id = newTransfer("final-" + move[0] + move[1]);
            service.updateStatus(id, move[0]);
            assertThrows(InvalidTransferStateException.class, () -> service.updateStatus(id, move[1]));
            assertEquals(move[0], repository.findById(id).orElseThrow().getStatus());
        }
    }

    @Test @Tag("hidden")
    void aPendingTransferCanStillFinishEitherWay() {
        assertEquals("COMPLETED", service.updateStatus(newTransfer("open-1"), "COMPLETED").getStatus());
        assertEquals("FAILED", service.updateStatus(newTransfer("open-2"), "FAILED").getStatus());
    }

    private long newTransfer(String key) {
        return service.createTransfer("user-1", new BigDecimal("10.00"), key).transfer().getId();
    }
}
