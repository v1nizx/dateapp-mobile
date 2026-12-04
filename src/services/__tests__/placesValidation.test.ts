jest.mock('../../lib/supabase', () => ({ supabase: {} }));

import { buildAddress } from '../placesValidationService';

describe('buildAddress', () => {
    it('combina address_line1 e address_line2', () => {
        expect(buildAddress({ address_line1: 'Av. Litorânea, 10', address_line2: 'Calhau' }))
            .toBe('Av. Litorânea, 10, Calhau');
    });

    it('usa fallback formatted quando lines estão ausentes', () => {
        expect(buildAddress({ formatted: 'São Luís, MA, Brasil' })).toBe('São Luís, MA, Brasil');
    });

    it('retorna string vazia quando não há dados de endereço', () => {
        expect(buildAddress({})).toBe('');
    });
});
