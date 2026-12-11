# 📓 Bitácora de Desarrollo - BotMaRe

> [!NOTE]
> **ESTADO: VERSIÓN 2.8.4 ESTABLE Y BLINDADA 🚀**
> 
> *Cola FIFO asíncrona anti-ban para Webhooks (Google Apps Script / Make / Zapier), Monitor de Entregas en Vivo, conexión WhatsApp QR resiliente ante código 405, control reactivo de Google Sheets y editor directo de `.env`.*

## Fecha: 11 de Diciembre de 2026

### ✅ Release v2.8.4 (Webhooks Asíncronos Anti-Ban y Monitor en Vivo)
1. **Cola FIFO Asíncrona (`WebhookQueueService`):**
   - `POST /api/webhooks/incoming` ahora responde al instante con `HTTP 202 Accepted` y `jobId` (sin bloquear `UrlFetchApp.fetch()` en Google Apps Script), manteniendo modo `?sync=true` opcional.
   - Procesamiento secuencial con respiro anti-ban (`600–1200 ms`) solo en ráfagas y hasta 3 reintentos automáticos ante micro-cortes de WhatsApp.
2. **Soporte de Lotes, Idempotencia y Corrección de Doble Espera:**
   - Soporte para `{ messages: [...] }` (hasta 50 mensajes en una sola petición HTTP) e `idempotencyKey` / `x-idempotency-key` para evitar duplicados.
   - Eliminada la doble simulación de *"Escribiendo..."* en `sendMediaFromUrl`; se mantiene protección anti-ban por defecto con bandera opcional `"fast": true`.
3. **Monitor en Vivo y Manual Actualizado:**
   - Nueva tabla de entregas en `/webhooks` con KPIs, latencia por envío y botón **Reintentar** (`GET /api/webhooks/logs`, `POST /api/webhooks/retry/:id`).
   - Snippets de Google Apps Script actualizados (individual y por lote) y nueva documentación en `/manual` y `README.md`.

## Fecha: 06 de Diciembre de 2026

### ✅ Release v2.8.3 (WhatsApp QR 405, Google Sheets Reactivo y Dashboard)
1. **Estabilidad WhatsApp QR (Error 405):**
   - Resolución dinámica de versión viva de WhatsApp Web (`fetchLatestWaWebVersion` con caché), eliminación de crashes por `Unhandled Rejection` y limpieza completa de archivos WAL/multifile en `resetSession`.
2. **Google Sheets Reactivo y Configuración `.env`:**
   - Sincronización en tiempo real entre `SHEETS ON/OFF` y `/sheets`, desactivación efectiva de respuestas `sheets_synced` al apagar el módulo y auto-guardado antes de sincronizar o previsualizar.
   - Editor directo de `.env` en `/settings` con 1Password opcional, botón de copia para `WEBHOOK_API_KEY` y actualizador VPS endurecido.

## Fecha: 15 de Octubre de 2026

### ✅ Release v2.7.0 (Blindaje Baileys y Plugins IA)
1. **Blindaje de Protocolo Signal en Baileys:**
   - Corrección en `getMessage` retornando `undefined` para evitar retransmisiones corruptas de mensajes programados.
   - Reconexión atómica y estabilización de pre-claves criptográficas de 500ms.
2. **Ecosistema de Plugins IA:**
   - Inyección de helper `api.callAI()` en sandbox de plugins (`src/core/plugin-manager.ts`).
   - 6 nuevos plugins oficiales (`google-search`, `summarize-text`, `translate`, `url-info`, `webhook`, `google-sheets`).
3. **Persistencia Desacoplada y Hardening:**
   - Contrato unificado `IDatabaseAdapter` con implementaciones `LowDbAdapter`, `MongoAdapter` y `SqliteAdapter`.
   - Autenticación criptográfica por timing seguro en webhooks (`crypto.timingSafeEqual`) y rate limiting estricto con bloqueo por fuerza bruta.

## Fecha: 10 de Octubre de 2026

### ✅ Release v2.6.1 (Sincronización Inteligente de Google Sheets)
1. **Job Programado de Sincronización:**
   - Creación de `SheetsSyncJob` con intervalos configurables (15m, 1h, 12h y manual).
2. **Parser Tolerante a Variaciones de Esquema:**
   - Detección automática de encabezados en Google Sheets y soporte de 2, 3 o 4 columnas con adjuntos multimedia.
   - Extracción inteligente de identificador de hoja y soporte para enlaces con `#gid=`.

## Fecha: 04 de Octubre de 2026

### ✅ Release v2.6.0 (Voz Conversacional y Gestión Documental)
1. **Notas de Voz Bidireccionales:**
   - Transcripción de audios con Whisper y generación de respuestas de voz con Text-to-Speech (TTS).
2. **Gestión Documental:**
   - Extracción de texto y análisis en documentos adjuntos (PDF, Word, Excel, TXT, CSV, MD) en mensajes citados.
3. **Escudo Anti-Prompt Injection:**
   - Delimitación estricta de mensajes (`<<<INICIO>>>`) para blindar las instrucciones del sistema en el LLM.

## Fecha: 17 de Septiembre de 2026

