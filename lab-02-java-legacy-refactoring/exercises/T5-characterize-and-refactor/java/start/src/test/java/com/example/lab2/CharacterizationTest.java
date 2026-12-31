package com.example.lab2;

import com.example.lab2.domain.Merchant;
import com.example.lab2.domain.Payment;
import com.example.lab2.domain.ProcessingAudit;
import com.example.lab2.domain.repository.MerchantRepository;
import com.example.lab2.domain.repository.PaymentRepository;
import com.example.lab2.domain.repository.ProcessingAuditRepository;
import com.example.lab2.exception.DomainException;
import com.example.lab2.notification.MerchantNotificationService;
import com.example.lab2.service.LegacyPaymentProcessor;
import com.example.lab2.support.Processors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Your tests: describe what the processor does today, whether you like it or not.
 * Use plain @Test methods. RefactoringTest runs them against damaged versions of the processor.
 */
class CharacterizationTest {
    private final UUID id = UUID.randomUUID();
    private final PaymentRepository payments = mock();
    private final MerchantRepository merchants = mock();
    private final ProcessingAuditRepository audits = mock();
    private final MerchantNotificationService notifications = mock();
    private LegacyPaymentProcessor processor;

    @BeforeEach
    void setUp() {
        processor = Processors.create(payments, merchants, audits, notifications);
    }

    @Test
    void aPendingPaymentIsRejected() {
        given("PENDING", "10.00", "ref", false, new Merchant("M1", "Acme", true));

        assertThrows(DomainException.class, () -> processor.processPayment(id));
    }

    // TODO: add the rest of the behaviour here.

    private Payment given(String status, String amount, String reference, boolean processed, Merchant merchant) {
        Payment payment = new Payment(id, merchant, new BigDecimal(amount), status, reference, processed, Instant.now());
        when(payments.findById(id)).thenReturn(Optional.of(payment));
        when(merchants.findById(merchant.getId())).thenReturn(Optional.of(merchant));
        when(payments.save(any())).thenAnswer(call -> call.getArgument(0));
        return payment;
    }

    /** Actions audited so far, in order. */
    private List<String> auditedActions() {
        ArgumentCaptor<ProcessingAudit> saved = ArgumentCaptor.forClass(ProcessingAudit.class);
        verify(audits, atLeast(0)).save(saved.capture());
        return saved.getAllValues().stream().map(ProcessingAudit::getAction).toList();
    }
}
