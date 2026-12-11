import crypto from 'crypto';
import type { MessageService } from '../messages/message.service';

export type WebhookJobStatus = 'queued' | 'processing' | 'retrying' | 'sent' | 'failed';
export type WebhookMediaType = 'image' | 'document' | 'video' | 'audio';

export interface WebhookJobInput {
    phone: string;
    message?: string;
    mediaUrl?: string;
    mediaType?: WebhookMediaType;
    fast?: boolean;
    idempotencyKey?: string;
}

export interface WebhookJob extends WebhookJobInput {
    id: string;
    status: WebhookJobStatus;
    attempts: number;
    maxAttempts: number;
    receivedAt: number;
    startedAt?: number;
    completedAt?: number;
    durationMs?: number;
    error?: string;
}

export interface WebhookQueueStats {
    queued: number;
    processing: number;
    retrying: number;
    sent: number;
    failed: number;
    total: number;
    avgDurationMs: number;
}

export interface WebhookQueueConfig {
    maxHistory?: number;
    maxAttempts?: number;
    maxIdempotencyEntries?: number;
    burstDelayMs?: () => number;
    retryBaseDelayMs?: number;
}

type JobWaiter = {
    resolve: (job: WebhookJob) => void;
    reject: (err: Error) => void;
};

/**
 * Cola FIFO asíncrona en memoria para webhooks entrantes (Google Apps Script, Make, Zapier, n8n).
 * - Responde inmediato (202 Accepted) sin bloquear el script externo.
 * - Mantiene orden secuencial y respiro anti-ban entre mensajes en ráfaga.
 * - Reintenta automáticamente ante micro-cortes de WhatsApp.
 * - Previene duplicados mediante idempotencyKey y conserva historial para el Dashboard.
 */
export class WebhookQueueService {
    private readonly queue: WebhookJob[] = [];
    private readonly history: WebhookJob[] = [];
    private readonly idempotencyIndex = new Map<string, WebhookJob>();
    private readonly waiters = new Map<string, JobWaiter[]>();
    private isProcessing = false;

    private readonly maxHistory: number;
    private readonly maxAttempts: number;
    private readonly maxIdempotencyEntries: number;
    private readonly burstDelayMs: () => number;
    private readonly retryBaseDelayMs: number;

    constructor(
        private readonly waService: Pick<MessageService, 'sendMessage' | 'sendMediaFromUrl'>,
        config: WebhookQueueConfig = {}
    ) {
        this.maxHistory = config.maxHistory ?? 100;
        this.maxAttempts = config.maxAttempts ?? 3;
        this.maxIdempotencyEntries = config.maxIdempotencyEntries ?? 500;
        this.burstDelayMs = config.burstDelayMs ?? (() => 600 + Math.floor(Math.random() * 600));
        this.retryBaseDelayMs = config.retryBaseDelayMs ?? 2000;
    }

