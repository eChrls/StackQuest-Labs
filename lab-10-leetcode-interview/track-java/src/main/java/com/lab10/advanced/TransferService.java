package com.lab10.advanced;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;

/**
 * Ticket A1 — Money transfer service.
 *
 * Creates a transfer record for a user. The client is expected to send an
 * Idempotency-Key header so a retried or double-submitted request does not
 * create a second transfer.
 */
@Service
public class TransferService {

    private static final Set<String> STATUSES = Set.of("PENDING", "COMPLETED", "FAILED");

    private final TransferRepository repository;

    public TransferService(TransferRepository repository) {
        this.repository = repository;
    }

    public synchronized TransferCreation createTransfer(String userId, BigDecimal amount, String idempotencyKey) {
        Transfer transfer = new Transfer(idempotencyKey, userId, amount, Instant.now());
        return new TransferCreation(repository.save(transfer), true);
    }

    public Transfer getTransfer(long id) {
        return repository.findById(id).orElseThrow(() -> new TransferNotFoundException(id));
    }

    /** Changes the status of an existing transfer. */
    public Transfer updateStatus(long id, String nextStatus) {
        if (!STATUSES.contains(nextStatus)) {
            throw new InvalidTransferStateException("Unknown transfer status: " + nextStatus);
        }
        Transfer transfer = getTransfer(id);
        transfer.setStatus(nextStatus);
        return repository.save(transfer);
    }

    public List<Transfer> listTransfers() {
        return repository.findAll();
    }
}
