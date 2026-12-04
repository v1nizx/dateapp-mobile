import { getAuthErrorMessage } from '../authErrors';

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
