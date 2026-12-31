package grading;

import org.junit.jupiter.api.Test;
import org.junit.platform.launcher.core.LauncherDiscoveryRequestBuilder;
import org.junit.platform.launcher.core.LauncherFactory;
import org.junit.platform.launcher.listeners.SummaryGeneratingListener;

import javax.tools.ToolProvider;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import java.util.zip.InflaterInputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.fail;
import static org.junit.platform.engine.discovery.DiscoverySelectors.selectClass;

/**
 * Checks your tests: they must pass with correct versions of the class and fail with each broken one.
 * Do not edit. The versions are packed so that you do not read them by accident.
 */
class GradingTest {
    private static final String CLASS = "src/main/java/com/example/parking/ParkingFee.java";
    private static final Map<String, String> VERSIONS = versions();
    private static final Map<String, String> RESULTS = new HashMap<>();

    @Test void yourTestsPassWithTheCorrectCode() { assertEquals("passed", run("correct"), "your tests with the correct code"); }
    @Test void yourTestsPassWithAnotherCorrectImplementation() {
        assertEquals("passed", run("equivalent"),
                "your tests fail with another implementation that follows every rule: test what the rules say, not how the code does it");
    }

    @Test void rule1() { assertNoticed(1, "rule1"); }
    @Test void rule2CaseA() { assertNoticed(2, "rule2a"); }
    @Test void rule2CaseB() { assertNoticed(2, "rule2b"); }
    @Test void rule2CaseC() { assertNoticed(2, "rule2c"); }
    @Test void rule3() { assertNoticed(3, "rule3"); }
    @Test void rule4CaseA() { assertNoticed(4, "rule4a"); }
    @Test void rule4CaseB() { assertNoticed(4, "rule4b"); }
    @Test void rule5() { assertNoticed(5, "rule5"); }
    @Test void rule6CaseA() { assertNoticed(6, "rule6a"); }
    @Test void rule6CaseB() { assertNoticed(6, "rule6b"); }
    @Test void rule7() { assertNoticed(7, "rule7"); }

    private static void assertNoticed(int rule, String version) {
        if (!run("correct").equals("passed")) fail("first make your tests pass with the correct code");
        if (run(version).equals("passed")) {
            fail("rule " + rule + " is not covered: your tests still pass with a version of the class that breaks it");
        }
    }

    private static String run(String version) {
        return RESULTS.computeIfAbsent(version, GradingTest::runTests);
    }

    /** Compiles your tests with one version of the class and runs them. */
    private static String runTests(String version) {
        try {
            Path work = Files.createTempDirectory("grade-");
            Path source = work.resolve("ParkingFee.java");
            Files.writeString(source, VERSIONS.get(version));
            List<String> files = new ArrayList<>(List.of(source.toString()));
            List<String> tests = new ArrayList<>();
            try (Stream<Path> paths = Files.walk(Path.of("src"))) {
                paths.filter(p -> p.toString().endsWith(".java")).forEach(p -> {
                    String path = p.toString().replace('\\', '/');
                    if (path.equals(CLASS) || path.startsWith("src/test/java/grading/")) return;
                    files.add(path);
                    if (path.startsWith("src/test/java/")) {
                        tests.add(path.substring("src/test/java/".length(), path.length() - 5).replace('/', '.'));
                    }
                });
            }
            List<String> arguments = new ArrayList<>(List.of("-d", work.toString(), "-cp", System.getProperty("java.class.path")));
            arguments.addAll(files);
            var errors = new ByteArrayOutputStream();
            if (ToolProvider.getSystemJavaCompiler().run(null, null, errors, arguments.toArray(String[]::new)) != 0) {
                return "do not compile:\n" + errors.toString(StandardCharsets.UTF_8);
            }
            return execute(work, tests);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static String execute(Path classes, List<String> tests) throws IOException {
        Thread thread = Thread.currentThread();
        ClassLoader previous = thread.getContextClassLoader();
        // The exercise package is taken from this version, not from the classes Maven compiled.
        try (var loader = new URLClassLoader(new URL[] {classes.toUri().toURL()}, previous) {
            @Override
            protected Class<?> loadClass(String name, boolean resolve) throws ClassNotFoundException {
                if (!name.startsWith("com.example.")) return super.loadClass(name, resolve);
                Class<?> loaded = findLoadedClass(name);
                return loaded != null ? loaded : findClass(name);
            }
        }) {
            thread.setContextClassLoader(loader);
            var request = LauncherDiscoveryRequestBuilder.request();
            for (String name : tests) request.selectors(selectClass(loader.loadClass(name)));
            var summary = new SummaryGeneratingListener();
            LauncherFactory.create().execute(request.build(), summary);
            var result = summary.getSummary();
            if (result.getTestsStartedCount() == 0) return "no tests were found";
            return result.getTotalFailureCount() == 0 ? "passed"
                    : "failed: " + result.getFailures().get(0).getTestIdentifier().getDisplayName() + ": "
                            + result.getFailures().get(0).getException().getMessage();
        } catch (ClassNotFoundException e) {
            throw new IllegalStateException(e);
        } finally {
            thread.setContextClassLoader(previous);
        }
    }

    private static Map<String, String> versions() {
        try {
            byte[] packed = Base64.getMimeDecoder().decode(Files.readString(Path.of(".grading/versions.dat")));
            String text = new String(new InflaterInputStream(new java.io.ByteArrayInputStream(packed)).readAllBytes(),
                    StandardCharsets.UTF_8);
            Map<String, String> versions = new HashMap<>();
            for (String block : text.substring(1).split("\u0001")) {
                int end = block.indexOf('\n');
                versions.put(block.substring(0, end), block.substring(end + 1));
            }
            return versions;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
