const mockInvoke = jest.fn();
const mockFetchRealPlaces = jest.fn();

jest.mock('expo-location', () => ({
    Accuracy: { Balanced: 3 },
    getForegroundPermissionsAsync: jest.fn(),
    requestForegroundPermissionsAsync: jest.fn(),
    getCurrentPositionAsync: jest.fn(),
    getLastKnownPositionAsync: jest.fn(),
}));

jest.mock('../../lib/supabase', () => ({
    supabase: {
        functions: {
            invoke: (...args: unknown[]) => mockInvoke(...args),
        },
    },
}));

jest.mock('../placesValidationService', () => ({
    fetchRealPlaces: (...args: unknown[]) => mockFetchRealPlaces(...args),
}));

import { PlacesService } from '../placeService';

const SAMPLE_FILTERS = {
    budget: '$$' as const,
    type: 'gastronomia' as const,
    period: 'noite' as const,
    latitude: -2.53,
    longitude: -44.3,
};

const SAMPLE_REAL_PLACES = [
    {
        placeId: 'p-1',
        name: 'Bistrô da Ilha',
        address: 'Av. Litorânea, 100',
        lat: -2.49,
        lng: -44.24,
        rating: 4.5,
        priceLevel: null,
        categories: ['catering.restaurant'],
        openNow: true,
        distance: 1500,
    },
];

describe('PlacesService.searchPlaces — tratamento de erro 502 e retentativa', () => {
    beforeEach(() => {
        mockInvoke.mockReset();
        mockFetchRealPlaces.mockReset();
        mockFetchRealPlaces.mockResolvedValue(SAMPLE_REAL_PLACES);
    });

    it('retenta automaticamente quando recebe erro 502 transitório e retorna os lugares', async () => {
        mockInvoke
            .mockResolvedValueOnce({
                data: null,
                error: { context: { status: 502 } },
            })
            .mockResolvedValueOnce({
                data: {
                    content: JSON.stringify({
                        places: [
                            {
                                name: 'Bistrô da Ilha',
                                address: 'Av. Litorânea, 100',
                                latitude: -2.49,
                                longitude: -44.24,
                                description: 'Ótimo ambiente para um jantar a dois.',
                                romanticActivity: 'Jantar à luz de velas.',
                                specialTip: 'Reserve mesa próxima à janela.',
                                openingHours: '18h às 23h',
                            },
                        ],
                    }),
                },
                error: null,
            });

        const places = await PlacesService.searchPlaces(SAMPLE_FILTERS);

        expect(mockInvoke).toHaveBeenCalledTimes(2);
        expect(places).toHaveLength(1);
        expect(places[0].name).toBe('Bistrô da Ilha');
    });

    it('exibe mensagem amigável sem código 502 quando todas as tentativas falham', async () => {
        mockInvoke.mockResolvedValue({
            data: null,
            error: { context: { status: 502 } },
        });

        await expect(PlacesService.searchPlaces(SAMPLE_FILTERS)).rejects.toThrow(
            'Não foi possível buscar recomendações no momento. Tente novamente.'
        );
        expect(mockInvoke).toHaveBeenCalledTimes(2);
    });

    it('mantém mensagem de limite diário em 429 sem retentar', async () => {
        mockInvoke.mockResolvedValueOnce({
            data: null,
            error: {
                context: {
                    status: 429,
                    json: async () => ({ error: 'daily_limit_reached' }),
                },
            },
        });

        await expect(PlacesService.searchPlaces(SAMPLE_FILTERS)).rejects.toThrow(
            'Você atingiu o limite de buscas de hoje. Volte amanhã! 💕'
        );
        expect(mockInvoke).toHaveBeenCalledTimes(1);
    });

    it('inclui critérios de estacionamento e acessibilidade no prompt enviado à IA', async () => {
        mockInvoke.mockResolvedValueOnce({
            data: {
                content: JSON.stringify({
                    places: [
                        {
                            name: 'Bistrô da Ilha',
                            address: 'Av. Litorânea, 100',
                            latitude: -2.49,
                            longitude: -44.24,
                            description: 'Ambiente acessível com estacionamento.',
                            romanticActivity: 'Jantar especial.',
                            specialTip: 'Chegue cedo.',
                            openingHours: '18h às 23h',
                            temEstacionamento: true,
                            acessivel: true,
                        },
                    ],
                }),
            },
            error: null,
        });

        const places = await PlacesService.searchPlaces({
            ...SAMPLE_FILTERS,
            temEstacionamento: true,
            acessivel: true,
        });

        const [, callOptions] = mockInvoke.mock.calls[0];
        expect(callOptions.body.prompt).toContain('estacionamento');
        expect(callOptions.body.prompt).toContain('Acessibilidade obrigatória');
        expect(places[0].temEstacionamento).toBe(true);
        expect(places[0].acessivel).toBe(true);
    });
});
