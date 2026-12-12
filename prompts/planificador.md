# Agente planificador (puente manual Claude Code / Codex)

1. Cuando Nexo haya rellenado todas las respuestas, genera el prompt (`POST /api/plan/prompt`). El prompt ya incluye el historial de temas de la empresa y la lista de claves ya impartidas.
2. Pégalo en una sesión nueva de Claude Code o Codex (no necesita web) y copia el JSON resultante en la app.
3. La app llama a `/api/plan/review`: los temas cuya `key` coincide con el historial aparecen como solapamiento. Nexo revisa y solo entonces guarda (`/api/history`).

Reglas del agente (ya incluidas en el prompt generado):
- 3-5 temas en orden de charla: `title` cercano, `reason` que cita la respuesta que lo justifica (ej. "Respuesta tasks: ..."), `example` práctico con datos ficticios.
- Respeta `level` y `privacy`; incluye uso responsable si hay datos sensibles.
- `nextSteps`: 2-4 acciones medibles. No promete ahorros sin medir.
- `key`: minúsculas, sin tildes, con guiones. Si el tema equivale a uno del historial, reutiliza **exactamente** esa clave aunque cambie el título y explica qué aporta de nuevo.
- Salida: solo JSON `{"mode":"external","company":"...","topics":[{"key","title","reason","example"}],"nextSteps":[...]}`.

La comparación del backend tolera mayúsculas, tildes y espacios en la clave (`Automatización Documentos` = `automatizacion-documentos`), pero no detecta sinónimos.
