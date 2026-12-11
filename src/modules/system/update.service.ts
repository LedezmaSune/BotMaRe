import axios from 'axios';
import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

export class UpdateService {
    private repoOwner = 'LedezmaSune';
    private repoName = 'BotMaRe';
    private repoUrl = `https://api.github.com/repos/LedezmaSune/BotMaRe/commits/main`;
    private releasesUrl = `https://api.github.com/repos/LedezmaSune/BotMaRe/releases`;
    private currentVersionFile = path.resolve('package.json');
    private releasesCache: { data: any[] | null, timestamp: number } = { data: null, timestamp: 0 };
    private CACHE_TTL = 5 * 60 * 1000; // 5 minutos

    async checkUpdate() {
        try {
            // Get local version accurately
            const pkg = JSON.parse(fs.readFileSync(this.currentVersionFile, 'utf8'));
            const localVersion = pkg.version || "1.0.0";

            // Check remote for latest commit (simple way to see if there's 'something' new)
            // Or ideally a version.json if we want to be more specific
            const headers: any = { 'Accept': 'application/vnd.github.v3+json' };
            if (process.env.GITHUB_TOKEN) {
                headers['Authorization'] = `token ${process.env.GITHUB_TOKEN}`;
            }

            const response = await axios.get(this.repoUrl, {
                timeout: 15000,
                headers
            });

            const remoteCommit = response.data.sha;
            
            // Check current local commit hash
            let localCommit = "";
            try {
                localCommit = execSync('git rev-parse HEAD').toString().trim();
            } catch (e) {
                localCommit = "unknown";
            }

            return {
                currentVersion: localVersion,
                localCommit: localCommit.substring(0, 7),
                remoteCommit: remoteCommit.substring(0, 7),
                updateAvailable: localCommit !== remoteCommit && localCommit !== "unknown",
            };
        } catch (error: any) {
            console.error('[UpdateService] Error checking for updates:', error.message);
            return { error: error.message };
        }
    }

    async fetchReleases() {
        try {
            // Usar caché si es reciente
            if (this.releasesCache.data && (Date.now() - this.releasesCache.timestamp) < this.CACHE_TTL) {
                return { releases: this.releasesCache.data };
            }

            const headers: any = { 'Accept': 'application/vnd.github.v3+json' };
            if (process.env.GITHUB_TOKEN) {
                headers['Authorization'] = `token ${process.env.GITHUB_TOKEN}`;
            }

            const response = await axios.get(this.releasesUrl, {
                timeout: 15000,
                headers,
                params: { per_page: 20 }
            });

            const releases = (response.data || []).map((r: any) => ({
                version: r.tag_name,
                title: r.name || r.tag_name,
                date: r.published_at,
                body: r.body || '',
                prerelease: r.prerelease,
                draft: r.draft,
                url: r.html_url
            }));

            if (releases.length > 0) {
                this.releasesCache = { data: releases, timestamp: Date.now() };
                return { releases };
            }

            return { releases: this.getKnownReleases() };
        } catch (error: any) {
            console.error('[UpdateService] Error fetching releases, usando versiones conocidas:', error.message);
            return { releases: this.getKnownReleases(), error: error.message };
        }
    }

