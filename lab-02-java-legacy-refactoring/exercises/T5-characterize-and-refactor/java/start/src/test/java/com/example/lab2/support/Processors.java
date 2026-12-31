package com.example.lab2.support;

import com.example.lab2.domain.Merchant;
import com.example.lab2.domain.Payment;
import com.example.lab2.domain.ProcessingAudit;
import com.example.lab2.domain.repository.MerchantRepository;
import com.example.lab2.domain.repository.PaymentRepository;
import com.example.lab2.domain.repository.ProcessingAuditRepository;
import com.example.lab2.notification.MerchantNotificationService;
import com.example.lab2.service.LegacyPaymentProcessor;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.util.Optional;
import java.util.function.Function;
import java.util.function.Predicate;

/** Builds the processor, either intact or with one behaviour damaged on purpose. */
public final class Processors {
    public enum Damage {
        NONE, NO_NOTIFICATION, NO_PROCESSED_AUDIT, NO_REJECTION_AUDIT, NO_MANUAL_REVIEW, REVIEW_FROM_10000,
        OLD_MERCHANTS_NOT_REVIEWED, ZERO_AMOUNT_ACCEPTED, PENDING_ACCEPTED, REPEATED_PROCESSING, INACTIVE_MERCHANT_ACCEPTED
    }

    private static final BigDecimal LIMIT = new BigDecimal("10000.00");
    private static Damage damage = Damage.NONE;

    private Processors() { }

    public static void with(Damage chosen, Runnable action) {
        damage = chosen;
        try { action.run(); } finally { damage = Damage.NONE; }
    }

    public static LegacyPaymentProcessor create(PaymentRepository payments, MerchantRepository merchants,
                                                ProcessingAuditRepository audits, MerchantNotificationService notifications) {
        return switch (damage) {
            case NONE -> new LegacyPaymentProcessor(payments, merchants, audits, notifications);
            case NO_NOTIFICATION -> new LegacyPaymentProcessor(payments, merchants, audits, new MerchantNotificationService() {
                @Override public void notifyProcessed(Payment payment) { }
            });
            case NO_PROCESSED_AUDIT -> new LegacyPaymentProcessor(payments, merchants, without(audits, "PROCESSED"::equals), notifications);
            case NO_REJECTION_AUDIT -> new LegacyPaymentProcessor(payments, merchants, without(audits, a -> a.startsWith("REJECTED")), notifications);
            case NO_MANUAL_REVIEW -> new LegacyPaymentProcessor(payments, merchants, without(audits, "MANUAL_REVIEW"::equals), notifications);
            case REVIEW_FROM_10000 -> new LegacyPaymentProcessor(reading(PaymentRepository.class, payments, (Payment p) ->
                    is(p, LIMIT) ? copy(p, LIMIT.add(new BigDecimal("0.01")), p.getStatus(), p.isProcessed()) : p), merchants, audits, notifications);
            case OLD_MERCHANTS_NOT_REVIEWED -> new LegacyPaymentProcessor(payments, reading(MerchantRepository.class, merchants, (Merchant m) ->
                    new Merchant(m.getId(), "Renamed", m.isActive())), audits, notifications);
            case ZERO_AMOUNT_ACCEPTED -> new LegacyPaymentProcessor(reading(PaymentRepository.class, payments, (Payment p) ->
                    is(p, BigDecimal.ZERO) ? copy(p, BigDecimal.ONE, p.getStatus(), p.isProcessed()) : p), merchants, audits, notifications);
            case PENDING_ACCEPTED -> new LegacyPaymentProcessor(reading(PaymentRepository.class, payments, (Payment p) ->
                    "PENDING".equals(p.getStatus()) ? copy(p, p.getAmount(), "CAPTURED", p.isProcessed()) : p), merchants, audits, notifications);
            case REPEATED_PROCESSING -> new LegacyPaymentProcessor(reading(PaymentRepository.class, payments, (Payment p) ->
                    p.isProcessed() ? copy(p, p.getAmount(), p.getStatus(), false) : p), merchants, audits, notifications);
            case INACTIVE_MERCHANT_ACCEPTED -> new LegacyPaymentProcessor(payments, reading(MerchantRepository.class, merchants, (Merchant m) ->
                    new Merchant(m.getId(), m.getName(), true)), audits, notifications);
        };
    }

    private static boolean is(Payment p, BigDecimal amount) { return p.getAmount() != null && p.getAmount().compareTo(amount) == 0; }

    private static Payment copy(Payment p, BigDecimal amount, String status, boolean processed) {
        return new Payment(p.getId(), p.getMerchant(), amount, status, p.getProviderReference(), processed, p.getCreatedAt());
    }

    /** Same repository, but every entity it finds goes through {@code change}. */
    @SuppressWarnings("unchecked")
    private static <R, E> R reading(Class<R> type, R real, Function<E, E> change) {
        return (R) Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[] {type}, (proxy, method, args) -> {
            Object result = call(real, method, args);
            return method.getName().equals("findById") ? ((Optional<E>) result).map(change) : result;
        });
    }

    /** Same repository, but the audits whose action matches are lost. */
    private static ProcessingAuditRepository without(ProcessingAuditRepository real, Predicate<String> lost) {
        return (ProcessingAuditRepository) Proxy.newProxyInstance(Processors.class.getClassLoader(),
                new Class<?>[] {ProcessingAuditRepository.class}, (proxy, method, args) ->
                        method.getName().startsWith("save") && args[0] instanceof ProcessingAudit a && lost.test(a.getAction())
                                ? a : call(real, method, args));
    }

    private static Object call(Object target, java.lang.reflect.Method method, Object[] args) throws Throwable {
        try { return method.invoke(target, args); } catch (InvocationTargetException e) { throw e.getCause(); }
    }
}
