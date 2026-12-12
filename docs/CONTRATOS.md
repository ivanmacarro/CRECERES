# API REST /api
POST /research/prompt: Brief {company,sector,website,context} -> {prompt}
POST /research/demo: Brief -> Research {mode,facts:[{text,source}],hypotheses:[string],questions:[{id,text}]}
POST /plan/prompt: Input {brief,research,answers:{id:string}} -> {prompt}; incluye historial.
POST /plan/demo: Input -> Plan {mode,company,topics:[{key,title,reason,example}],nextSteps:[string]}
POST /plan/review: Plan -> {overlaps:[{key,title,previousSpeaker,previousTitle}]}.
POST /history: {plan,speaker} -> {saved:true}; guardar solo después de revisión humana.
GET /history?company=... -> [{company,speaker,key,title}].
mode: demo o external (resultado externo, fuentes declaradas no verificadas por backend). Para importaciones, el frontend analiza JSON y valida forma básica; backend valida al pedir plan y revisar. La clave key es etiqueta temática normalizada (ej. automatizacion-documentos), usar la misma en sesiones previas. Coincidencia exacta de clave, no detección semántica garantizada; el segundo agente recibe historial para sugerir títulos no redundantes. PDF por impresión del esquema revisado. No almacenar respuestas reales.
