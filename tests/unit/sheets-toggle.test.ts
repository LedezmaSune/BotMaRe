import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockDb = vi.hoisted(() => ({
    listAutoresponders: vi.fn(),
    getUserState: vi.fn(),
    setUserState: vi.fn(),
    getSheetSyncSettings: vi.fn(),
}));

vi.mock('../../src/core/db', () => mockDb);

import { AutoresponderService } from '../../src/modules/autoresponders/autoresponder.service';

describe('Google Sheets Toggle (SHEETS ON/OFF) in AutoresponderService', () => {
    let service: AutoresponderService;

    const sampleRules = [
        {
            id: 1,
            keyword: 'catalogo',
            matchType: 'exact',
            response: 'Aquí está el catálogo desde Sheets',
            isActive: true,
            parentId: null,
            options: JSON.stringify({ source: 'sheets_synced', image: null }),
        },
        {
            id: 2,
            keyword: 'soporte',
            matchType: 'exact',
            response: 'Respuesta manual local',
            isActive: true,
            parentId: null,
            options: JSON.stringify({ source: 'manual' }),
        },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        mockDb.listAutoresponders.mockResolvedValue(sampleRules);
        mockDb.getUserState.mockResolvedValue(null);
        mockDb.setUserState.mockResolvedValue(undefined);
        service = new AutoresponderService();
    });

    it('matches sheets_synced rules when Google Sheets module is active', async () => {
        mockDb.getSheetSyncSettings.mockResolvedValue({ isActive: true, spreadsheetId: 'sheet-123' });

        const matched = await service.match('catalogo', '5215555555555@s.whatsapp.net');

        expect(matched).not.toBeNull();
        expect(matched?.id).toBe(1);
    });

    it('ignores sheets_synced rules when Google Sheets module is off while keeping manual rules active', async () => {
        mockDb.getSheetSyncSettings.mockResolvedValue({ isActive: false, spreadsheetId: 'sheet-123' });

        const sheetMatch = await service.match('catalogo', '5215555555555@s.whatsapp.net');
        expect(sheetMatch).toBeNull();

        const manualMatch = await service.match('soporte', '5215555555555@s.whatsapp.net');
        expect(manualMatch).not.toBeNull();
        expect(manualMatch?.id).toBe(2);
    });

    it('ignores sheets_synced rules when sheet settings do not exist (null)', async () => {
        mockDb.getSheetSyncSettings.mockResolvedValue(null);

        const sheetMatch = await service.match('catalogo', '5215555555555@s.whatsapp.net');
        expect(sheetMatch).toBeNull();
    });
});
