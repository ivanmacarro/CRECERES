# CRECERES
**De la incertidumbre a una formación en IA que encaja con cada empresa.**

Prototipo independiente de hackathon para el reto de consultoría y formación empresarial. No es un producto oficial de NexoNeural.

## Problema y propuesta
Hipótesis del reto: los clientes no siempre saben qué necesitan de la IA y preparar charlas entre varios formadores puede producir repeticiones, huecos de contenido o conflictos de agenda. CRECERES convierte la investigación y la escucha en un guion de formación accionable, compartido y revisable.

NexoNeural declara una metodología EREP (entender, reflexionar, planificar, ejecutar), formación práctica por departamento y niveles diferentes. Fuentes públicas consultadas el 12/12/2026:
- https://nexoneural.es/consultora-de-inteligencia-artificial/
- https://nexoneural.es/formacion-inteligencia-artificial/

## Flujo MVP
1. El consultor de Nexo introduce nombre, sector, web opcional, necesidad inicial y duración.
2. Agente consultor: investiga fuentes públicas si se activa el proveedor real, distingue hechos de hipótesis y crea un formulario dinámico dirigido al consultor humano de Nexo (puede rellenarlo con el cliente durante una reunión). Incluye preguntas en lenguaje cotidiano.
3. El consultor revisa la investigación y completa las respuestas. Una respuesta desconocida se declara como tal.
4. Agente planificador: transforma el formulario y la investigación en objetivos, bloques con duración, ejemplos concretos, preguntas para abrir conversación, ejercicios, límites y próximos pasos. No inventa datos.
5. Nexo asigna ponente y horario a cada bloque; el sistema comprueba solapamientos horarios y avisa sobre temas repetidos en la misma empresa. El humano valida el guion.
6. Exportar PDF de preparación de la charla, con fuentes, temas, tiempos, razones, ejemplos y responsables.

## Arquitectura inicial
Python 3.11+, FastAPI, Pydantic, SQLite, HTML/CSS/JS sin compilación, ReportLab para PDF. Dos agentes separados, un orquestador HTTP y reglas deterministas de coordinación. El modo demo no requiere API; el modo real es opcional, mediante OpenAI Responses y búsqueda web. Es una elección inicial para acelerar la hackathon, no un requisito permanente.

## Arranque
Desde la raíz, en PowerShell:
```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python -m uvicorn app.main:app --reload
```
Abrir http://127.0.0.1:8000 (interfaz), http://127.0.0.1:8000/docs (API).
Pruebas: `python -m pytest -q`. Modo real: configurar AGENT_MODE=openai, OPENAI_API_KEY y OPENAI_MODEL en .env; usar un modelo con acceso a web_search. Nunca subir claves.

## Equipo
- Agente 1: investigación y preguntas (app/agents.py, prompts/consultor.md).
- Agente 2: planificación pedagógica y PDF (app/agents.py, prompts/planificador.md, app/pdf.py).
- Coordinación/backend: API, contratos, persistencia y conflictos (app/main.py, app/models.py, app/store.py).
- Frontend/demo: static/index.html y presentación.
Si varias personas modifican agents.py, dividir funciones en módulos o acordar commits. Trabajar en ramas feat/* y revisar PR; evitar cambios incompatibles en contratos sin acordarlos.

## Para Codex, Claude u otra IA
Leer primero [AGENTS.md](AGENTS.md), este README y [docs/CONTRATOS.md](docs/CONTRATOS.md). No cambiar el objetivo ni el esquema unilateralmente. Revisar git status y ejecutar pruebas antes de entregar.

## Alcance y privacidad
El modo demo es una simulación explícita: no investiga realmente y no debe mostrarse como IA real. La primera versión no incluye autenticación, permisos multiusuario, envío de correos ni sincronización de calendario. No desplegar públicamente sin esos controles. Este repositorio es público: usar exclusivamente datos ficticios o públicos, nunca respuestas reales de clientes, secretos ni documentos internos.
