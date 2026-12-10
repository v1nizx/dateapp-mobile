/** Remove espaços/\r e sufixos acidentais de sub-rotas (ex.: /rest/v1/) da URL do Supabase. */
export function normalizeSupabaseUrl(raw: string | undefined): string | undefined {
    const cleaned = raw
        ?.trim()
        .replace(/\/(rest|auth|functions|storage|realtime)\/v1\/?$/i, '')
        .replace(/\/+$/, '');
    return cleaned || undefined;
}

/** Traduz erros do Supabase Auth para mensagens amigáveis em português. */
export function getAuthErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined): string {
    const code = error?.code ?? '';
    const msg = (error?.message ?? '').toLowerCase();

    if (msg.includes('nonce') || msg.includes('audience') || msg.includes('id_token')) {
        return 'Falha na validação do login Google no servidor. Verifique a configuração do provedor Google.';
    }

    switch (code) {
        case 'invalid_credentials':
            return 'E-mail ou senha incorretos. Verifique e tente novamente. 🔒';
        case 'email_not_confirmed':
            return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada. 📧';
        case 'user_already_exists':
        case 'email_exists':
            return 'Este e-mail já está cadastrado. Faça login ou use outro e-mail.';
        case 'weak_password':
            return 'Senha muito fraca. Use pelo menos 6 caracteres.';
        case 'email_address_invalid':
            return 'E-mail inválido. Verifique o formato.';
        case 'validation_failed':
            return msg.includes('email')
                ? 'E-mail inválido. Verifique o formato.'
                : 'Dados inválidos. Verifique as informações e tente novamente.';
        case 'over_request_rate_limit':
        case 'over_email_send_rate_limit':
            return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente. ⏳';
        case 'user_banned':
            return 'Esta conta foi desativada. Entre em contato com o suporte.';
        case 'provider_disabled':
        case 'signup_disabled':
            return 'Método de login não permitido. Contate o suporte.';
    }

    if (msg.includes('network') || msg.includes('failed to fetch')) {
        return 'Sem conexão com a internet. Verifique sua rede. 🌐';
    }
    return 'Ocorreu um erro inesperado. Tente novamente.';
}