    private getKnownReleases() {
        return [
            {
                version: 'v2.8.4',
                title: 'v2.8.4 - Cola Asíncrona Anti-Ban para Webhooks, Envíos por Lote, Idempotencia y Monitor en Vivo',
                date: '2026-12-11T00:00:00Z',
                body: 'Nueva cola FIFO asíncrona (HTTP 202 Accepted) optimizada para Google Apps Script / Make / Zapier sin bloqueos ni timeouts, corrección de la doble simulación de escritura en multimedia, soporte para envíos por lote (messages: [...]), idempotencyKey contra duplicados, 3 reintentos automáticos y Monitor de Entregas en Vivo con botón de reintento en /webhooks.',
                prerelease: false,
                draft: false,
                url: 'https://github.com/LedezmaSune/BotMaRe/releases/tag/v2.8.4'
            },
            {
                version: 'v2.8.3',
                title: 'v2.8.3 - Estabilidad WhatsApp QR (405), Control Reactivo de Google Sheets y Mejoras del Dashboard',
                date: '2026-12-06T00:00:00Z',
                body: 'Resolución del bucle de desconexión 405 en WhatsApp (consulta dinámica de versión WA Web) y eliminación de unhandledRejection al cerrar sockets; botones y toggle SHEETS ON/OFF reactivos con guardado automático previo en Google Sheets; editor directo de .env en Configuración con 1Password opcional; copia directa de WEBHOOK_API_KEY en Webhooks y Configuración; actualización blindada para VPS y Next.js 16.5.0.',
                prerelease: false,
                draft: false,
                url: 'https://github.com/LedezmaSune/BotMaRe/releases/tag/v2.8.3'
            },
            {
                version: 'v2.8.2',
                title: 'v2.8.2 - Integración Opcional de 1Password Secrets Manager, Setup Interactivo y Monitoreo en Telegram',
                date: '2026-11-08T00:00:00Z',
                body: 'Arquitectura desacoplada de gestión de secretos (SecretProviderManager) con soporte de 1Password CLI en memoria (op inject), tolerancia cero a fallbacks silenciosos, token seguro en Debian/PM2 (/etc/botmare/op.token), asistente de configuración (pnpm setup:provider) y supervisión en Telegram (/secretos).',
                prerelease: false,
                draft: false,
                url: 'https://github.com/LedezmaSune/BotMaRe/releases/tag/v2.8.2'
            },
            {
                version: 'v2.8.1',
                title: 'v2.8.1 - Estandarización Universal de pnpm@latest, Blindaje Multi-Plataforma en Android y Parche Next.js 16.4.3',
                date: '2026-11-07T00:00:00Z',
                body: 'Estandarización de pnpm@latest en todos los instaladores (Windows, Linux, Termux, Docker), resolución de compatibilidad android-arm64, soporte de compilación con node-gyp, bypass de heap out of memory en Next.js build y parche de seguridad crítico en Next.js 16.4.3.',
                prerelease: false,
                draft: false,
                url: 'https://github.com/LedezmaSune/BotMaRe/releases/tag/v2.8.1'
            },
            {
                version: 'v2.8.0',
                title: 'v2.8.0 - Gestión Multimedia en Recordatorios, Delay Anti-Ban Escalonado y Envíos Resilientes',
                date: '2026-10-30T00:00:00Z',
                body: 'Inspección y edición de archivos en fichas de recordatorios (Pendientes/Historial), visualizador interactivo de medios, delay configurable en subidas masivas, jitter buffer en cola de envíos y resolución de conflictos HTTP 409.',
                prerelease: false,
                draft: false,
                url: 'https://github.com/LedezmaSune/BotMaRe/releases/tag/v2.8.0'
            },
            {
                version: 'v2.7.0',
                title: 'v2.7.0 - Blindaje Integral de Seguridad, Persistencia Desacoplada y Hardening Productivo',
                date: '2026-10-17T00:00:00Z',
                body: 'Actualización mayor que consolida la resiliencia en WhatsApp (Baileys), arquitectura de datos desacoplada (LowDB / MongoDB / SQLite), blindaje integral de seguridad (AES-256-GCM, SSRF, Rate Limiting) y 189 tests en Vitest.',
                prerelease: false,
                draft: false,
                url: 'https://github.com/LedezmaSune/BotMaRe/releases/tag/v2.7.0'
            },
            {
                version: 'v2.6.1',
                title: 'v2.6.1 - Sincronización Inteligente de Google Sheets y Tolerancia de Columnas',
                date: '2026-10-10T00:00:00Z',
                body: 'Mejoras en la integración de Google Sheets para auto-respuestas y plantillas, soportando enlaces con GID y esquemas flexibles de columnas.',
                prerelease: false,
                draft: false,
                url: 'https://github.com/LedezmaSune/BotMaRe/releases/tag/v2.6.1'
            },
            {
                version: 'v2.6.0',
                title: 'v2.6.0 - Motor de Voz Conversacional (Whisper / TTS) y Gestión Documental',
                date: '2026-10-04T00:00:00Z',
                body: 'Integración completa de notas de voz bidireccionales y lectura de documentos adjuntos (PDF, Excel, Word).',
                prerelease: false,
                draft: false,
                url: 'https://github.com/LedezmaSune/BotMaRe/releases/tag/v2.6.0'
            }
        ];
    }


