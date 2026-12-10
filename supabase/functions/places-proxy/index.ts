// Proxy do Geoapify Places: mantém a chave no servidor e exige usuário autenticado.
import { adminClient, cleanSecret, corsHeaders, json, requireUser } from '../_shared/utils.ts';

const BASE = 'https://api.geoapify.com/v2/places';
const CATEGORY_RE = /^[a-z0-9_.,]+$/i;

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

    const user = await requireUser(req, adminClient());
    if (!user) return json({ error: 'unauthorized' }, 401);

    const key = cleanSecret(
        'GEOAPIFY_API_KEY',
        'GEOAPIFY_KEY',
        'GEOAPFY_API_KEY',
        'GEOAPFY_KEY',
        'EXPO_PUBLIC_GEOAPIFY_KEY',
    );
    if (!key) {
        const envNames = Object.keys(Deno.env.toObject()).filter((k) => !k.startsWith('SUPABASE_'));
        console.error('[places-proxy] GEOAPIFY_API_KEY ausente. Env vars visíveis:', envNames.join(','));
        return json({ error: 'server_misconfigured' }, 500);
    }

    let body: { categories?: unknown; lat?: unknown; lng?: unknown; radius?: unknown };
    try {
        body = await req.json();
    } catch {
        return json({ error: 'invalid_json' }, 400);
    }

    const { categories, lat, lng, radius } = body;
    if (
        typeof categories !== 'string' || !CATEGORY_RE.test(categories) || categories.length > 300 ||
        typeof lat !== 'number' || typeof lng !== 'number' || typeof radius !== 'number' ||
        !Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(radius) ||
        Math.abs(lat) > 90 || Math.abs(lng) > 180 || radius <= 0 || radius > 50_000
    ) {
        return json({ error: 'invalid_input' }, 400);
    }

    // Geoapify usa a ordem lon,lat em filter e bias.
    const params = new URLSearchParams({
        categories,
        filter: `circle:${lng},${lat},${Math.round(radius)}`,
        bias: `proximity:${lng},${lat}`,
        limit: '30',
        lang: 'pt',
        apiKey: key,
    });

    try {
        const res = await fetch(`${BASE}?${params.toString()}`, { headers: { Accept: 'application/json' } });
        if (!res.ok) {
            console.error('[places-proxy] Geoapify HTTP error:', res.status, 'categories:', categories);
            return json({ error: 'upstream_error', status: res.status }, 502);
        }
        return json(await res.json());
    } catch (err) {
        console.error('[places-proxy] Geoapify fetch exception:', (err as Error)?.message ?? err);
        return json({ error: 'upstream_unreachable' }, 502);
    }
});
