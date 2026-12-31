package com.example.lab2;

import com.example.lab2.domain.Merchant;
import com.example.lab2.domain.Payment;
import com.example.lab2.domain.ProcessingAudit;
import com.example.lab2.domain.repository.MerchantRepository;
import com.example.lab2.domain.repository.PaymentRepository;
import com.example.lab2.domain.repository.ProcessingAuditRepository;
import com.example.lab2.notification.MerchantNotificationService;
import com.example.lab2.service.LegacyPaymentProcessor;
import com.example.lab2.support.OriginalProcessor;
import com.example.lab2.support.Processors;
import com.example.lab2.support.Processors.Damage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Checks the exercise: your tests are useful, the behaviour is the same and the code is simpler. Do not edit. */
class RefactoringTest {
    private static final Path SOURCE = Path.of("src/main/java/com/example/lab2/service/LegacyPaymentProcessor.java");
    private static final int MAX_LINES = 25;
    private static final int MAX_WIDTH = 120;

    // 1. Your tests must notice each damaged behaviour.
    @Test void yourTestsNoticeALostNotification() { assertNoticed(Damage.NO_NOTIFICATION); }
    @Test void yourTestsNoticeALostProcessedAudit() { assertNoticed(Damage.NO_PROCESSED_AUDIT); }
    @Test void yourTestsNoticeALostRejectionAudit() { assertNoticed(Damage.NO_REJECTION_AUDIT); }
    @Test void yourTestsNoticeALostManualReview() { assertNoticed(Damage.NO_MANUAL_REVIEW); }
    @Test void yourTestsNoticeThatExactly10000IsReviewed() { assertNoticed(Damage.REVIEW_FROM_10000); }
    @Test void yourTestsNoticeThatOldMerchantsAreNotReviewed() { assertNoticed(Damage.OLD_MERCHANTS_NOT_REVIEWED); }
    @Test void yourTestsNoticeAnAcceptedZeroAmount() { assertNoticed(Damage.ZERO_AMOUNT_ACCEPTED); }
    @Test void yourTestsNoticeAnAcceptedPendingPayment() { assertNoticed(Damage.PENDING_ACCEPTED); }
    @Test void yourTestsNoticeARepeatedProcessing() { assertNoticed(Damage.REPEATED_PROCESSING); }
    @Test void yourTestsNoticeAnAcceptedInactiveMerchant() { assertNoticed(Damage.INACTIVE_MERCHANT_ACCEPTED); }

    // 2. The behaviour must be identical to the original.
    @Test void behaviourIsUnchanged() {
        List<String> differences = new ArrayList<>();
        for (String status : new String[] {"CAPTURED", "PENDING", "FAILED", "REFUNDED", "SETTLED", null})
            for (boolean processed : new boolean[] {false, true})
                for (String amount : new String[] {null, "-1.00", "0.00", "10.00", "10000.00", "10000.01"})
                    for (String name : new String[] {"Acme", "Old Shop"})
                        for (boolean active : new boolean[] {true, false})
                            for (String reference : new String[] {null, " ", "ref"}) {
                                BiFunction<Repositories, UUID, Payment> original = (r, id) ->
                                        new OriginalProcessor(r.payments, r.merchants, r.audits, r.notifications).processPayment(id);
                                BiFunction<Repositories, UUID, Payment> yours = (r, id) ->
                                        new LegacyPaymentProcessor(r.payments, r.merchants, r.audits, r.notifications).processPayment(id);
                                String expected = outcome(original, status, processed, amount, name, active, reference);
                                String actual = outcome(yours, status, processed, amount, name, active, reference);
                                if (!expected.equals(actual)) differences.add(("status=%s processed=%s amount=%s merchant=%s active=%s reference='%s'%n"
                                        + "    before: %s%n    now:    %s").formatted(status, processed, amount, name, active, reference, expected, actual));
                            }
        assertTrue(differences.isEmpty(), () -> differences.size() + " cases behave differently. First ones:\n"
                + String.join("\n", differences.subList(0, Math.min(3, differences.size()))));
    }

    // 3. The code must be simpler.
    @Test void processPaymentIsShort() throws IOException {
        List<String> body = methodBody(Files.readString(SOURCE), "processPayment");
        assertTrue(body.size() <= MAX_LINES, "processPayment has " + body.size() + " lines with code; the limit is " + MAX_LINES);
        body.forEach(line -> assertTrue(line.length() <= MAX_WIDTH, "line longer than " + MAX_WIDTH + " characters: " + line.strip()));
    }

