import { EventEmitter } from 'events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockSocketState = vi.hoisted(() => {
    return {
        ev: null as unknown as EventEmitter,
        end: vi.fn(),
        logout: vi.fn().mockResolvedValue(undefined),
        sendMessage: vi.fn().mockResolvedValue({ key: { id: 'msg-1' }, message: { conversation: 'ok' } }),
        groupFetchAllParticipating: vi.fn().mockResolvedValue({}),
        registered: false,
    };
});

const mockAuthFns = vi.hoisted(() => ({
    saveCreds: vi.fn().mockResolvedValue(undefined),
    purgePreKeys: vi.fn(),
    close: vi.fn(),
    clear: vi.fn(),
}));

const mockMakeWASocket = vi.hoisted(() =>
    vi.fn(() => ({
        ev: mockSocketState.ev,
        end: mockSocketState.end,
        logout: mockSocketState.logout,
        sendMessage: mockSocketState.sendMessage,
        groupFetchAllParticipating: mockSocketState.groupFetchAllParticipating,
    }))
);

const mockFetchLatestWaWebVersion = vi.hoisted(() =>
    vi.fn().mockResolvedValue({ version: [2, 3000, 1057625226], isLatest: true })
);

const mockFetchLatestBaileysVersion = vi.hoisted(() =>
    vi.fn().mockResolvedValue({ version: [2, 3000, 1043857760], isLatest: false })
);

vi.mock('@whiskeysockets/baileys', () => ({
    default: mockMakeWASocket,
    fetchLatestWaWebVersion: mockFetchLatestWaWebVersion,
    fetchLatestBaileysVersion: mockFetchLatestBaileysVersion,
    makeCacheableSignalKeyStore: vi.fn((keys: any) => keys),
    DisconnectReason: {
        loggedOut: 401,
        restartRequired: 515,
    },
    proto: {},
}));

vi.mock('../../src/infrastructure/whatsapp/sqlite-auth', () => ({
    useSQLiteAuthState: vi.fn(async () => ({
        state: {
            creds: { registered: mockSocketState.registered },
            keys: { get: vi.fn(), set: vi.fn() },
        },
        saveCreds: mockAuthFns.saveCreds,
        purgePreKeys: mockAuthFns.purgePreKeys,
        close: mockAuthFns.close,
        clear: mockAuthFns.clear,
    })),
}));

import { WhatsAppClient, resolveWhatsAppVersion } from '../../src/infrastructure/whatsapp/client';

