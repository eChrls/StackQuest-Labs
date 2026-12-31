package com.lab3.service;

import com.lab3.domain.Payment;
import com.lab3.domain.PaymentAudit;
import com.lab3.domain.PaymentStatus;
import com.lab3.exception.InvalidTransitionException;
import com.lab3.exception.NotFoundException;
import com.lab3.provider.PaymentProvider;
import com.lab3.repository.PaymentAuditRepository;
import com.lab3.repository.PaymentRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class ChargeService {
    private final PaymentRepository payments;
    private final PaymentAuditRepository audits;
    private final PaymentProvider provider;

    public ChargeService(PaymentRepository payments, PaymentAuditRepository audits, PaymentProvider provider) {
        this.payments = payments;
        this.audits = audits;
        this.provider = provider;
    }

    public record Charge(UUID paymentId, PaymentStatus status, String providerReference) {}

    public Charge charge(UUID paymentId) {
        Payment payment = payments.findById(paymentId).orElseThrow(() -> new NotFoundException("Payment not found"));
        if (payment.getStatus() != PaymentStatus.PENDING) throw new InvalidTransitionException();

        String reference = provider.charge(paymentId, payment.getAmount());

        payment.setStatus(PaymentStatus.CAPTURED);
        payments.save(payment);
        audits.save(new PaymentAudit(UUID.randomUUID(), paymentId, PaymentStatus.PENDING, PaymentStatus.CAPTURED, Instant.now()));
        return new Charge(paymentId, PaymentStatus.CAPTURED, reference);
    }
}