    @Test void noPrivateMethodIsUnused() throws IOException {
        String code = Files.readString(SOURCE);
        List<String> unused = Pattern.compile("private (?:static )?[\\w<>\\[\\], ]+ (\\w+)\\(").matcher(code).results()
                .map(m -> m.group(1)).filter(name -> !isUsed(code, name)).toList();
        assertEquals(List.of(), unused, "private methods nobody calls");
    }

    /** A method called only from another unused one still counts as used: remove them one by one. */
    private static boolean isUsed(String code, String name) {
        return Pattern.compile("(?:\\b" + name + "\\s*\\(|::" + name + "\\b)").matcher(code).results().map(MatchResult::group).count() > 1;
    }

    private static List<String> methodBody(String code, String name) {
        int start = code.indexOf(" " + name + "(");
        assertTrue(start >= 0, name + " must stay in LegacyPaymentProcessor");
        int open = code.indexOf('{', start), depth = 0, end = open;
        do {
            if (code.charAt(end) == '{') depth++;
            if (code.charAt(end) == '}') depth--;
            end++;
        } while (depth > 0);
        return code.substring(open + 1, end - 1).lines().filter(line -> !line.isBlank() && !line.strip().startsWith("//")).toList();
    }

    private static void assertNoticed(Damage damage) {
        assertEquals(List.of(), failingTests(Damage.NONE), "your tests must pass with the intact processor");
        assertFalse(failingTests(damage).isEmpty(), "no test in CharacterizationTest fails when the processor is damaged with " + damage);
    }

    /** Runs CharacterizationTest by hand, creating a new object for each test as JUnit does. */
    private static List<String> failingTests(Damage damage) {
        List<String> failing = new ArrayList<>();
        Processors.with(damage, () -> {
            for (Method test : CharacterizationTest.class.getDeclaredMethods()) {
                if (!test.isAnnotationPresent(Test.class)) continue;
                try {
                    var constructor = CharacterizationTest.class.getDeclaredConstructor();
                    constructor.setAccessible(true);
                    Object instance = constructor.newInstance();
                    for (Method setUp : CharacterizationTest.class.getDeclaredMethods()) {
                        if (setUp.isAnnotationPresent(BeforeEach.class)) invoke(setUp, instance);
                    }
                    invoke(test, instance);
                } catch (InvocationTargetException e) {
                    failing.add(test.getName());
                } catch (ReflectiveOperationException e) {
                    throw new IllegalStateException(e);
                }
            }
        });
        return failing;
    }

    private static void invoke(Method method, Object target) throws ReflectiveOperationException {
        method.setAccessible(true);
        method.invoke(target);
    }

    private static final class Repositories {
        final PaymentRepository payments = mock(withSettings().stubOnly());
        final MerchantRepository merchants = mock(withSettings().stubOnly());
        final ProcessingAuditRepository audits = mock(withSettings().stubOnly());
        final List<String> events = new ArrayList<>();
        final MerchantNotificationService notifications = new MerchantNotificationService() {
            @Override public void notifyProcessed(Payment payment) { events.add("notification"); }
        };
    }

    private static String outcome(BiFunction<Repositories, UUID, Payment> processor, String status, boolean processed,
                                  String amount, String merchantName, boolean active, String reference) {
        Repositories r = new Repositories();
        UUID id = UUID.randomUUID();
        Merchant merchant = new Merchant("M1", merchantName, active);
        Payment payment = new Payment(id, merchant, amount == null ? null : new BigDecimal(amount), status, reference, processed, Instant.EPOCH);
        when(r.payments.findById(id)).thenReturn(Optional.of(payment));
        when(r.payments.save(any())).thenAnswer(call -> call.getArgument(0));
        when(r.merchants.findById("M1")).thenReturn(Optional.of(merchant));
        when(r.audits.save(any())).thenAnswer(call -> {
            r.events.add("audit " + ((ProcessingAudit) call.getArgument(0)).getAction());
            return call.getArgument(0);
        });
        String result;
        try {
            processor.apply(r, id);
            result = "accepted";
        } catch (RuntimeException e) {
            result = e.getClass().getSimpleName() + " '" + e.getMessage() + "'";
        }
        r.events.sort(null);
        return result + ", processed=" + payment.isProcessed() + ", " + r.events;
    }
}
