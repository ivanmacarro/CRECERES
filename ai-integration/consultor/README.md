# Puente automático del consultor mediante Claude Code CLI

ClaudeIvan lo verificó el 12 de diciembre de 2026 con Claude Code 2.1.346 y JDK 21. El código está en `ConsultorCli.java`, un solo archivo que solo depende de Jackson.

## Qué hace
1. Lanza `claude -p --output-format text --allowedTools WebSearch,WebFetch --disallowedTools Bash,Edit,Write,NotebookEdit,Agent` en una carpeta temporal fuera del repositorio. El prompt viaja por stdin.
2. Acepta solo **JSON directo** o **un único bloque ```` ```json ```` que envuelva toda la respuesta**. Cualquier texto adicional da error.
3. Valida el contrato `Research` (docs/CONTRATOS.md) de forma estricta:
   - `mode` vale `external`;
   - los objetos solo pueden tener sus campos;
   - `text`/`source` y las preguntas no pueden estar vacíos;
   - los ids de pregunta no se repiten;
   - están los ids obligatorios `tasks`, `tools`, `goal`, `level` y `privacy`.
4. Si todo va bien, imprime el JSON validado y termina con código 0. Si hay un error de formato o contrato, sale con código 1 y el motivo va a stderr. Si los argumentos son incorrectos, sale con código 2. El límite es de 300 s y de 256 KiB por canal.

## Uso (PowerShell, desde esta carpeta)
```powershell
$java = "$env:USERPROFILE/.jdks/corretto-21.0.13.1/bin/java.exe"
$jackson = (Get-ChildItem "$env:USERPROFILE/.m2/repository/com/fasterxml/jackson/core" -Recurse -Filter '*-2.19.0.jar').FullName -join [IO.Path]::PathSeparator
& $java -cp $jackson ConsultorCli.java --self-test                 # 14 casos de extracción y validación, sin cuenta
& $java -cp $jackson ConsultorCli.java --parse salida.txt          # valida una respuesta ya obtenida
& $java "-Dstdout.encoding=UTF-8" -cp $jackson ConsultorCli.java --live "$env:USERPROFILE/.local/bin/claude.exe" prompt.txt
```
`prompt.txt` es el texto que devuelve `POST /api/research/prompt`.

## Resultados observados
| Prueba | Resultado |
|---|---|
| `--self-test` | 14/14. Acepta JSON directo, JSON con espacios y un único bloque ```` ```json ````. Rechaza texto antes o después, bloques sin `json`, dos bloques, JSON truncado, `mode: demo`, ids que faltan o se repiten, `source` vacío y campos extra |
| `--parse` con la 1.ª respuesta real (Mercadona, `claude -p` manual) | Válida |
| `--live` con Mercadona y el prompt ajustado | Código 0 en 59 s. 6 hechos con URL de prensa de 2026 y fecha indicada, 7 hipótesis y 7 preguntas (5 obligatorias + `team`, `policy`) |

**Limitaciones:**
- Las URL las declara el agente y el puente no las verifica.
- La web oficial de Mercadona no se pudo leer: se carga con JavaScript y dio error 403. El agente lo declaró en una hipótesis.
- Si se redirige la salida con `>` en PowerShell 5.1, el archivo se guarda con BOM. `--parse` lo tolera; `JSON.parse` de Node no.

## Integración pendiente
El puente aún no está conectado a la app. Conectarlo requiere un endpoint nuevo en el backend, es decir, un cambio de contrato en `Api.java` de Abraham, y hay que acordarlo antes. Mientras tanto se mantienen el puente manual (copiar y pegar) y `POST /api/research/demo`.
