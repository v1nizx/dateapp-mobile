/**
 * Logger simples que só emite saída em ambiente de desenvolvimento (__DEV__).
 * Evita vazamento de dados de usuários ou detalhes internos em builds de produção.
 */
export const logger = {
    log: (...args: unknown[]): void => {
        if (__DEV__) console.log(...args);
    },
    warn: (...args: unknown[]): void => {
        if (__DEV__) console.warn(...args);
    },
    error: (...args: unknown[]): void => {
        if (__DEV__) console.error(...args);
    },
};
