const mockInvoke = jest.fn();

jest.mock('../../lib/supabase', () => ({
    supabase: {
        functions: {
            invoke: (...args: unknown[]) => mockInvoke(...args),
        },
    },
}));

import { buildAddress, fetchRealPlaces, matchesCuisineSubtype } from '../placesValidationService';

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

describe('matchesCuisineSubtype', () => {
    it('identifica culinária pelo nome sem depender de acentos', () => {
        expect(matchesCuisineSubtype({ name: 'Restaurante Camarão do Mar', categories: ['catering.restaurant'] }, 'frutos-do-mar')).toBe(true);
        expect(matchesCuisineSubtype({ name: 'Temakeria Sakura', categories: ['catering.restaurant'] }, 'sushi')).toBe(true);
        expect(matchesCuisineSubtype({ name: 'Churrascaria Brasa Viva', categories: ['catering.restaurant'] }, 'churrasco')).toBe(true);
    });

    it('identifica culinária pelas categorias do Geoapify', () => {
        expect(matchesCuisineSubtype({ name: 'Casa Verde', categories: ['catering.restaurant.vegetarian'] }, 'vegetariana')).toBe(true);
    });

    it('retorna false quando não corresponde à culinária', () => {
        expect(matchesCuisineSubtype({ name: 'Cafeteria Central', categories: ['catering.cafe'] }, 'sushi')).toBe(false);
    });
});

describe('fetchRealPlaces com subcategoria de gastronomia', () => {
    beforeEach(() => {
        mockInvoke.mockReset();
    });

    it('busca categoria específica e complementa com busca ampla priorizando matches de culinária', async () => {
        mockInvoke
            .mockResolvedValueOnce({
                data: {
                    features: [
                        {
                            properties: {
                                place_id: 'sushi-1',
                                name: 'Haru Sushi',
                                address_line1: 'Av. dos Holandeses, 100',
                                categories: ['catering.restaurant.sushi'],
                                distance: 1200,
                            },
                            geometry: { coordinates: [-44.23, -2.5] },
                        },
                    ],
                },
                error: null,
            })
            .mockResolvedValueOnce({
                data: {
                    features: [
                        {
                            properties: {
                                place_id: 'generic-1',
                                name: 'Restaurante Comum',
                                address_line1: 'Rua A, 10',
                                categories: ['catering.restaurant'],
                                distance: 500,
                            },
                            geometry: { coordinates: [-44.24, -2.51] },
                        },
                        {
                            properties: {
                                place_id: 'sushi-2',
                                name: 'Temakeria do Farol',
                                address_line1: 'Rua B, 20',
                                categories: ['catering.restaurant'],
                                distance: 2500,
                            },
                            geometry: { coordinates: [-44.22, -2.49] },
                        },
                    ],
                },
                error: null,
            });

        const places = await fetchRealPlaces({
            type: 'gastronomia',
            budget: '$$',
            period: 'noite',
            latitude: -2.5,
            longitude: -44.25,
            cuisineSubtype: 'sushi',
        });

        expect(mockInvoke).toHaveBeenCalledTimes(2);
        expect(mockInvoke).toHaveBeenNthCalledWith(1, 'places-proxy', {
            body: expect.objectContaining({
                categories: 'catering.restaurant.sushi,catering.restaurant.japanese',
            }),
        });
        expect(places.slice(0, 2).map(p => p.placeId).sort()).toEqual(['sushi-1', 'sushi-2']);
    });
});
