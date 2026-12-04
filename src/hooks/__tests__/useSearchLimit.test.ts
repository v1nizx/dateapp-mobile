jest.mock('../../lib/supabase', () => ({ supabase: {} }));
jest.mock('../../context/PlanContext', () => ({ usePlan: () => ({ isPremium: false }) }));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

import { getTodayDateString } from '../useSearchLimit';

describe('getTodayDateString', () => {
    it('formata a data em YYYY-MM-DD no fuso America/Sao_Paulo', () => {
        // 2026-12-05T01:30:00Z corresponde a 2026-12-04 22:30 em Brasília (-03:00)
        const date = new Date('2026-12-05T01:30:00.000Z');
        expect(getTodayDateString(date)).toBe('2026-12-04');
    });
});