    enqueue(input: WebhookJobInput): { job: WebhookJob; duplicate: boolean } {
        const cleanKey = input.idempotencyKey?.trim();
        if (cleanKey) {
            const existing = this.idempotencyIndex.get(cleanKey);
            if (existing && existing.status !== 'failed') {
                return { job: existing, duplicate: true };
            }
        }

        const job: WebhookJob = {
            id: `wh_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
            phone: String(input.phone).trim(),
            message: typeof input.message === 'string' ? input.message : undefined,
            mediaUrl: typeof input.mediaUrl === 'string' && input.mediaUrl.trim() ? input.mediaUrl.trim() : undefined,
            mediaType: input.mediaType,
            fast: Boolean(input.fast),
            idempotencyKey: cleanKey || undefined,
            status: 'queued',
            attempts: 0,
            maxAttempts: this.maxAttempts,
            receivedAt: Date.now(),
        };

        this.history.unshift(job);
        if (this.history.length > this.maxHistory) {
            this.history.pop();
        }

        if (cleanKey) {
            if (this.idempotencyIndex.size >= this.maxIdempotencyEntries) {
                const oldestKey = this.idempotencyIndex.keys().next().value;
                if (oldestKey) this.idempotencyIndex.delete(oldestKey);
            }
            this.idempotencyIndex.set(cleanKey, job);
        }

        this.queue.push(job);
        void this.processLoop();

        return { job, duplicate: false };
    }

    enqueueAndWait(input: WebhookJobInput): Promise<{ job: WebhookJob; duplicate: boolean }> {
        const { job, duplicate } = this.enqueue(input);
        if (job.status === 'sent') {
            return Promise.resolve({ job, duplicate });
        }
        if (job.status === 'failed') {
            return Promise.reject(new Error(job.error || 'Error al enviar webhook'));
        }

        return new Promise((resolve, reject) => {
            const list = this.waiters.get(job.id) || [];
            list.push({
                resolve: (finished) => resolve({ job: finished, duplicate }),
                reject,
            });
            this.waiters.set(job.id, list);
        });
    }

    retryJob(jobId: string): WebhookJob | null {
        const job = this.history.find((item) => item.id === jobId);
        if (!job || job.status !== 'failed') {
            return null;
        }

        job.status = 'queued';
        job.attempts = 0;
        job.error = undefined;
        job.startedAt = undefined;
        job.completedAt = undefined;
        job.durationMs = undefined;
        job.receivedAt = Date.now();

        this.queue.push(job);
        void this.processLoop();
        return job;
    }

    getJob(jobId: string): WebhookJob | undefined {
        return this.history.find((item) => item.id === jobId);
    }

    getLogs(limit = 50): { stats: WebhookQueueStats; jobs: WebhookJob[] } {
        let queued = 0;
        let processing = 0;
        let retrying = 0;
        let sent = 0;
        let failed = 0;
        let durationSum = 0;
        let durationCount = 0;

        for (const job of this.history) {
            if (job.status === 'queued') queued++;
            else if (job.status === 'processing') processing++;
            else if (job.status === 'retrying') retrying++;
            else if (job.status === 'sent') {
                sent++;
                if (typeof job.durationMs === 'number') {
                    durationSum += job.durationMs;
                    durationCount++;
                }
            } else if (job.status === 'failed') failed++;
        }

        const avgDurationMs = durationCount > 0 ? Math.round(durationSum / durationCount) : 0;

        return {
            stats: {
                queued,
                processing,
                retrying,
                sent,
                failed,
                total: this.history.length,
                avgDurationMs,
            },
            jobs: limit > 0 ? this.history.slice(0, limit) : [],
        };
    }

    private settleWaiters(job: WebhookJob, err?: Error): void {
        const list = this.waiters.get(job.id);
        if (!list || list.length === 0) return;
        this.waiters.delete(job.id);
        for (const waiter of list) {
            if (err) waiter.reject(err);
            else waiter.resolve(job);
        }
    }

    private async dispatch(job: WebhookJob): Promise<void> {
        const sendOptions = { skipTyping: Boolean(job.fast) };
        if (job.mediaUrl) {
            const resolvedType: WebhookMediaType =
                job.mediaType ||
                (job.mediaUrl.includes('download') || job.mediaUrl.toLowerCase().includes('.pdf')
                    ? 'document'
                    : 'image');
            const caption =
                job.message && job.message.trim().length > 0 ? job.message.trim() : undefined;
            await this.waService.sendMediaFromUrl(
                job.phone,
                job.mediaUrl,
                caption,
                resolvedType,
                sendOptions
            );
        } else {
            await this.waService.sendMessage(job.phone, job.message || '', sendOptions);
        }
    }

    private async processLoop(): Promise<void> {
        if (this.isProcessing) return;
        this.isProcessing = true;

        try {
            while (this.queue.length > 0) {
                const job = this.queue.shift()!;
                job.startedAt = job.startedAt || Date.now();

                let succeeded = false;
                let lastError: Error | null = null;

                while (job.attempts < job.maxAttempts && !succeeded) {
                    job.attempts += 1;
                    job.status = job.attempts === 1 ? 'processing' : 'retrying';

                    try {
                        await this.dispatch(job);
                        succeeded = true;
                        job.status = 'sent';
                        job.error = undefined;
                        job.completedAt = Date.now();
                        job.durationMs = job.completedAt - job.receivedAt;
                        console.log(
                            `[Webhooks] ✅ Enviado a ${job.phone} (${job.id}) en ${job.durationMs}ms (intento ${job.attempts}/${job.maxAttempts})`
                        );
                        this.settleWaiters(job);
                    } catch (err: any) {
                        lastError = err instanceof Error ? err : new Error(String(err));
                        job.error = lastError.message;

                        if (job.attempts < job.maxAttempts) {
                            job.status = 'retrying';
                            const retryWait = this.retryBaseDelayMs * job.attempts;
                            console.warn(
                                `[Webhooks] ⚠️ Fallo enviando a ${job.phone} (${job.id}), reintento ${job.attempts}/${job.maxAttempts} en ${retryWait}ms: ${lastError.message}`
                            );
                            if (retryWait > 0) {
                                await new Promise((resolve) => setTimeout(resolve, retryWait));
                            }
                        } else {
                            job.status = 'failed';
                            job.completedAt = Date.now();
                            job.durationMs = job.completedAt - job.receivedAt;
                            console.error(
                                `[Webhooks] ❌ Fallo definitivo en ${job.phone} (${job.id}) tras ${job.attempts} intentos: ${lastError.message}`
                            );
                            this.settleWaiters(job, lastError);
                        }
                    }
                }

                // Respiro anti-ban solo cuando hay más mensajes esperando en ráfaga
                if (this.queue.length > 0) {
                    const delay = this.burstDelayMs();
                    if (delay > 0) {
                        await new Promise((resolve) => setTimeout(resolve, delay));
                    }
                }
            }
        } finally {
            this.isProcessing = false;
        }
    }
}