### ✅ Integración Local (Ollama) y Corrección de Bugs
1. **Soporte Nativo para Ollama (IA Local):**
   - Se añadió soporte en `src/core/llm.ts` para conectar con modelos locales vía Ollama.
   - Variables de entorno inyectadas en `.env` y `.env.example`: `OLLAMA_API_URL` y `OLLAMA_MODEL`.
   - Se añadieron recomendaciones específicas para hardware modesto en el `README.md` (Qwen 2.5 1.5B, Llama 3.2 1B, Gemma 3 1B) y guía de instalación de Ollama.
2. **Corrección de Errores Críticos (HTTP 400):**
   - Se arregló un bug que causaba un error 400 Bad Request si los modelos de IA estaban vacíos en `.env`, ajustando los fallbacks por defecto (`gemini-2.5-flash` y `deepseek-r1`).
   - Se expuso correctamente el texto completo de los errores 400 en la herramienta de diagnóstico (`llmTest.ts`).
3. **Estabilidad y Mantenimiento de WhatsApp:**
   - Se desactivó el mantenimiento profundo de SQLite (`BaileysMaintenanceJob` en `task-runner.ts`) que causaba la desconexión abrupta de la sesión de WhatsApp en la madrugada.
   - Se silenciaron las notificaciones automáticas de "WhatsApp Desconectado" en Telegram y el Panel Web (`src/core/bot.ts`) para evitar spam durante micro-cortes.
4. **Mejora de Consola:**
   - Se agregó un log en `router.ts` para imprimir los mensajes entrantes de los clientes (Chats y Grupos) en tiempo real dentro de la consola del sistema.

### ✅ Ajustes Recientes (Configuración de IA)
1. **Ollama como Motor Principal:**
   - Se reestructuró la lógica de Failover en `src/core/llm.ts` para intentar siempre primero la IA Local (Ollama) antes que las APIs de pago.
   - Se actualizó el archivo `.env` configurando el modelo `qwen2.5:1.5b` como motor por defecto para instalaciones locales.
2. **Diagnóstico y Reparación de Modelos:**
   - Se actualizaron las cadenas de modelos para todos los proveedores en `.env` respondiendo a los cambios recientes de las empresas (ej. `llama-3.1-8b-instant` en Groq y `gemini-2.0-flash-lite...` en OpenRouter).
   - Se corrigieron y clarificaron los errores mostrados en el test de diagnóstico en vivo.

## Fecha: 10 de Septiembre de 2026

### ✅ Tareas Completadas (Sesión Actual)
1. **Refactorización de Configuración y `.env`:**
   - Se modificó la lectura de configuración en `config.ts` y la inyección en memoria de `.env` en `settings.controller.ts` para que los cambios surtan efecto correctamente al subir un nuevo archivo de entorno.
2. **Mejoras Visuales (Premium Dark Mode):**
   - Animaciones y transiciones de páginas mejoradas (`PageTransition.tsx`, `globals.css`).
   - Implementación de Glassmorphism avanzado, ajustando colores y efectos de resplandor.
3. **Indicadores de Red y Túnel Dinámicos:**
   - Se añadió un indicador visual ("TUNNEL ON" / Cloudflare) interactivo en el `DashboardLayout.tsx`.
   - El servicio del túnel (`TunnelService`) ahora lee dinámicamente `process.env.CUSTOM_DOMAIN` en tiempo real.
4. **Simplificación del Roadmap de Canales:**
   - Se redujo la vista de futuros canales (`FutureChannelsUI.tsx`) para centrarse exclusivamente en WhatsApp, Telegram, Instagram y Facebook Messenger.
   - *Actualización:* A petición, se ha ocultado temporalmente la página de canales del menú lateral para evitar distracciones en la interfaz, conservando el código base intacto para futuras implementaciones.
5. **Nuevo Comando de Telegram (`/informe`):**
   - Se implementó un reporte diagnóstico completo en el bot administrador (`commands.ts` y `callbacks.ts`), accesible mediante el menú interactivo o el comando directo.

---

## Fecha: 7 de Septiembre de 2026

### ✅ Tareas Completadas (Release v2.5.0)
1. **Infraestructura Multi-LLM y Failover Inteligente:**
   - Soporte ampliado a 11 proveedores de IA (Groq, Cerebras, SambaNova, SiliconFlow, Mistral, Together, Gemini 2.5, DeepSeek, OpenRouter, Nvidia NIM, OpenAI).
   - Sanitización automática de modelos obsoletos mediante `resolveModel()` (ej. migración automática de `llama-3.1-70b-versatile` a `llama-3.3-70b-versatile`).
   - Implementación del sistema de diagnóstico en tiempo real (`pnpm test:llm`), comando Telegram `/diagnostico` y botón interactivo `🤖 Estado IA`.
   - Botón de prueba en la Web UI (`⚡ Probar Conexiones IA`) y enlaces directos `Obtener Key ↗` en el panel de Ajustes.

