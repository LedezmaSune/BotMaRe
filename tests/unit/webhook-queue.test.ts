import { describe, expect, it, vi } from 'vitest';
import { WebhookQueueService } from '../../src/modules/webhooks/webhook-queue.service';
import { MessageService } from '../../src/modules/messages/message.service';

vi.mock('../../src/utils/safeHttp', () => ({
    safeDownload: vi.fn().mockResolvedValue({
        data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]),
        headers: { 'content-type': 'image/png' },
        contentType: 'image/png',
    }),
}));

describe('WebhookQueueService & Anti-Ban Typing Optimization', () => {
    it('processes jobs in FIFO order, preserves anti-ban typing by default, and honors fast=true', async () => {
        const calls: Array<{ phone: string; text: string; skipTyping: boolean }> = [];
        const mockWa = {
            sendMessage: vi.fn(async (phone: string, text: string, opts?: { skipTyping?: boolean }) => {
                calls.push({ phone, text, skipTyping: Boolean(opts?.skipTyping) });
                return { ok: true };
            }),
            sendMediaFromUrl: vi.fn(),
        };

        const queue = new WebhookQueueService(mockWa as any, {
            burstDelayMs: () => 0,
            retryBaseDelayMs: 5,
        });

        const first = queue.enqueueAndWait({ phone: '5211111111111', message: 'Primero' });
        const second = queue.enqueueAndWait({ phone: '5212222222222', message: 'Segundo', fast: true });

        const [res1, res2] = await Promise.all([first, second]);

        expect(res1.job.status).toBe('sent');
        expect(res2.job.status).toBe('sent');
        expect(typeof res1.job.durationMs).toBe('number');
        expect(calls).toEqual([
            { phone: '5211111111111', text: 'Primero', skipTyping: false },
            { phone: '5212222222222', text: 'Segundo', skipTyping: true },
        ]);

        const logs = queue.getLogs(10);
        expect(logs.stats.sent).toBe(2);
        expect(logs.stats.failed).toBe(0);
    });

    it('deduplicates repeated requests using idempotencyKey', async () => {
        const mockWa = {
            sendMessage: vi.fn().mockResolvedValue({ ok: true }),
            sendMediaFromUrl: vi.fn(),
        };

        const queue = new WebhookQueueService(mockWa as any, {
            burstDelayMs: () => 0,
            retryBaseDelayMs: 5,
        });

        const first = await queue.enqueueAndWait({
            phone: '5215555555555',
            message: 'Factura #100',
            idempotencyKey: 'sheet-row-100',
        });

        const second = queue.enqueue({
            phone: '5215555555555',
            message: 'Factura #100',
            idempotencyKey: 'sheet-row-100',
        });

        expect(first.duplicate).toBe(false);
        expect(second.duplicate).toBe(true);
        expect(second.job.id).toBe(first.job.id);
        expect(mockWa.sendMessage).toHaveBeenCalledTimes(1);
    });

    it('retries automatically on transient errors and supports manual retryJob after maxAttempts', async () => {
        let count = 0;
        const mockWa = {
            sendMessage: vi.fn(async () => {
                count += 1;
                if (count === 1) throw new Error('WhatsApp reconectando');
                return { ok: true };
            }),
            sendMediaFromUrl: vi.fn(),
        };

        const queue = new WebhookQueueService(mockWa as any, {
            maxAttempts: 3,
            burstDelayMs: () => 0,
            retryBaseDelayMs: 5,
        });

        const res = await queue.enqueueAndWait({ phone: '5213333333333', message: 'Hola' });
        expect(res.job.status).toBe('sent');
        expect(res.job.attempts).toBe(2);

        // Now force permanent failure, then manual retry
        let failAlways = true;
        const mockWa2 = {
            sendMessage: vi.fn(async () => {
                if (failAlways) throw new Error('Sin conexión');
                return { ok: true };
            }),
            sendMediaFromUrl: vi.fn(),
        };

        const queue2 = new WebhookQueueService(mockWa2 as any, {
            maxAttempts: 2,
            burstDelayMs: () => 0,
            retryBaseDelayMs: 5,
        });

        await expect(
            queue2.enqueueAndWait({ phone: '5214444444444', message: 'Fallará primero' })
        ).rejects.toThrow('Sin conexión');

        const failedJob = queue2.getLogs(5).jobs[0];
        expect(failedJob.status).toBe('failed');
        expect(failedJob.attempts).toBe(2);

        failAlways = false;
        const retried = queue2.retryJob(failedJob.id);
        expect(retried).not.toBeNull();

        await new Promise((resolve) => setTimeout(resolve, 40));
        expect(queue2.getJob(failedJob.id)?.status).toBe('sent');
    });

    it('sendMediaFromUrl simulates presence only once when skipTyping is false and zero times when skipTyping is true', async () => {
        const mockClient = {
            sendPresence: vi.fn().mockResolvedValue(undefined),
            sendRaw: vi.fn().mockResolvedValue({ key: { id: 'm1' } }),
        };

        const service = new MessageService(mockClient as any);

        await service.sendMediaFromUrl(
            '5215555555555',
            'https://example.com/foto.png',
            'Hola',
            'image',
            { skipTyping: true }
        );
        expect(mockClient.sendPresence).not.toHaveBeenCalled();

        const timeoutSpy = vi
            .spyOn(global, 'setTimeout')
            .mockImplementation(((fn: (...args: any[]) => void) => {
                fn();
                return 0 as any;
            }) as any);

        try {
            await service.sendMediaFromUrl(
                '5215555555555',
                'https://example.com/foto.png',
                'Hola',
                'image',
                { skipTyping: false }
            );
        } finally {
            timeoutSpy.mockRestore();
        }

        // Only 1 composing + 1 paused (NOT doubled!)
        const composingCalls = mockClient.sendPresence.mock.calls.filter((c) => c[1] === 'composing');
        const pausedCalls = mockClient.sendPresence.mock.calls.filter((c) => c[1] === 'paused');
        expect(composingCalls).toHaveLength(1);
        expect(pausedCalls).toHaveLength(1);
    });
});
