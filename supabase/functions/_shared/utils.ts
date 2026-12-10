// Utilitários compartilhados pelas Edge Functions.
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

export const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function json(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
}

/** Remove espaços, quebras de linha e aspas acidentais de secrets do painel. */
export function cleanSecret(...names: string[]): string | undefined {
    for (const name of names) {
        const val = Deno.env.get(name)?.trim().replace(/^["']|["']$/g, '');
        if (val) return val;
    }
    return undefined;
}

/** Cliente com service_role (somente servidor — nunca exposto ao app). */
export function adminClient(): SupabaseClient {
    return createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
        { auth: { persistSession: false } },
    );
}

/**
 * Valida o JWT do usuário. A anon key também é um JWT válido para o gateway,
 * por isso é preciso confirmar que existe um usuário real por trás do token.
 */
export async function requireUser(req: Request, admin: SupabaseClient): Promise<User | null> {
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return null;
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return null;
    return data.user;
}
