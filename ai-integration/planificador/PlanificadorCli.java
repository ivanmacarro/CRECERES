import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

public class PlanificadorCli {
    private static final ObjectMapper JSON = new ObjectMapper()
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    private static final int OUTPUT_LIMIT = 256 * 1024;
    private static final String COMPANY = "Taller Brújula";

    public static void main(String[] args) throws Exception {
        if (args.length == 1 && args[0].startsWith("double-")) {
            runDouble(args[0]);
            return;
        }

        Path directory = Path.of(".").toAbsolutePath().normalize();
        byte[] prompt = Files.readAllBytes(directory.resolve("prompt-ficticio.txt"));
        if (args.length == 1 && args[0].equals("--self-test")) {
            selfTest(directory, prompt);
            return;
        }
        if (args.length != 2 || !args[0].equals("--live-local")) {
            throw new IllegalArgumentException("Usa --self-test o --live-local <ruta absoluta al binario Codex autorizado>");
        }

        Path executable = Path.of(args[1]);
        if (!executable.isAbsolute() || !Files.isRegularFile(executable)
                || (System.getProperty("os.name").startsWith("Windows")
                    && !executable.toString().toLowerCase(java.util.Locale.ROOT).endsWith(".exe"))) {
            throw new IllegalArgumentException("Indica la ruta absoluta al binario nativo de Codex");
        }
        List<String> command = List.of(executable.toString(), "-a", "never", "exec",
                "--sandbox", "read-only", "--ephemeral", "--ignore-user-config", "--color", "never",
                "--output-schema", directory.resolve("schema.json").toString(), "-");
        System.out.println(validate(run(command, directory, prompt, Duration.ofSeconds(60)), "external"));
    }

    private static byte[] run(List<String> command, Path directory, byte[] prompt, Duration timeout)
            throws Exception {
        ProcessBuilder builder = new ProcessBuilder(command).directory(directory.toFile());
        builder.environment().remove("OPENAI_API_KEY");
        builder.environment().remove("CODEX_API_KEY");

        long deadline = System.nanoTime() + timeout.toNanos();
        Process process = builder.start();
        FutureTask<byte[]> stdout = start(() -> capture(process.getInputStream()));
        FutureTask<byte[]> stderr = start(() -> capture(process.getErrorStream()));
        FutureTask<Void> stdin = start(() -> {
            try (var stream = process.getOutputStream()) {
                stream.write(prompt);
            }
            return null;
        });

        try {
            if (!process.waitFor(deadline - System.nanoTime(), TimeUnit.NANOSECONDS)) {
                throw new TimeoutException("Tiempo de espera agotado");
            }
            byte[] diagnostics = stderr.get(deadline - System.nanoTime(), TimeUnit.NANOSECONDS);
            if (process.exitValue() != 0) {
                throw new IOException("Código de salida " + process.exitValue()
                        + " (" + diagnostics.length + " bytes en stderr)");
            }
            stdin.get(deadline - System.nanoTime(), TimeUnit.NANOSECONDS);
            return stdout.get(deadline - System.nanoTime(), TimeUnit.NANOSECONDS);
        } finally {
            process.descendants().forEach(ProcessHandle::destroyForcibly);
            process.destroyForcibly();
            stdin.cancel(true);
            stdout.cancel(true);
            stderr.cancel(true);
        }
    }

    private static <T> FutureTask<T> start(Callable<T> action) {
        FutureTask<T> task = new FutureTask<>(action);
        Thread.startVirtualThread(task);
        return task;
    }

    private static byte[] capture(InputStream stream) throws IOException {
        try (stream) {
            byte[] bytes = stream.readNBytes(OUTPUT_LIMIT + 1);
            if (bytes.length > OUTPUT_LIMIT) {
                throw new IOException("La salida supera 256 KiB");
            }
            return bytes;
        }
    }

    private static JsonNode validate(byte[] output, String mode) throws IOException {
        JsonNode plan = JSON.readTree(output);
        if (plan == null || !plan.isObject() || plan.size() != 4
                || !mode.equals(plan.path("mode").asText())
                || !COMPANY.equals(plan.path("company").asText())
                || !plan.path("topics").isArray() || plan.path("topics").isEmpty()
                || !plan.path("nextSteps").isArray() || plan.path("nextSteps").isEmpty()) {
            throw new IOException("JSON con estructura de Plan inválida");
        }
        for (JsonNode topic : plan.path("topics")) {
            if (!topic.isObject() || topic.size() != 4
                    || !topic.path("key").isTextual()
                    || !topic.path("key").textValue().matches("[a-z0-9]+(?:-[a-z0-9]+)*")
                    || !hasText(topic.path("title")) || !hasText(topic.path("reason"))
                    || !hasText(topic.path("example"))) {
                throw new IOException("Tema inválido");
            }
        }
        for (JsonNode step : plan.path("nextSteps")) {
            if (!hasText(step)) {
                throw new IOException("Siguiente paso inválido");
            }
        }
        return plan;
    }

    private static boolean hasText(JsonNode node) {
        return node.isTextual() && !node.textValue().isBlank();
    }

    private static void selfTest(Path directory, byte[] prompt) throws Exception {
        Path java = ProcessHandle.current().info().command().map(Path::of).orElseThrow();
        for (String scenario : List.of("ok", "error", "invalid", "timeout")) {
            List<String> command = List.of(java.toString(), "-cp", System.getProperty("java.class.path"),
                    directory.resolve("PlanificadorCli.java").toString(), "double-" + scenario);
            long start = System.nanoTime();
            String result;
            try {
                byte[] output = run(command, directory, prompt,
                        Duration.ofSeconds(scenario.equals("timeout") ? 2 : 20));
                JsonNode plan = validate(output, "demo");
                if (!scenario.equals("ok")) {
                    throw new AssertionError("El escenario debía fallar: " + scenario);
                }
                result = "exit=0, JSON válido " + plan;
            } catch (TimeoutException error) {
                if (!scenario.equals("timeout")) {
                    throw error;
                }
                result = "timeout (2 s)";
            } catch (IOException error) {
                if (scenario.equals("error") && error.getMessage().startsWith("Código de salida 7 ")) {
                    result = error.getMessage();
                } else if (scenario.equals("invalid")
                        && error instanceof com.fasterxml.jackson.core.JsonProcessingException) {
                    result = "exit=0, JSON inválido rechazado";
                } else {
                    throw error;
                }
            }
            System.out.printf("%s (%d ms)%n", result,
                    TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start));
        }
    }

    private static void runDouble(String scenario) throws Exception {
        String input = new String(System.in.readAllBytes(), StandardCharsets.UTF_8);
        if (!input.contains(COMPANY)) {
            throw new IllegalArgumentException("No se recibió el prompt ficticio");
        }
        switch (scenario) {
            case "double-error" -> {
                System.err.println("Error simulado en el proceso");
                System.exit(7);
            }
            case "double-invalid" -> System.out.println("{");
            case "double-timeout" -> Thread.sleep(30_000);
            case "double-ok" -> System.out.write("""
                    {"mode":"demo","company":"Taller Brújula","topics":[{"key":"resumen-partes",
                    "title":"Resumir partes de trabajo","reason":"Reducir el tiempo de traspaso",
                    "example":"Extraer averías pendientes de tres partes ficticios"}],
                    "nextSteps":["Comparar tiempos y verificar que se conservan las averías urgentes"]}
                    """.getBytes(StandardCharsets.UTF_8));
            default -> throw new IllegalArgumentException("Escenario desconocido");
        }
    }
}
