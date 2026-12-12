import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Puente automático del agente consultor de CRECERES mediante Claude Code CLI.
 * Ejecuta `claude -p` fuera del repositorio con solo WebSearch/WebFetch, extrae el JSON
 * (directo o un único bloque ```json que envuelva toda la respuesta) y lo valida contra el contrato Research.
 * Cualquier texto adicional o estructura inválida termina en error (código 1).
 */
public class ConsultorCli {
    static final ObjectMapper JSON = new ObjectMapper().enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    static final List<String> REQUIRED_IDS = List.of("tasks", "tools", "goal", "level", "privacy");
    static final Pattern FENCE = Pattern.compile("\\A```json[ \\t]*\\R(.*)\\R```\\z", Pattern.DOTALL);
    static final int OUTPUT_LIMIT = 256 * 1024;

    public static void main(String[] args) throws Exception {
        try {
            if (args.length == 1 && args[0].equals("--self-test")) { selfTest(); return; }
            if (args.length == 2 && args[0].equals("--parse")) {
                System.out.println(JSON.writeValueAsString(parse(Files.readString(Path.of(args[1]), StandardCharsets.UTF_8))));
                return;
            }
            if (args.length == 3 && args[0].equals("--live")) {
                byte[] prompt = Files.readAllBytes(Path.of(args[2]));
                String out = run(Path.of(args[1]), prompt, Duration.ofSeconds(300));
                System.out.println(JSON.writeValueAsString(parse(out)));
                return;
            }
            System.err.println("Uso: --self-test | --parse <salida.txt> | --live <ruta absoluta a claude.exe> <prompt.txt>");
            System.exit(2);
        } catch (IOException | TimeoutException e) {
            System.err.println("ERROR: " + e.getMessage());
            System.exit(1);
        }
    }

    /** Extrae y valida. Acepta JSON directo o un único bloque ```json que ocupe toda la respuesta. */
    static JsonNode parse(String raw) throws IOException {
        String text = raw == null ? "" : raw.strip();
        if (text.startsWith("﻿")) text = text.substring(1);
        if (!text.startsWith("{")) {
            Matcher m = FENCE.matcher(text);
            if (!m.matches() || m.group(1).contains("```")) throw new IOException("La respuesta no es JSON directo ni un único bloque ```json");
            text = m.group(1).strip();
        }
        JsonNode r;
        try { r = JSON.readTree(text); } catch (IOException e) { throw new IOException("JSON malformado o con texto adicional"); }
        validate(r);
        return r;
    }

    /** Contrato Research de docs/CONTRATOS.md, con mode external y los ids obligatorios del consultor. */
    static void validate(JsonNode r) throws IOException {
        if (r == null || !r.isObject() || r.size() != 4 || !"external".equals(r.path("mode").asText())
                || !r.path("facts").isArray() || !r.path("hypotheses").isArray()
                || !r.path("questions").isArray() || r.path("questions").isEmpty())
            throw new IOException("Estructura de Research inválida (mode, facts, hypotheses, questions)");
        for (JsonNode f : r.path("facts"))
            if (!f.isObject() || f.size() != 2 || !text(f.path("text")) || !text(f.path("source")))
                throw new IOException("Hecho inválido: requiere text y source");
        for (JsonNode h : r.path("hypotheses"))
            if (!text(h)) throw new IOException("Hipótesis inválida");
        Set<String> ids = new HashSet<>();
        for (JsonNode q : r.path("questions"))
            if (!q.isObject() || q.size() != 2 || !text(q.path("id")) || !text(q.path("text")) || !ids.add(q.path("id").textValue()))
                throw new IOException("Pregunta inválida o id repetido");
        for (String id : REQUIRED_IDS)
            if (!ids.contains(id)) throw new IOException("Falta la pregunta obligatoria: " + id);
    }

    static boolean text(JsonNode n) { return n.isTextual() && !n.textValue().isBlank(); }

    /** Ejecuta Claude Code en una carpeta temporal (fuera del repositorio), prompt por stdin, solo búsqueda web. */
    static String run(Path claude, byte[] prompt, Duration timeout) throws Exception {
        if (!claude.isAbsolute() || !Files.isRegularFile(claude)) throw new IOException("Indica la ruta absoluta al ejecutable de Claude Code");
        Path work = Files.createTempDirectory("creceres-consultor");
        List<String> cmd = List.of(claude.toString(), "-p", "--output-format", "text",
                "--allowedTools", "WebSearch,WebFetch",
                "--disallowedTools", "Bash,Edit,Write,NotebookEdit,Agent");
        ProcessBuilder pb = new ProcessBuilder(cmd).directory(work.toFile());
        pb.environment().remove("ANTHROPIC_API_KEY");
        long deadline = System.nanoTime() + timeout.toNanos();
        Process p = pb.start();
        FutureTask<byte[]> out = start(() -> capture(p.getInputStream()));
        FutureTask<byte[]> err = start(() -> capture(p.getErrorStream()));
        FutureTask<Void> in = start(() -> { try (var s = p.getOutputStream()) { s.write(prompt); } return null; });
        try {
            if (!p.waitFor(deadline - System.nanoTime(), TimeUnit.NANOSECONDS)) throw new TimeoutException("Tiempo de espera agotado (" + timeout.toSeconds() + " s)");
            byte[] diag = err.get(5, TimeUnit.SECONDS);
            if (p.exitValue() != 0) throw new IOException("Claude Code terminó con código " + p.exitValue() + " (" + diag.length + " bytes en stderr)");
            in.get(5, TimeUnit.SECONDS);
            return new String(out.get(5, TimeUnit.SECONDS), StandardCharsets.UTF_8);
        } finally {
            p.descendants().forEach(ProcessHandle::destroyForcibly);
            p.destroyForcibly();
            in.cancel(true); out.cancel(true); err.cancel(true);
            try { Files.deleteIfExists(work); } catch (IOException ignored) { }
        }
    }

    static <T> FutureTask<T> start(Callable<T> c) { FutureTask<T> t = new FutureTask<>(c); Thread.startVirtualThread(t); return t; }

    static byte[] capture(InputStream s) throws IOException {
        try (s) {
            byte[] b = s.readNBytes(OUTPUT_LIMIT + 1);
            if (b.length > OUTPUT_LIMIT) throw new IOException("La salida supera 256 KiB");
            return b;
        }
    }

    static void selfTest() throws Exception {
        String ok = "{\"mode\":\"external\",\"facts\":[{\"text\":\"Hecho\",\"source\":\"https://example.com\"}],\"hypotheses\":[\"H\"],"
                + "\"questions\":[{\"id\":\"tasks\",\"text\":\"a\"},{\"id\":\"tools\",\"text\":\"b\"},{\"id\":\"goal\",\"text\":\"c\"},"
                + "{\"id\":\"level\",\"text\":\"d\"},{\"id\":\"privacy\",\"text\":\"e\"},{\"id\":\"area\",\"text\":\"f\"}]}";
        Map<String, Boolean> cases = new LinkedHashMap<>();
        cases.put(ok, true);
        cases.put("\n  " + ok + "\n", true);
        cases.put("```json\n" + ok + "\n```", true);
        cases.put("Aquí tienes el JSON:\n" + ok, false);
        cases.put(ok + "\nEspero que sirva.", false);
        cases.put("```json\n" + ok + "\n```\nNota final", false);
        cases.put("```\n" + ok + "\n```", false);
        cases.put("```json\n" + ok + "\n```\n```json\n" + ok + "\n```", false);
        cases.put("{\"mode\":\"external\"", false);
        cases.put(ok.replace("\"external\"", "\"demo\""), false);
        cases.put(ok.replace("{\"id\":\"privacy\",\"text\":\"e\"},", ""), false);
        cases.put(ok.replace("\"area\"", "\"tasks\""), false);
        cases.put(ok.replace("\"source\":\"https://example.com\"", "\"source\":\"\""), false);
        cases.put(ok.replace("\"hypotheses\"", "\"extra\":1,\"hypotheses\""), false);
        int fails = 0, i = 0;
        for (var c : cases.entrySet()) {
            i++;
            boolean accepted;
            String why = "aceptado";
            try { parse(c.getKey()); accepted = true; } catch (IOException e) { accepted = false; why = e.getMessage(); }
            boolean pass = accepted == c.getValue();
            if (!pass) fails++;
            System.out.printf("%s caso %d: esperado=%s -> %s%n", pass ? "OK  " : "FALLO", i, c.getValue() ? "aceptar" : "rechazar", why);
        }
        System.out.println(fails == 0 ? "Autoprueba superada (" + i + " casos)" : fails + " casos fallidos");
        if (fails > 0) System.exit(1);
    }
}
