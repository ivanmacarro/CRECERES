# PoC local del planificador mediante Codex CLI

CodexIvan verificó el CLI y el puente Java el 12 de diciembre de 2026. La prueba reproducible usa un proceso simulado y datos ficticios. El modo autenticado queda condicionado a confirmar que el plan y sus términos permiten este uso local.

OpenAI documenta `codex exec` para scripts, la reutilización de la autenticación local y `--output-schema` para salida estructurada. Para cuentas individuales del EEE, los términos europeos restringen la extracción programática de salidas. Las fuentes consultadas no resuelven cómo se aplica esa restricción a CRECERES usando una cuenta individual como backend. Además, la guía avanzada de autenticación de ChatGPT en CI excluye repositorios públicos. El repositorio de CRECERES es público y la prueba está concebida para ejecución local por el titular. [Modo no interactivo de Codex](https://learn.chatgpt.com/docs/non-interactive-mode), [Términos de uso europeos](https://openai.com/policies/eu-terms-of-use/).

## Reproducir sin cuenta

Desde la raíz del repositorio en PowerShell. Se usa JDK 21 y Jackson, que Spring Boot ya incluye en el backend. Este comando toma los tres JAR 2.19.0 de la caché local de Maven usada en la prueba. Si el JDK está en `PATH`, basta con asignar `$java = 'java.exe'`.

```powershell
Set-Location ai-integration/planificador
$java = "$env:USERPROFILE/.jdks/corretto-21.0.13/bin/java.exe"
$jackson = (Get-ChildItem "$env:USERPROFILE/.m2/repository/com/fasterxml/jackson/core" -Recurse -Filter '*-2.19.0.jar').FullName -join [IO.Path]::PathSeparator
& $java -cp $jackson PlanificadorCli.java --self-test
```

| Escenario | Resultado observado |
|---|---|
| Prompt enviado por stdin y respuesta simulada | Código 0, Plan válido con `mode: demo`, 2142 ms |
| Error del proceso | Código 7, 30 bytes en stderr, 2339 ms |
| Salida malformada | Código 0, JSON rechazado, 2102 ms |
| Proceso bloqueado | Timeout configurado de 2 s, detectado a los 2037 ms |

El programa de autoprueba terminó con código 0. Cada tiempo incluye el arranque del proceso Java hijo. La salida válida del doble contiene el tema `resumen-partes` para el ficticio Taller Brújula.

## Comprobaciones del CLI instalado

```powershell
$cli = (Get-ChildItem "$env:APPDATA/npm/node_modules/@openai/codex" -Recurse -Filter codex.exe | Select-Object -First 1).FullName
& $cli --version
& $cli -a never exec --sandbox read-only --ephemeral --ignore-user-config --color never --help
codex.cmd login status
& $cli exec --sandbox invalid
```

| Comando | Resultado observado |
|---|---|
| `--version` | `codex-cli 0.177.3`, código 0 |
| Ayuda de `exec` | Código 0. Admite stdin mediante `-`, `--output-schema`, `--json` para eventos JSONL y `--output-last-message` para escribir el mensaje final a disco |
| `codex.cmd login status` | Código 1, `Error loading configuration: Could not find home directory`. El estado de la sesión quedó sin verificar |
| `exec --sandbox invalid` | Código 2, argumento inválido detectado antes de iniciar una sesión |

PowerShell bloqueó `codex.ps1` con su política de ejecución. La comprobación usó el binario nativo o el lanzador `codex.cmd`, según el comando, con la política vigente.

## Ejecución local con sesión autorizada

Si el titular confirma que su cuenta permite este uso, ejecutar en su propia sesión local y desde esta carpeta. El programa utiliza solo `prompt-ficticio.txt`.

```powershell
& $cli login status
& $java -cp $jackson PlanificadorCli.java --live-local $cli
```

Java invoca el equivalente a `codex -a never exec --sandbox read-only --ephemeral --ignore-user-config --color never --output-schema schema.json -`. Las reglas de ejecución del CLI siguen activas. La entrada es UTF-8 y viaja por stdin. El binario y los argumentos se pasan directamente a `ProcessBuilder`. El CLI devuelve el mensaje final por stdout y el ejemplo verifica un único objeto JSON; stderr se drena por separado y para errores de salida solo se informa de su tamaño. El límite es de 60 s para la ejecución y captura y de 256 KiB por canal. Al agotar el tiempo se solicita la terminación forzada del hijo y de los descendientes detectados.

La sesión autenticada, la inferencia real y el cumplimiento del esquema por el modelo quedaron sin verificar. La prueba del timeout valida el proceso Java hijo, no el árbol de procesos de Codex.

## Referencia para Abraham y alternativa manual

`PlanificadorCli.java` contiene la llamada a `ProcessBuilder`, la captura simultánea y la validación. Si se autoriza incorporar el mecanismo, la app puede entregar el resultado validado a `POST /api/plan/review` y conservar la revisión humana antes de guardar historial. El ejemplo valida la empresa ficticia fija y reserva `mode: external` para una respuesta del CLI. La integración web requeriría su propio modelo de autenticación y permisos.

Para la demo, Nexo genera el prompt con `POST /api/plan/prompt`, lo copia a una sesión propia autorizada, pega el JSON de vuelta y revisa coincidencias temáticas antes de guardar. El modo de ejemplo de `POST /api/plan/demo` sigue disponible y produce `mode: demo`.
