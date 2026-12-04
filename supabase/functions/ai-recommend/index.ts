// Proxy de IA: mantém as chaves (Groq/OpenRouter) no servidor e aplica o limite diário.
import { adminClient, corsHeaders, json, requireUser } from '../_shared/utils.ts';

const GROQ_MODEL = 'openai/gpt-oss-20b';
// Modelo gratuito (sufixo :free). Pode ser trocado sem novo deploy via secret OPENROUTER_MODEL.
const OPENROUTER_MODEL = Deno.env.get('OPENROUTER_MODEL') ?? 'meta-llama/llama-3.3-70b-instruct:free';
const DAILY_LIMIT = Number(Deno.env.get('DAILY_SEARCH_LIMIT') ?? '5');
const MAX_PROMPT_CHARS = 20_000;

async function callProvider(
    url: string,
    key: string,
    model: string,
    system: string,
    prompt: string,
    extraHeaders: Record<string, string> = {},
): Promise<string> {
    const res = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${key}`,
            ...extraHeaders,
        },
        body: JSON.stringify({
            model,
            messages: [
                { role: 'system', content: system },
                { role: 'user', content: prompt },
            ],
            temperature: 0.7,
            max_tokens: 2500,
            response_format: { type: 'json_object' },
        }),
    });
    if (!res.ok) {
        const err = new Error(`provider ${res.status}`) as Error & { status: number };
        err.status = res.status;
        throw err;
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error('resposta vazia');
    return content;
}

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

    const admin = adminClient();
    const user = await requireUser(req, admin);
    if (!user) return json({ error: 'unauthorized' }, 401);

    let body: { system?: unknown; prompt?: unknown };
    try {
        body = await req.json();
    } catch {
        return json({ error: 'invalid_json' }, 400);
    }
    const system = typeof body.system === 'string' ? body.system : '';
    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    if (!system || !prompt || system.length + prompt.length > MAX_PROMPT_CHARS) {
        return json({ error: 'invalid_input' }, 400);
    }

    // Limite diário (fuso de Brasília), consumido de forma atômica no banco.
    const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const { data: usage, error: usageErr } = await admin.rpc('consume_search', {
        p_user: user.id,
        p_day: day,
        p_limit: DAILY_LIMIT,
    });
    if (usageErr) return json({ error: 'usage_error' }, 500);
    const row = Array.isArray(usage) ? usage[0] : usage;
    if (!row?.allowed) {
        return json({ error: 'daily_limit_reached', limit: DAILY_LIMIT, used: row?.used ?? DAILY_LIMIT }, 429);
    }

    const groqKey = Deno.env.get('GROQ_API_KEY');
    const orKey = Deno.env.get('OPENROUTER_API_KEY');

    let content: string | null = null;
    let lastStatus = 0;

    if (groqKey) {
        try {
            content = await callProvider('https://api.groq.com/openai/v1/chat/completions', groqKey, GROQ_MODEL, system, prompt);
        } catch (e) {
            lastStatus = (e as { status?: number }).status ?? 0;
        }
    }
    if (content === null && orKey) {
        try {
            content = await callProvider(
                'https://openrouter.ai/api/v1/chat/completions',
                orKey,
                OPENROUTER_MODEL,
                system,
                prompt,
                { 'HTTP-Referer': 'https://github.com/v1nizx/dateapp-mobile', 'X-Title': 'Date App Mobile' },
            );
        } catch (e) {
            lastStatus = (e as { status?: number }).status ?? 0;
        }
    }

    if (content === null) {
        // Falha dos provedores não deve gastar a busca do usuário.
        await admin.rpc('refund_search', { p_user: user.id, p_day: day });
        return json({ error: 'ai_unavailable', status: lastStatus }, lastStatus === 429 ? 429 : 502);
    }

    return json({ content, used: row.used, limit: DAILY_LIMIT });
});
