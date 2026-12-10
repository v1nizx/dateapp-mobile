import { supabase } from '../lib/supabase';
import { logger } from '../utils/logger';

interface GeoapifyProperties {
  place_id?: string;
  name?: string;
  address_line1?: string;
  address_line2?: string;
  formatted?: string;
  rank?: { popularity?: number; importance?: number };
  categories?: string[];
  opening_hours?: string;
  distance?: number;
}

interface GeoapifyFeature {
  properties?: GeoapifyProperties;
  geometry?: { coordinates?: [number, number] };
}

// ── Geoapify Places API v2 ────────────────────────────────────────────────────
// Docs: https://apidocs.geoapify.com/docs/places/
// Auth: apiKey query param — sem headers especiais
// Gratuito: 3.000 créditos/dia (cada 20 lugares = 1 crédito)

// ─── Mapeamento de categorias ─────────────────────────────────────────────────
// Geoapify usa hierarquia com pontos: catering.restaurant, entertainment.museum…
// Passamos múltiplas categorias separadas por vírgula em uma só requisição.
//
// Para cada tipo de experiência, definimos categorias distintas por faixa de preço
// garantindo que a busca traga lugares coerentes com o orçamento selecionado.

type BudgetTier = '$' | '$$' | '$$$';

const GEO_CATEGORIES_BY_BUDGET: Record<string, Record<BudgetTier, string>> = {
  gastronomia: {
    '$':   'catering.fast_food,catering.food_court,catering.cafe',
    '$$':  'catering.restaurant,catering.cafe,catering.bar,catering.pub',
    '$$$': 'catering.restaurant,catering.bar',
  },
  cultura: {
    '$':   'entertainment.museum,tourism.sights,tourism.attraction',
    '$$':  'entertainment.museum,entertainment.culture.gallery,entertainment.cinema,tourism.attraction',
    '$$$': 'entertainment.museum,entertainment.culture.gallery,entertainment.culture.theatre,tourism.attraction,tourism.sights',
  },
  'ao-ar-livre': {
    '$':   'leisure.park,beach,leisure.park.garden,leisure.playground',
    '$$':  'leisure.park,beach,leisure.park.garden,sport.pitch',
    '$$$': 'beach,leisure.park,maritime.marina,sport',
  },
  aventura: {
    '$':   'sport,leisure.playground,sport.pitch',
    '$$':  'sport,entertainment.theme_park,tourism.attraction',
    '$$$': 'sport,entertainment.theme_park,tourism.attraction,entertainment.water_park',
  },
  casual: {
    '$':   'catering.cafe,catering.ice_cream,catering.fast_food',
    '$$':  'catering.cafe,catering.bar,catering.ice_cream,catering.pub',
    '$$$': 'catering.cafe,catering.bar,catering.restaurant',
  },
};

const CUISINE_GEO_CATEGORIES: Record<string, string> = {
  churrasco:       'catering.restaurant.barbecue,catering.restaurant.steak_house',
  sushi:           'catering.restaurant.sushi,catering.restaurant.japanese',
  pizza:           'catering.restaurant.pizza,catering.fast_food.pizza',
  hamburguer:      'catering.restaurant.burger,catering.fast_food.burger',
  'frutos-do-mar': 'catering.restaurant.seafood',
  italiana:        'catering.restaurant.italian,catering.restaurant.pizza',
  nordestina:      'catering.restaurant.regional,catering.restaurant.brazilian',
  mexicana:        'catering.restaurant.mexican',
  vegetariana:     'catering.restaurant.vegetarian',
  doceria:         'catering.cafe.dessert,catering.cafe.cake,catering.ice_cream,catering.cafe',
};

const CUISINE_KEYWORDS: Record<string, string[]> = {
  churrasco:       ['churrasc', 'espet', 'brasa', 'picanha', 'grill', 'steak', 'parrilla', 'boi', 'carne', 'barbecue', 'bbq'],
  sushi:           ['sushi', 'japon', 'temak', 'yakisoba', 'oriental', 'ramen', 'izakaya', 'poke', 'sashimi', 'nori', 'sakura', 'yoshi'],
  pizza:           ['pizza', 'pizzaria', 'forno', 'napoli', 'calzone'],
  hamburguer:      ['burger', 'burguer', 'hamburg', 'smash', 'lanche', 'sandwich'],
  'frutos-do-mar': ['frutos do mar', 'seafood', 'peixe', 'peixaria', 'camarao', 'caranguejo', 'marisco', 'ostras', 'cabana', 'fish'],
  italiana:        ['italian', 'pasta', 'massa', 'trattoria', 'cantina', 'risoto', 'lasanha', 'osteria', 'pizza'],
  nordestina:      ['nordest', 'regional', 'sertao', 'tapioca', 'baiao', 'carne de sol', 'cuscuz', 'bode', 'maranhense', 'brazilian', 'brasileir'],
  mexicana:        ['mexic', 'taco', 'burrito', 'nacho', 'guacamole', 'tequila', 'tex-mex', 'chili', 'chilli'],
  vegetariana:     ['vegetar', 'vegan', 'salada', 'natural', 'organico', 'saudavel', 'fit', 'green', 'bowl'],
  doceria:         ['doce', 'doceria', 'bolo', 'torta', 'confeitaria', 'sorvete', 'gelato', 'acai', 'chocolat', 'brownie', 'brigadeiro', 'patisserie', 'dessert', 'ice_cream', 'padaria'],
};

