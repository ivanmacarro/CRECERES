# Contratos del MVP
POST /api/research: {company, sector, website, need, minutes} -> {facts:[{text,source}], hypotheses:[string], questions:[{id,text}], mode}.
POST /api/plan: {company, sector, website, need, minutes, research, answers:{id:string}} -> {company, objectives:[string], blocks:[{topic,minutes,example,question,activity}], next_steps:[string], mode}. Las duraciones suman minutes. Las preguntas conservan identificadores únicos. No se admiten respuestas de IDs desconocidos. 
POST /api/schedule: {company, topic, speaker, start, end} (ISO 8601 con offset) -> avisos de repetición o conflicto; rechaza conflicto de horario del ponente. Intervalos contiguos no se solapan. 
POST /api/pdf: recibe plan y devuelve application/pdf. 
Modo demo determinista; modo real opcional. Fuentes públicas verificables, sin confundir hipótesis con hechos. La revisión humana precede a la publicación. 
Criterio demo: elegir empresa ficticia, generar preguntas, completar respuestas, generar guion, exportar PDF, detectar un conflicto de agenda. No confundir repetición de tema con conflicto horario. 