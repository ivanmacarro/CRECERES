# Reparto (4 personas)
1. Consultor: backend/src/main/java/es/creceres/ResearchService.java y prompts/consultor.md. Probar Claude Code con empresa real pública. Entregar JSON con fuentes y preguntas.
2. Planificador: backend/src/main/java/es/creceres/PlanService.java y prompts/planificador.md. Probar Codex/Claude con respuestas e historial. Afinar esquema cercano y claves de tema.
3. Backend e integración: Api.java, Models.java, HistoryStore.java, database/, tests. Revisar contratos y validación; probar PostgreSQL solo si sobra tiempo.
4. Frontend: frontend/. Adaptar a diseño de Figma, importar JSON, formulario, esquema, avisos y PDF. Mantener endpoints.
Cada uno: git pull, git switch -c feat/<modulo>; pasar a su IA: "Lee AGENTS.md, README.md, docs/CONTRATOS.md, docs/EQUIPO.md. Soy responsable de [módulo]. Trabaja solo en mis archivos, prioriza demo completa y verifica cambios. No hagas push sin permiso."
Primeros 5 min: arrancar app y probar sesión web. 20 min: trabajar en paralelo. 10 min: integrar. Últimos 10 min: ensayo con una empresa, entrevista ficticia y dos charlas con tema repetido. No perder tiempo instalando BD si no está lista.