describe('WhatsAppClient & resolveWhatsAppVersion', () => {
    let client: WhatsAppClient;

    beforeEach(() => {
        vi.clearAllMocks();
        mockSocketState.ev = new EventEmitter();
        mockSocketState.registered = false;
        mockSocketState.logout.mockResolvedValue(undefined);
        mockFetchLatestWaWebVersion.mockResolvedValue({
            version: [2, 3000, 1057625226],
            isLatest: true,
        });
        mockFetchLatestBaileysVersion.mockResolvedValue({
            version: [2, 3000, 1043857760],
            isLatest: false,
        });
        client = new WhatsAppClient();
    });

    afterEach(async () => {
        vi.useRealTimers();
        await client.disconnect();
    });

    it('resolveWhatsAppVersion prefers live fetchLatestWaWebVersion when isLatest is true', async () => {
        const waWebFetcher = vi.fn().mockResolvedValue({
            version: [2, 3000, 1057625226],
            isLatest: true,
        });
        const baileysFetcher = vi.fn().mockResolvedValue({
            version: [2, 3000, 1043857760],
            isLatest: true,
        });

        const result = await resolveWhatsAppVersion(waWebFetcher as any, baileysFetcher as any);

        expect(waWebFetcher).toHaveBeenCalledWith({ timeout: 10000 });
        expect(baileysFetcher).not.toHaveBeenCalled();
        expect(result).toEqual({
            version: [2, 3000, 1057625226],
            isLatest: true,
            source: 'wa-web',
        });
    });

    it('resolveWhatsAppVersion falls back to fetchLatestBaileysVersion when waWeb throws or is not latest', async () => {
        const waWebThrows = vi.fn().mockRejectedValue(new Error('network error'));
        const baileysOk = vi.fn().mockResolvedValue({
            version: [2, 3000, 1049999999],
            isLatest: true,
        });

        const res1 = await resolveWhatsAppVersion(waWebThrows as any, baileysOk as any);
        expect(res1).toEqual({
            version: [2, 3000, 1049999999],
            isLatest: true,
            source: 'baileys-github',
        });

        const waWebStale = vi.fn().mockResolvedValue({
            version: [2, 3000, 1043857760],
            isLatest: false,
        });
        const baileysStale = vi.fn().mockResolvedValue({
            version: [2, 3000, 1043857760],
            isLatest: false,
        });

        const res2 = await resolveWhatsAppVersion(waWebStale as any, baileysStale as any);
        expect(baileysStale).toHaveBeenCalledWith({ timeout: 10000 });
        expect(res2).toEqual({
            version: [2, 3000, 1043857760],
            isLatest: false,
            source: 'bundled-fallback',
        });
    });

    it('does not trigger process unhandledRejection on connection close (405) with no sendRaw waiter', async () => {
        const unhandled: unknown[] = [];
        const listener = (reason: unknown) => {
            unhandled.push(reason);
        };
        process.on('unhandledRejection', listener);

        try {
            await client.connect();
            mockSocketState.ev.emit('connection.update', {
                connection: 'close',
                lastDisconnect: { error: { output: { statusCode: 405 } } as any },
            });

            await new Promise((resolve) => setTimeout(resolve, 25));
            expect(unhandled).toHaveLength(0);
        } finally {
            process.off('unhandledRejection', listener);
        }
    });

    it('rejects an active sendRaw waiter when connection closes before opening', async () => {
        await client.connect();

        const sendPromise = client.sendRaw('5215555555555@s.whatsapp.net', { text: 'hola' });
        const assertion = expect(sendPromise).rejects.toThrow(
            'WhatsApp Client no disponible (Conexión cerrada por WhatsApp)'
        );

        mockSocketState.ev.emit('connection.update', {
            connection: 'close',
            lastDisconnect: { error: { output: { statusCode: 405 } } as any },
        });

        await assertion;
    });

    it('resetSession skips socket.logout() when disconnected and resolves immediately', async () => {
        await client.connect();
        await client.resetSession();

        expect(mockSocketState.logout).not.toHaveBeenCalled();
        expect(mockSocketState.end).toHaveBeenCalled();
        expect(mockAuthFns.clear).toHaveBeenCalledTimes(1);
        expect(mockAuthFns.close).toHaveBeenCalledTimes(1);
        expect(client.getStatus()).toEqual({ state: 'disconnected', qr: null });
    });

    it('clears auth after 3 consecutive 405 disconnects only when session is unregistered', async () => {
        vi.useFakeTimers();

        // Case A: unregistered session -> 3 consecutive 405s trigger authClearFn()
        mockSocketState.registered = false;
        await client.connect();

        for (let i = 0; i < 3; i++) {
            mockSocketState.ev.emit('connection.update', {
                connection: 'close',
                lastDisconnect: { error: { output: { statusCode: 405 } } as any },
            });
        }
        expect(mockAuthFns.clear).toHaveBeenCalledTimes(1);

        await client.disconnect();
        vi.clearAllTimers();
        vi.clearAllMocks();

        // Case B: registered session -> 3 consecutive 405s do NOT wipe credentials
        mockSocketState.registered = true;
        client = new WhatsAppClient();
        await client.connect();

        for (let i = 0; i < 3; i++) {
            mockSocketState.ev.emit('connection.update', {
                connection: 'close',
                lastDisconnect: { error: { output: { statusCode: 405 } } as any },
            });
        }
        expect(mockAuthFns.clear).not.toHaveBeenCalled();
    });
});