function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function matchesCuisineSubtype(place: Pick<RealPlace, 'name' | 'categories'>, cuisineSubtype?: string): boolean {
  if (!cuisineSubtype) return false;
  const keywords = CUISINE_KEYWORDS[cuisineSubtype];
  if (!keywords?.length) return false;
  const haystack = normalizeText(`${place.name} ${place.categories.join(' ')}`);
  return keywords.some(kw => haystack.includes(kw));
}

function getBroadCategoriesForSubtype(cuisineSubtype?: string): string {
  if (cuisineSubtype === 'hamburguer' || cuisineSubtype === 'pizza') {
    return 'catering.restaurant,catering.fast_food';
  }
  if (cuisineSubtype === 'doceria') {
    return 'catering.cafe,catering.ice_cream,catering.restaurant';
  }
  return 'catering.restaurant,catering.cafe';
}

function getCategoriesByBudget(type: string, budget: BudgetTier, hasCuisineSubtype: boolean, cuisineSubtype?: string): string {
  if (hasCuisineSubtype && type === 'gastronomia') {
    return getBroadCategoriesForSubtype(cuisineSubtype);
  }
  const byType = GEO_CATEGORIES_BY_BUDGET[type];
  if (!byType) return 'catering.restaurant';
  return byType[budget] ?? byType['$$'];
}

// ─── Lista de redes de fast food a excluir quando há subcuisine ───────────────
// Nomes (lowercase) de cadeias genéricas que jamais correspondem a uma culinária
// específica (sushi, churrasco, italiana, etc.).
const GENERIC_FAST_FOOD_CHAINS = [
  "mcdonald", "mc donald", "mcdonalds",
  "bob's", "bobs",
  "subway",
  "burger king",
  "kfc",
  "pizza hut",  // exclui apenas se subcuisine !== pizza
  "domino's", "dominos",
  "giraffas",
  "habib's", "habibs",
  "popeyes",
  "five guys",
  "madero",
  "frango assado",
  "china in box",
  "spoleto",   // fast-casual, não é italiana autêntica
  "temakeria do gordo",
];

/** Remove redes de fast food genéricas quando o usuário escolheu uma culinária específica */
function filterBySubtype(places: RealPlace[], cuisineSubtype?: string): RealPlace[] {
  if (!cuisineSubtype) return places;

  return places.filter(p => {
    const nameLower = p.name.toLowerCase();

    // Redes que são aceitáveis dependendo da subcategoria
    if (cuisineSubtype === 'pizza') {
      // Pizza Hut é aceitável para pizza, mas não para outros
      const pizzaOk = ['pizza hut', 'domino', 'dominos'];
      if (pizzaOk.some(chain => nameLower.includes(chain))) return true;
    }
    if (cuisineSubtype === 'hamburguer') {
      // Redes de hamburguer são aceitáveis para subcuisine hamburguer
      const burgerOk = ["mcdonald", "mc donald", "burger king", "bob's", "bobs", "five guys"];
      if (burgerOk.some(chain => nameLower.includes(chain))) return true;
    }

    // Para qualquer outra subcategoria, exclui todas as redes genéricas
    const isGeneric = GENERIC_FAST_FOOD_CHAINS.some(chain => nameLower.includes(chain));
    return !isGeneric;
  });
}

// ─── Tipos exportados ─────────────────────────────────────────────────────────

export interface RealPlace {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  /** Score de relevância contextual calculado localmente (0–1) */
  rating: number;
  priceLevel: number | null;
  categories: string[];
  openNow: boolean | null;
  /** Distância em metros até o usuário (retornada pela API quando bias=proximity) */
  distance: number | null;
}

// ─── Função principal ─────────────────────────────────────────────────────────

