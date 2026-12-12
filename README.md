# CRECERES · Entender antes de enseñar
MVP independiente para la hackathon de NexoNeural (Sevilla). Equipo de cuatro, menos de una hora. Objetivo: que Nexo convierta necesidades poco claras en formaciones cercanas y evite repetir contenido entre trabajadores. No es un producto oficial.

## Flujo de la demo
1. Nexo introduce empresa, sector, web y contexto manual. Agente consultor investiga Internet, analiza la web facilitada y contrasta el contexto humano. Devuelve fuentes, hipótesis y preguntas.
2. Nexo rellena el formulario durante la conversación con el cliente.
3. Agente planificador recibe investigación, respuestas e historial de temas de la empresa; devuelve esquema de charla, ejemplos prácticos y temas que deben revisarse por repetición.
4. La app compara identificadores de temas con el historial de la empresa; Nexo revisa, guarda y exporta el esquema como PDF desde el navegador.

## Decisiones para la hora de hackathon
React + JS + HTML/CSS + Bootstrap (diseño en Figma por el equipo), Java 21 + Spring Boot, PostgreSQL como persistencia objetivo. Base funcional con memoria temporal, sin instalación de PostgreSQL; se incluye esquema y opción JDBC si lo configuráis. No autenticación, calendario, correo, despliegue ni diseño final. El problema es solapamiento **temático**, no de horarios.
No hay API de IA. Usar Claude Code/Codex en sesiones propias como agentes externos: copiar el prompt de la app, ejecutar en CLI, pegar el JSON de vuelta. El puente es humano, no integración automática. Si la sesión tiene búsqueda web real, el consultor debe usarla; si no, aportar fuentes leídas manualmente y declarar esa limitación. No afirmar que las respuestas de ejemplo son IA real. Los agentes de desarrollo son independientes de los agentes de negocio; no instalar ni exponer credenciales.

## Ejecutar (dos terminales)
Requiere JDK 21, Maven y Node 20+ (recomendado Node 22), npm.
Terminal 1:
```powershell
cd backend
mvn spring-boot:run
```
Terminal 2:
```powershell
cd frontend
npm install
npm run dev
```
Abrir http://localhost:5173. Vite redirige /api a localhost:8080. Pruebas backend: mvn test. El frontend debe arrancar con npm run dev; npm run build verifica compilación.

## PostgreSQL (opcional para demo)
Crear base creceres, ejecutar database/schema.sql. En la terminal backend configurar CRECERES_DB_URL=jdbc:postgresql://localhost:5432/creceres, CRECERES_DB_USER y CRECERES_DB_PASSWORD antes de arrancar. Si no hay URL, se usa historial en memoria, que se pierde al reiniciar. No compartir contraseñas ni datos privados en Git.

## Trabajo paralelo
Leer AGENTS.md, CLAUDE.md, docs/CONTRATOS.md y docs/EQUIPO.md. Los 4 integrantes trabajan en ramas distintas, integran sobre main sin force push. El diseño visual final es responsabilidad del equipo.
Referencias: https://nexoneural.es/consultora-de-inteligencia-artificial/ (metodología y personalización); requisitos operativos aportados por el equipo.
