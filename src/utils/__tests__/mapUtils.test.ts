jest.mock('react-native', () => ({
    Platform: { OS: 'android' },
    Linking: {
        canOpenURL: jest.fn(),
        openURL: jest.fn(),
    },
}));

import { Platform } from 'react-native';
import { buildMapUrl } from '../mapUtils';

describe('buildMapUrl', () => {
    const samplePlace = {
        name: 'Bistrô Central',
        address: 'Rua das Flores, 100',
        latitude: -2.5307,
        longitude: -44.3068,
    };

    it('gera URL geo: no Android quando há coordenadas', () => {
        (Platform as { OS: string }).OS = 'android';
        expect(buildMapUrl(samplePlace)).toBe('geo:-2.5307,-44.3068?q=Bistr%C3%B4%20Central');
    });

    it('gera URL maps:// no iOS quando há coordenadas', () => {
        (Platform as { OS: string }).OS = 'ios';
        expect(buildMapUrl(samplePlace)).toBe('maps://?q=Bistr%C3%B4%20Central&ll=-2.5307,-44.3068');
    });

    it('usa fallback web do Google Maps quando faltam coordenadas', () => {
        const url = buildMapUrl({ name: 'Bistrô Central', address: 'Centro', latitude: 0, longitude: 0 });
        expect(url).toContain('https://www.google.com/maps/search/?api=1&query=');
        expect(url).toContain('Bistr%C3%B4%20Central');
    });
});