2. **Auditoría y Refactorización del Script de Actualización (`update.sh`):**
   - Incorporación de control estricto de errores (`set -Eeuo pipefail`) y trampas de limpieza `trap EXIT`.
   - Respaldo de seguridad con fallback automático a copia cruda si `tar` no está disponible.
   - Sincronización robusta con Git Stash / Rebase y soporte mejorado para reinicio con PM2.

3. **Mantenimiento Pasivo No-Destructivo de Baileys y SQLite:**
   - Rediseño completo de `BaileysMaintenanceJob` y `purgePreKeys`.
   - Eliminación del borrado agresivo de claves `pre-key-*` y del comando bloqueante `VACUUM` en caliente para **prevenir desconexiones o invalidación de QR en WhatsApp**.
   - Implementación de optimización pasiva WAL (`wal_checkpoint(PASSIVE)`) y recolección segura de basura en RAM (`global.gc()`).

4. **UI/UX y Actualizaciones de Versión:**
   - Incremento global de versión a **v2.5.0** (`package.json`, `README.md`, `UpdateCenter.tsx`).
   - Soporte para reducción de movimiento (`@media (prefers-reduced-motion: reduce)`) en `globals.css`.

5. **Módulo de Futuros Canales y Separación de Telegram (`/channels`):**
   - Creación e integración de la vista `/channels` (`FutureChannelsUI.tsx`) para el Roadmap Omnicanal.
   - Separación explícita entre el **Telegram Bot Admin Privado** (control del sistema, comandos de diagnóstico y alertas) y el **Telegram Customer Bot & Broadcast** (difusión a clientes y atención automatizada).
   - Sustitución de dependencias de íconos sociales por componentes SVG vectoriales nativos para una compilación 100% limpia sin advertencias de *barrel exports*.

6. **Migración de Pasarela SMS (`apptienda.site`):**
   - Actualización de `HTTPSMS_API_URL` a `https://api-sms.apptienda.site/v1/messages/send` en `.env`, `sms.service.ts` y `Settings.tsx` tras la reconfiguración del túnel de Cloudflare.

7. **Integración de CheaperInference API y Corrección de Modelos:**
   - Adición de CheaperInference como proveedor de IA en `.env`, `config.ts`, `llm.ts`, `llmTest.ts` y Web UI (`Settings.tsx`).
   - Actualización del modelo por defecto de Groq a `llama-3.3-70b-specdec` resolviendo deprecaciones del proveedor.

---

## Fecha: 29 de Agosto de 2026 (Noche)

### ✅ Tareas Completadas (Sesión Actual)
1. **Auditoría Estructural:**
   - Auditorías completas de `routes`, `components` y estructura raíz, certificando la solidez de la arquitectura Monolito-Modular y elaborando reportes detallados en artefactos.
2. **Mejora del Sistema Webhook:**
   - Inyección de instrucciones claras en la UI (`WebhooksUI.tsx`).
   - Implementación de `WEBHOOK_API_KEY` en archivo estático `.env` para mayor seguridad en integraciones.
3. **Desarrollo de Arquitectura RAG:**
   - Se estableció la arquitectura y el parser de documentos (`src/core/document-parser.ts`) para procesamiento de archivos (PDFs, Word, Excel, CSV, TXT y Markdown).
4. **Feedback Visual Anti-Ban:**
   - Se agregó una animación Premium (Ámbar) con contador regresivo en `MassMessaging.tsx` que escucha los tiempos de espera del `diffusion.service.ts` para evitar confusión visual del usuario.

---

## Fecha: 13 de Junio de 2026 (Madrugada)

### ✅ Tareas Completadas
1. **Diagnóstico de Google Sheets:**
   - Se identificó que el problema de conexión con Google Sheets se debe a que la URI de redirección (`GOOGLE_REDIRECT_URI`) apuntaba a un dominio no configurado.
2. **Corrección de Entorno (`.env`):**
   - Se actualizó `GOOGLE_REDIRECT_URI` a `http://localhost:8000/api/sheets/auth/callback` para permitir pruebas locales.
   - Se actualizó `NEXTAUTH_URL` a `http://localhost:8000`.
3. **Análisis de Tailscale:**
   - Se evaluaron los escenarios de uso de Tailscale frente a Cloudflare Tunnel (documentado en el artefacto).

---

### ⏳ Tareas Pendientes (Para cuando regreses)

**Objetivo Principal:** Configurar el dominio `apptienda.online` con Cloudflare Tunnel para tener una URL HTTPS fija (`bot.apptienda.online`). Esto resolverá permanentemente la integración con Google Sheets.

**Pasos a seguir (tienes la guía detallada en los artefactos):**
1. **Migrar DNS a Cloudflare:**
   - Ir a [dash.cloudflare.com](https://dash.cloudflare.com) y agregar el dominio `apptienda.online`.
   - Copiar los *Nameservers* de Cloudflare y ponerlos en la configuración de "Custom DNS" en Namecheap.
2. **Crear el Tunnel (Zero Trust):**
   - Desde Cloudflare, crear un túnel que apunte `bot.apptienda.online` hacia `localhost:8000`.
3. **Ajustes Finales en Google Cloud:**
   - Ir a la consola de GCP y actualizar la *Redirect URI* de OAuth para que use el nuevo dominio con HTTPS.