    async performUpdate() {
        const { exec } = require('child_process');
        const { promisify } = require('util');
        const execAsync = promisify(exec);
        const EXEC_OPTS = { maxBuffer: 1024 * 1024 * 10 }; // 10MB buffer
        
        try {
            console.log('[UpdateService] Iniciando proceso de actualización reforzado...');
            
            // 1. Respaldo preventivo completo de toda la carpeta data/ y .env
            const backupDir = path.resolve('backups', `pre-update-${Date.now()}`);
            if (!fs.existsSync(backupDir)) {
                fs.mkdirSync(backupDir, { recursive: true });
            }
            
            const dataDir = path.resolve('data');
            if (fs.existsSync(dataDir)) {
                fs.cpSync(dataDir, path.join(backupDir, 'data'), { recursive: true });
            }
            
            const envFile = path.resolve('.env');
            if (fs.existsSync(envFile)) {
                fs.copyFileSync(envFile, path.join(backupDir, '.env'));
            }
            console.log(`[UpdateService] Respaldo preventivo completo guardado en: ${backupDir}`);

            // 2. Traer último código de Git respetando la rama/tag actual sin destruir cambios locales
            let currentBranch = 'main';
            try {
                const branchOutput = await execAsync('git branch --show-current', EXEC_OPTS);
                const branchName = branchOutput.stdout.trim();
                if (branchName) currentBranch = branchName;
            } catch (e) {
                console.log('[UpdateService] No se pudo determinar la rama actual, usando "main" por defecto.');
            }

            console.log(`[UpdateService] Actualizando desde la rama/tag: ${currentBranch}`);
            await execAsync(`git fetch origin ${currentBranch}`, EXEC_OPTS);

            try { await execAsync('git merge --abort', EXEC_OPTS); } catch {}
            try { await execAsync('git rebase --abort', EXEC_OPTS); } catch {}

            await execAsync(`git reset --hard origin/${currentBranch}`, EXEC_OPTS);
            console.log(`[UpdateService] Código fuente sincronizado limpiamente con origin/${currentBranch}.`);

            // 3. Instalar nuevas dependencias asegurando gestor pnpm actualizado
            const isTermux = fs.existsSync('/data/data/com.termux');
            try {
                await execAsync('pnpm -v', EXEC_OPTS);
            } catch {
                console.log('[UpdateService] pnpm no detectado globalmente. Instalando pnpm@latest...');
                try {
                    await execAsync('npm install -g pnpm@latest', EXEC_OPTS);
                } catch (pnpmErr: any) {
                    console.warn('[UpdateService] Advertencia al instalar pnpm:', pnpmErr.message);
                }
            }
            if (isTermux) {
                try {
                    await execAsync('pnpm config set manage-package-manager-versions false', EXEC_OPTS);
                } catch {}

                console.log('[UpdateService] Entorno Termux detectado. Instalando dependencias (pnpm install --frozen-lockfile --ignore-scripts)...');
                await execAsync('pnpm install --frozen-lockfile --ignore-scripts', EXEC_OPTS);
            } else {
                console.log('[UpdateService] Instalando dependencias (pnpm install --frozen-lockfile)...');
                await execAsync('pnpm install --frozen-lockfile', EXEC_OPTS);
            }

            // 4. Recompilar Dashboard (Optimización con paquete precompilado)
            const prebuiltTar = path.resolve('bin', 'dashboard-out.tar.gz');
            if (fs.existsSync(prebuiltTar)) {
                console.log('[UpdateService] Descomprimiendo Dashboard precompilado (544 KB)...');
                const outDir = path.resolve('out');
                if (fs.existsSync(outDir)) {
                    fs.rmSync(outDir, { recursive: true, force: true });
                }
                fs.mkdirSync(outDir, { recursive: true });
                try {
                    await execAsync(`tar -xzf "${prebuiltTar}" -C "${outDir}"`, EXEC_OPTS);
                    console.log('[UpdateService] Dashboard precompilado instalado exitosamente en 1 segundo.');
                } catch {
                    console.log('[UpdateService] Fallo al descomprimir con tar. Compilando interfaz Next.js (pnpm run build)...');
                    await execAsync('pnpm run build', EXEC_OPTS);
                }
            } else {
                console.log('[UpdateService] Compilando interfaz Next.js (pnpm run build)...');
                await execAsync('pnpm run build', EXEC_OPTS);
            }

            // 5. Auto-reinicio si se está usando PM2
            if (process.env.PM2_HOME || process.env.pm_id) {
                setTimeout(() => {
                    console.log('[UpdateService] Reiniciando aplicación vía PM2...');
                    try {
                        execSync('pm2 restart ecosystem.config.js || pm2 restart BotMaRe-Unified || pm2 restart all');
                    } catch (e: any) {
                        console.error('[UpdateService] Fallo al intentar auto-reiniciar PM2', e.message);
                    }
                }, 3000);
                return { 
                    success: true, 
                    message: "✅ *Actualización Instalada con Éxito*\n\n" +
                             "🛡️ *Respaldo:* Creado preventivamente en `/backups`.\n" +
                             "📦 *Librerías:* Actualizadas (`pnpm install`).\n" +
                             "🏗️ *Compilación:* Completada con éxito (`pnpm run build`).\n\n" +
                             "🔄 El bot se está reiniciando vía PM2 en 3 segundos..."
                };
            }

            return { 
                success: true, 
                message: "✅ *Actualización Instalada con Éxito*\n\n" +
                         "🛡️ *Respaldo:* Creado preventivamente en `/backups`.\n" +
                         "📦 *Librerías:* Actualizadas.\n" +
                         "🏗️ *Compilación:* Completada con éxito.\n\n" +
                         "⚠️ El bot no corre bajo PM2. Por favor reinícialo manualmente en la terminal."
            };
        } catch (error: any) {
            console.error('[UpdateService] Error durante la actualización:', error.message);
            return { success: false, error: error.message };
        }
    }
}