/**
 * Busca lugares REAIS via Geoapify e os classifica por relevância contextual:
 *   40% — proximidade ao usuário (distância em metros)
 *   30% — aberto agora (parsing de opening_hours)
 *   20% — popularidade interna (campo rank.popularity da API)
 *   10% — completude do dado (tem nome + endereço)
 */
export async function fetchRealPlaces(filters: {
  type: string;
  budget: string;
  period: string;
  latitude: number;
  longitude: number;
  distancia?: string;
  cuisineSubtype?: string;
}): Promise<RealPlace[]> {
  const budget = (filters.budget as BudgetTier) ?? '$$';
  const hasCuisineSubtype = Boolean(filters.cuisineSubtype);
  const categories = getCategoriesByBudget(filters.type, budget, hasCuisineSubtype, filters.cuisineSubtype);

  const radiusMap: Record<string, number> = {
    perto:  3_000,
    medio: 10_000,
    longe: 25_000,
  };
  const radius = radiusMap[filters.distancia ?? 'medio'];

  // ── Busca específica por culinária no Geoapify + fallback amplo ───────────
  // Muitos locais no Brasil não têm a tag cuisine=* preenchida no OSM, então
  // combinamos resultados da categoria específica com a busca ampla priorizando
  // correspondências por categoria ou nome.
  const specificCategories =
    filters.type === 'gastronomia' && filters.cuisineSubtype
      ? CUISINE_GEO_CATEGORIES[filters.cuisineSubtype]
      : undefined;

  const specificPlaceIds = new Set<string>();
  let places: RealPlace[] = [];

  if (specificCategories) {
    const specificPlaces = await fetchByCategories(
      specificCategories,
      filters.latitude,
      filters.longitude,
      radius,
    );
    for (const p of specificPlaces) {
      specificPlaceIds.add(p.placeId);
      places.push(p);
    }
  }

  if (places.length < 5) {
    const broadPlaces = await fetchByCategories(
      categories,
      filters.latitude,
      filters.longitude,
      radius,
    );
    const seen = new Set(places.map(p => p.placeId));
    for (const p of broadPlaces) {
      if (!seen.has(p.placeId)) {
        seen.add(p.placeId);
        places.push(p);
      }
    }
  }

  // ── Filtra fast food irrelevante quando há subcategoria de culinária ─────
  places = filterBySubtype(places, filters.cuisineSubtype);

  if (places.length === 0) {
    const expandedRadius = Math.min(radius * 2, 40_000);
    logger.log(`⚠️ Sem resultados — expandindo raio para ${expandedRadius / 1000} km...`);
    const retryPlaces = await fetchByCategories(
      categories,
      filters.latitude,
      filters.longitude,
      expandedRadius,
    );
    places = filterBySubtype(retryPlaces, filters.cuisineSubtype);
  }

  if (places.length === 0) return [];

  // ── Score de relevância contextual ────────────────────────────────────────
  const scored = places.map(p => {
    // 1. Proximidade (0–1): quanto mais perto, maior
    const distScore = p.distance !== null
      ? Math.max(0, 1 - p.distance / radius)
      : 0.5;

    // 2. Aberto agora (0 | 0.5 | 1)
    const openScore = p.openNow === true ? 1 : p.openNow === false ? 0 : 0.5;

    // 3. Popularidade interna — já normalizada 0–1 pela API
    const popScore = p.rating; // valor original de rank.popularity

    // 4. Completude do dado
    const dataScore = (p.name && p.address) ? 1 : 0.5;

    const score = distScore * 0.4 + openScore * 0.3 + popScore * 0.2 + dataScore * 0.1;
    const isCuisineMatch =
      hasCuisineSubtype &&
      (specificPlaceIds.has(p.placeId) || matchesCuisineSubtype(p, filters.cuisineSubtype));

    return { place: p, score, rankScore: score + (isCuisineMatch ? 1 : 0) };
  });

  // Ordena priorizando correspondências da culinária e score contextual
  const top30 = scored
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 30);

  // Embaralha com peso mantendo matches de culinária no topo
  const poolSize = hasCuisineSubtype ? 12 : 8;
  const shuffled = top30
    .map(item => ({ item, rand: item.rankScore + Math.random() * 0.25 }))
    .sort((a, b) => b.rand - a.rand)
    .slice(0, poolSize)
    .map(({ item }) => item);

  return shuffled.map(s => {
    // Converte score interno (0–1) para escala de estrelas (1–5),
    // arredondado para o 0.5 mais próximo. Score < 0.6 → sem exibição (0).
    const stars = s.score >= 0.6
      ? Math.round(s.score * 5 * 2) / 2   // ex: 0.7 → 3.5 | 0.9 → 4.5
      : 0;
    return { ...s.place, rating: Math.min(5, stars) };
  });
}

