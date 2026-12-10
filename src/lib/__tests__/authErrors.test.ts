import { getAuthErrorMessage, normalizeSupabaseUrl } from '../authErrors';

describe('normalizeSupabaseUrl', () => {
    it('remove espaços, quebras de linha e sufixos como /rest/v1/', () => {
        expect(normalizeSupabaseUrl('https://zfhqxifxrvkzdvfidusf.supabase.co/rest/v1/\r\n')).toBe(
            'https://zfhqxifxrvkzdvfidusf.supabase.co',
        );
        expect(normalizeSupabaseUrl('https://zfhqxifxrvkzdvfidusf.supabase.co/')).toBe(
            'https://zfhqxifxrvkzdvfidusf.supabase.co',
        );
        expect(normalizeSupabaseUrl('')).toBeUndefined();
        expect(normalizeSupabaseUrl(undefined)).toBeUndefined();
    });
});

describe('getAuthErrorMessage', () => {
    it('traduz credenciais inválidas', () => {
        expect(getAuthErrorMessage({ code: 'invalid_credentials' })).toContain('E-mail ou senha incorretos');
    });

    it('traduz e-mail não confirmado', () => {
        expect(getAuthErrorMessage({ code: 'email_not_confirmed' })).toContain('Confirme seu e-mail');
    });

    it('traduz e-mail já cadastrado', () => {
        expect(getAuthErrorMessage({ code: 'user_already_exists' })).toContain('já está cadastrado');
        expect(getAuthErrorMessage({ code: 'email_exists' })).toContain('já está cadastrado');
    });

    it('detecta erro de rede pela mensagem', () => {
        expect(getAuthErrorMessage({ message: 'TypeError: Failed to fetch' })).toContain('Sem conexão');
    });

    it('retorna mensagem genérica para erro desconhecido', () => {
        expect(getAuthErrorMessage({ code: 'unknown_code' })).toContain('erro inesperado');
        expect(getAuthErrorMessage(null)).toContain('erro inesperado');
    });
});