// ─── Requisição à API ─────────────────────────────────────────────────────────

async function fetchByCategories(
  categories: string,
  lat: number,
  lng: number,
  radius: number,
): Promise<RealPlace[]> {
  logger.log(`🌍 Geoapify: [${categories}] raio=${radius}m`);

  try {
    // Chave do Geoapify fica no servidor (Edge Function places-proxy)
    const { data, error } = await supabase.functions.invoke('places-proxy', {
      body: { categories, lat, lng, radius },
    });

    if (error) {
      logger.error('Erro no proxy de lugares:', error.message);
      return [];
    }

    const features: GeoapifyFeature[] = (data as { features?: GeoapifyFeature[] })?.features ?? [];

    logger.log(`✅ Geoapify: ${features.length} lugares encontrados`);

    return features
      .filter((f): f is GeoapifyFeature & { properties: GeoapifyProperties & { name: string } } =>
        Boolean(f.properties?.name)
      )
      .map((f) => {
        const p = f.properties;
        // GeoJSON: coordinates é [longitude, latitude]
        const [fLng, fLat] = f.geometry?.coordinates ?? [lng, lat];

        return {
          placeId:    p.place_id ?? `geo-${fLat}-${fLng}`,
          name:       p.name,
          address:    buildAddress(p),
          lat:        fLat,
          lng:        fLng,
          // rank.popularity é 0–1; rank.importance é outro score de relevância OSM
          rating:     p.rank?.popularity ?? p.rank?.importance ?? 0,
          priceLevel: null, // Geoapify não retorna faixa de preço
          categories: p.categories ?? [],
          openNow:    parseOpenNow(p.opening_hours),
          distance:   p.distance ?? null,
        } as RealPlace;
      });

  } catch (err) {
    logger.error('Erro ao buscar lugares no Geoapify:', err);
    return [];
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Monta endereço legível a partir das propriedades do Geoapify */
export function buildAddress(p: GeoapifyProperties): string {
  const parts = [
    p.address_line1,
    p.address_line2,
  ].filter(Boolean);

  if (parts.length) return parts.join(', ');

  // Fallback para o endereço formatado completo
  return p.formatted ?? '';
}

/**
 * Interpreta a string OSM de horário de funcionamento e retorna
 * se o lugar está aberto agora.
 * Formato OSM simplificado: "Mo-Fr 09:00-17:00; Sa 10:00-15:00" | "24/7"
 * Retorna null quando não há informação de horário.
 */
function parseOpenNow(openingHours: string | null | undefined): boolean | null {
  if (!openingHours) return null;
  if (openingHours === '24/7') return true;

  try {
    const now        = new Date();
    const dayIdx     = now.getDay();                         // 0=Dom … 6=Sáb
    const OSM_DAYS   = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    const todayCode  = OSM_DAYS[dayIdx];
    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    const rules = openingHours.split(';').map(r => r.trim());

    for (const rule of rules) {
      // Suporta: "Mo-Fr 09:00-22:00" e "Mo,We,Fr 10:00-18:00"
      const match = rule.match(/^([\w,\-]+)\s+(\d{2}:\d{2})-(\d{2}:\d{2})$/);
      if (!match) continue;

      const [, daysStr, startStr, endStr] = match;
      if (!isDayIncluded(daysStr, todayCode, OSM_DAYS)) continue;

      const [sh, sm] = startStr.split(':').map(Number);
      const [eh, em] = endStr.split(':').map(Number);
      const start = sh * 60 + sm;
      const end   = eh * 60 + em;

      if (nowMinutes >= start && nowMinutes <= end) return true;
    }

    return false;
  } catch {
    return null;
  }
}

/** Verifica se o código de dia (ex: "Mo") está incluso na expressão OSM */
function isDayIncluded(daysStr: string, todayCode: string, osmDays: string[]): boolean {
  for (const part of daysStr.split(',')) {
    const trimmed = part.trim();
    if (trimmed.includes('-')) {
      const [from, to] = trimmed.split('-');
      const fromIdx = osmDays.indexOf(from);
      const toIdx   = osmDays.indexOf(to);
      const todayIdx = osmDays.indexOf(todayCode);
      if (fromIdx !== -1 && toIdx !== -1 && todayIdx >= fromIdx && todayIdx <= toIdx) {
        return true;
      }
    } else if (trimmed === todayCode) {
      return true;
    }
  }
  return false;
}