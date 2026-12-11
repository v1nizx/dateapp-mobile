import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';
import { Place, PlaceFilters } from '../types/place';
import { fetchRealPlaces, RealPlace } from './placesValidationService';
import { logger } from '../utils/logger';

interface AIPlaceResponse {
  name?: string;
  neighborhood?: string;
  cuisineType?: string | null;
  openingHours?: string;
  description?: string;
  romanticActivity?: string;
  specialTip?: string;
  temEstacionamento?: boolean;
  acessivel?: boolean;
}

// ─── Helpers de descrição ─────────────────────────────────────────────────────

const BUDGET_LABELS: Record<string, string> = {
  '$':   'Econômico — até R$50/pessoa (churrasquinhos, tapiocarias, lanchonetes, food trucks, espetinhos)',
  '$$':  'Moderado — R$50 a R$150/pessoa (restaurantes casuais, pizzarias, hamburguerias gourmet, bistrôs)',
  '$$$': 'Premium — acima de R$150/pessoa (fine dining, alta gastronomia, experiências exclusivas)',
};

const TYPE_LABELS: Record<string, string> = {
  gastronomia:   'Gastronomia (varie os tipos: japonesa, italiana, regional, frutos do mar, hamburguerias, etc.)',
  cultura:       'Cultura e entretenimento (museus, teatros, cinemas, galerias, centros culturais)',
  'ao-ar-livre': 'Ao ar livre (parques, praias, orla, trilhas, praças, mirantes)',
  aventura:      'Aventura e atividades (kart, paintball, tirolesa, passeios de barco, parques)',
  casual:        'Casual e relaxado (cafeterias, sorveterias, docerias, bares tranquilos)',
};

// ─── Subcategorias de gastronomia ────────────────────────────────────────────
// Mapeamento de subcategorias para keywords usadas no prompt da IA.
export const GASTRONOMY_SUBTYPES: { key: string; label: string; emoji: string }[] = [
  { key: 'churrasco',    label: 'Churrasco',    emoji: '🥩' },
  { key: 'sushi',        label: 'Sushi / Japonês',  emoji: '🍣' },
  { key: 'pizza',        label: 'Pizza',         emoji: '🍕' },
  { key: 'hamburguer',   label: 'Hamburguer',    emoji: '🍔' },
  { key: 'frutos-do-mar',label: 'Frutos do Mar', emoji: '🦐' },
  { key: 'italiana',     label: 'Italiana',      emoji: '🍝' },
  { key: 'nordestina',   label: 'Nordestina',    emoji: '🍲' },
  { key: 'mexicana',     label: 'Mexicana',      emoji: '🌮' },
  { key: 'vegetariana',  label: 'Vegetariana',   emoji: '🥗' },
  { key: 'doceria',      label: 'Doceria / Sobremesas', emoji: '🍰' },
];

const VIBE_LABELS: Record<string, string> = {
  intimo:    'Íntimo e romântico — mesas afastadas, iluminação baixa, ambiente privativo',
  animado:   'Animado e festivo — música, movimento, ambiente descontraído',
  tranquilo: 'Tranquilo — sem barulho excessivo, ideal para conversar',
};

const DISTANCE_LABELS: Record<string, string> = {
  perto: 'MÁXIMO 3 km — rejeite qualquer lugar acima disso',
  medio: 'Entre 3 km e 10 km — não inclua nem mais perto nem mais longe',
  longe: 'Acima de 10 km — bairros novos para explorar',
};

// ─── Âncoras geográficas de São Luís ─────────────────────────────────────────
// Coordenadas reais dos principais bairros, usadas como referência no prompt
// para reduzir alucinações geográficas do modelo.

const SAO_LUIS_GEO_ANCHORS = `
## Referência geográfica — bairros e coordenadas reais de São Luís/MA

Use esta tabela para calibrar as coordenadas de cada lugar recomendado.
As coordenadas do estabelecimento DEVEM ser coerentes com o bairro listado.

| Bairro                  | Lat (aprox.) | Lon (aprox.) | Referência visual                        |
|-------------------------|--------------|--------------|------------------------------------------|
| Centro Histórico        | -2.5307      | -44.3068     | Praia Grande, Rua Portugal, Rua do Sol   |
| São Francisco           | -2.5200      | -44.2900     | Próximo ao Terminal da Praia Grande      |
| Ponta d'Areia           | -2.4950      | -44.2700     | Orla da Ponta d'Areia, Praia             |
| Ponta do Farol          | -2.4978      | -44.2190     | Av. dos Holandeses, shoppings, restaurantes|
| Calhau                  | -2.4830      | -44.2450     | Praia do Calhau, quiosques               |
| Renascença II           | -2.5050      | -44.2350     | Av. dos Holandeses (trecho sul)          |
| Jardim Renascença       | -2.5150      | -44.2500     | Av. Jerônimo de Albuquerque              |
| Cohama                  | -2.5300      | -44.2600     | Av. dos Holandeses (trecho residencial)  |
| Turu                    | -2.5400      | -44.2800     | Av. dos Sarney, bairro residencial       |
| Olho d'Água             | -2.5500      | -44.2900     | Bairro residencial, interior             |
| Bequimão                | -2.5600      | -44.3100     | Bairro sul, mais afastado                |
| Vinhais                 | -2.5700      | -44.2400     | Grande Vinhais, interior                 |
| Anil                    | -2.5650      | -44.2900     | Av. Colares Moreira, comércio            |
| Lagoa da Jansen         | -2.5180      | -44.2730     | Parque da Lagoa, orla da lagoa           |
| Araçagy / Paço do Lumiar| -2.5650      | -44.1800     | Próximo ao aeroporto                     |

Vias principais conhecidas (use como referência de endereço):
- Av. dos Holandeses (Ponta do Farol / Renascença / Cohama)
- Av. Litorânea (Calhau / Ponta d'Areia)
- Av. Jerônimo de Albuquerque (Jardim Renascença)
- Av. Colares Moreira (Anil / centro expandido)
- Rua do Sol / Rua Portugal / Rua da Palma (Centro Histórico)
- Rua Grande (Centro)
- Av. dos Sarney (Turu)
- Av. São Luís Rei de França (Cohama)
`.trim();

// Novo prompt — IA recebe lista real e só escreve o conteúdo criativo
function buildPromptWithRealPlaces(
  realPlaces: RealPlace[],
  filters: PlaceFilters
): string {
  const period = filters.period === 'dia' ? 'durante o dia' : 'à noite';

  const budgetLabel: Record<string, string> = {
    '$':   'Econômico — até R$50/pessoa',
    '$$':  'Moderado — R$50 a R$150/pessoa',
    '$$$': 'Premium — acima de R$150/pessoa',
  };

  const placesList = realPlaces
    .map((p, i) => {
      const tags = p.categories
        .filter(c => c.startsWith('catering.'))
        .map(c => c.replace(/^catering\./, ''))
        .slice(0, 4)
        .join(', ');
      const tagSuffix = tags ? ` | tags: ${tags}` : '';
      return `${i + 1}. ${p.name} | ${p.address} | lat: ${p.lat}, lng: ${p.lng} | rating: ${p.rating}${tagSuffix}`;
    })
    .join('\n');

  const subtypeLabel = filters.cuisineSubtype
    ? GASTRONOMY_SUBTYPES.find(s => s.key === filters.cuisineSubtype)?.label ?? filters.cuisineSubtype
    : null;

  // Bloco de prioridade de subcategoria — inserido ANTES das regras críticas
  const subtypeBlock = subtypeLabel
    ? `
## 🍴 PREFERÊNCIA DE CULINÁRIA:
O usuário escolheu especificamente: **${subtypeLabel.toUpperCase()}**

REGRAS DE SELEÇÃO:
- ✅ PRIORIDADE MÁXIMA: estabelecimentos que sirvam ${subtypeLabel} (pelo nome, pelas tags ou por conhecimento do local).
- ❌ EVITE redes de fast food claramente incompatíveis com ${subtypeLabel} (ex: se quer sushi, rejeite hamburguerias/pizzarias/fast food).
- Se houver poucos lugares explicitamente de ${subtypeLabel} na lista, selecione os que melhor se encaixam ou costumam oferecer opções compatíveis no cardápio (pode retornar entre 2 e 6 lugares).
- Só retorne "places": [] se realmente NENHUM lugar da lista for minimamente compatível com ${subtypeLabel}.
`
    : '';

  return `Você é um especialista em experiências românticas em São Luís, MA.

Abaixo está uma lista de lugares REAIS.
Selecione os melhores para um casal com base nos critérios abaixo e escreva o conteúdo criativo.
${subtypeBlock}
## Lugares disponíveis:
${placesList}

## Critérios de seleção:
- Período: ${period}
- Orçamento: ${filters.budget} — ${budgetLabel[filters.budget] ?? ''}
- Tipo de experiência: ${filters.type}
${filters.cuisineSubtype ? `- Culinária: ${filters.cuisineSubtype} (OBRIGATÓRIO — veja restrição acima)` : ''}
${filters.ambiente ? `- Clima desejado: ${filters.ambiente}` : ''}
${filters.temEstacionamento ? '- Facilidade obrigatória: priorize locais com estacionamento próprio ou fácil acesso para estacionar' : ''}
${filters.acessivel ? '- Acessibilidade obrigatória: priorize locais acessíveis para pessoas com mobilidade reduzida (rampa, banheiro adaptado, acesso facilitado)' : ''}

## Para cada lugar escolhido, escreva:
- description: por que é perfeito para um casal (2-3 frases envolventes)
- romanticActivity: sugestão de atividade especial para o casal
- specialTip: dica exclusiva sobre o lugar
- openingHours: horário de funcionamento se souber, ou "Consultar horários"
- temEstacionamento: true se o local costuma oferecer estacionamento ou fácil acesso para carros, senão false
- acessivel: true se o local costuma oferecer boa acessibilidade física, senão false

## REGRAS CRÍTICAS:
1. NÃO altere name, address, latitude nem longitude — use EXATAMENTE os valores da lista.
2. Retorne entre 3 e 8 lugares — priorizando qualidade e aderência aos critérios.
3. ${subtypeLabel ? `Priorize lugares compatíveis com ${subtypeLabel} e descarte opções claramente incompatíveis.` : `Os lugares DEVEM refletir o perfil de orçamento "${filters.budget}".`}

Retorne APENAS JSON válido:
{
  "places": [
    {
      "name": "exatamente como na lista",
      "address": "exatamente como na lista",
      "latitude": 0.0000,
      "longitude": 0.0000,
      "description": "...",
      "romanticActivity": "...",
      "specialTip": "...",
      "openingHours": "...",
      "temEstacionamento": false,
      "acessivel": false
    }
  ]
}`;
}

const GENERIC_SEARCH_ERROR =
  'Não foi possível buscar recomendações no momento. Tente novamente.';

class UserFacingError extends Error {
  readonly isUserFacing = true;
  constructor(message: string) {
    super(message);
    this.name = 'UserFacingError';
  }
}

function isUserFacingError(err: unknown): err is UserFacingError {
  return err instanceof UserFacingError || Boolean((err as { isUserFacing?: boolean })?.isUserFacing);
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function invokeAIRecommend(
  systemMessage: string,
  prompt: string,
  maxAttempts = 2
): Promise<AIPlaceResponse[]> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { data: aiData, error: aiError } = await supabase.functions.invoke('ai-recommend', {
      body: { system: systemMessage, prompt },
    });

    if (aiError) {
      const status = (aiError as { context?: Response }).context?.status;
      if (status === 429) {
        let code: string | undefined;
        try { code = (await (aiError as { context: Response }).context.json())?.error; } catch { /* ignore */ }
        throw new UserFacingError(
          code === 'daily_limit_reached'
            ? 'Você atingiu o limite de buscas de hoje. Volte amanhã! 💕'
            : 'Muitas buscas em pouco tempo! ⏳\n\nAguarde alguns segundos e tente novamente.'
        );
      }
      if (status === 401) {
        throw new UserFacingError('Sessão expirada. Faça login novamente.');
      }

      logger.error(`[PlacesService] ai-recommend falhou (tentativa ${attempt}/${maxAttempts}, status=${status ?? 'desconhecido'}):`, aiError);
      lastError = aiError;

      // Retenta 1 vez em erros transitórios (ex: 502/503/504 ou falha momentânea)
      if (attempt < maxAttempts && (!status || status >= 500)) {
        await delay(800);
        continue;
      }
      throw new UserFacingError(GENERIC_SEARCH_ERROR);
    }

    const rawContent = (aiData as { content?: string })?.content ?? '';
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    if (!rawContent || !jsonMatch) {
      logger.error(`[PlacesService] Resposta inválida da IA (tentativa ${attempt}/${maxAttempts})`);
      lastError = new Error('Resposta inválida da IA');
      if (attempt < maxAttempts) {
        await delay(800);
        continue;
      }
      throw new UserFacingError(GENERIC_SEARCH_ERROR);
    }

    try {
      const parsed = JSON.parse(jsonMatch[0]) as { places?: AIPlaceResponse[] };
      return Array.isArray(parsed.places) ? parsed.places : [];
    } catch (parseErr) {
      logger.error(`[PlacesService] Falha ao parsear JSON da IA (tentativa ${attempt}/${maxAttempts}):`, parseErr);
      lastError = parseErr;
      if (attempt < maxAttempts) {
        await delay(800);
        continue;
      }
      throw new UserFacingError(GENERIC_SEARCH_ERROR);
    }
  }

  logger.error('[PlacesService] Todas as tentativas falharam:', lastError);
  throw new UserFacingError(GENERIC_SEARCH_ERROR);
}

// ─── Chamada à API de IA (via Supabase Edge Function) ────────────────────────

async function getAIRecommendations(filters: PlaceFilters): Promise<Place[]> {
  // 1. Busca lugares reais primeiro
  const budgetLabel = { '$': 'Econômico', '$$': 'Moderado', '$$$': 'Premium' }[filters.budget] ?? filters.budget;
  const subtypeLog = filters.cuisineSubtype ? ` | culinária: ${filters.cuisineSubtype}` : '';
  logger.log(`📍 [Geoapify] Buscando lugares — tipo: ${filters.type}${subtypeLog} | budget: ${budgetLabel} | distância: ${filters.distancia ?? 'medio'}...`);
  const realPlaces = await fetchRealPlaces(filters);

  if (realPlaces.length === 0) {
    throw new UserFacingError(
      'Não encontramos lugares para esses filtros.\n\n' +
      'Tente:\n• Ampliar a distância (Médio ou Explorar)\n• Mudar o tipo de experiência\n• Remover filtros avançados'
    );
  }
  logger.log(`✅ [Geoapify] ${realPlaces.length} lugares encontrados e ranqueados`);

  // 2. IA só escreve o conteúdo criativo com base nos lugares reais
  const prompt = buildPromptWithRealPlaces(realPlaces, filters);
  const systemMessage =
    'Você é um assistente do Date App especialista em experiências românticas. ' +
    'Responda APENAS em JSON no formato: {"places": [{"name": "...", "address": "...", "latitude": 0, "longitude": 0, "description": "...", "romanticActivity": "...", "specialTip": "...", "openingHours": "..."}]}.\n\n' +
    'Exemplo de entrada: Lista de lugares com critérios de busca (ex: jantar romântico econômico)\n' +
    'Exemplo de saída: {"places": [{"name": "Pizzaria Bela Napoli", "address": "Rua das Flores, 123", "latitude": -2.53, "longitude": -44.30, "description": "Lugar charmoso e intimista, perfeito para conversar.", "romanticActivity": "Dividir uma pizza à luz de velas.", "specialTip": "A pizzaria costuma encher aos finais de semana, chegue cedo.", "openingHours": "18h às 23h"}]}';

  // Chamada via Edge Function (chaves de IA ficam no servidor; limite diário é aplicado lá)
  const aiPlaces = await invokeAIRecommend(systemMessage, prompt);

  if (aiPlaces.length === 0) {
    const subtypeName = filters.cuisineSubtype
      ? GASTRONOMY_SUBTYPES.find(s => s.key === filters.cuisineSubtype)?.label ?? filters.cuisineSubtype
      : null;
    throw new UserFacingError(
      subtypeName
        ? `Não encontramos opções de ${subtypeName} com esses filtros nesta região.\n\nTente ampliar a distância ou escolher outro tipo de comida.`
        : 'Não encontramos lugares para esses filtros.\n\nTente ampliar a distância ou ajustar suas preferências.'
    );
  }

  // 3. Mescla: dados reais (Geoapify) + conteúdo criativo (IA)
  //    Geoapify sempre tem prioridade sobre o que a IA retornou
  return aiPlaces
    .map((aiPlace, idx) => {
      // Tenta casar pelo nome; fallback para o índice correspondente
      const real = realPlaces.find(
        r => r.name.toLowerCase() === aiPlace.name?.toLowerCase()
      ) ?? realPlaces[idx];
      if (!real) return null;

      return {
        id: `place-${Date.now()}-${idx}`,
        name:              real.name,
        address:           real.address,
        neighborhood:      aiPlace.neighborhood ?? '',
        latitude:          real.lat,
        longitude:         real.lng,
        budget:            filters.budget,
        type:              filters.type,
        cuisineSubtype:    filters.cuisineSubtype ?? null,
        period:            filters.period,
        priceRange:        filters.budget,
        distanceKm:        real.distance ? real.distance / 1000 : null,
        cuisineType:       aiPlace.cuisineType ?? null,
        rating:            real.rating,
        openingHours:      aiPlace.openingHours ?? 'Consultar horários',
        description:       aiPlace.description ?? '',
        suggestedActivity: aiPlace.romanticActivity ?? '',
        specialTip:        aiPlace.specialTip ?? '',
        aiRecommended:     true,
        temEstacionamento: aiPlace.temEstacionamento ?? false,
        acessivel:         aiPlace.acessivel ?? false,
        tags:              ['romântico'],
        imageUrl:          '',
      } as Place;
    })
    .filter((p): p is Place => p !== null);
}

// ─── PlacesService ────────────────────────────────────────────────────────────

/** Remove duplicatas de uma lista de lugares com base em coordenadas ou nome.
 *  - Coordenadas: arredondadas a 4 casas decimais (~11 m de precisão)
 *  - Nome: normalizado (lowercase, sem acentos, sem espaços extras)
 *  O primeiro item encontrado sempre é mantido; duplicatas posteriores são descartadas.
 */
function deduplicatePlaces(places: Place[]): Place[] {
  const seenCoords = new Set<string>();
  const seenNames  = new Set<string>();

  return places.filter(p => {
    // Chave de localização: lat e lng arredondados a 4 dígitos
    const lat = p.latitude  != null ? p.latitude.toFixed(4)  : 'null';
    const lng = p.longitude != null ? p.longitude.toFixed(4) : 'null';
    const coordKey = `${lat},${lng}`;

    // Chave de nome: lowercase sem espaços múltiplos
    const nameKey = p.name.toLowerCase().replace(/\s+/g, ' ').trim();

    if (seenCoords.has(coordKey) || seenNames.has(nameKey)) {
      logger.warn(`🔁 [Dedup] Removido duplicata: "${p.name}" (${coordKey})`);
      return false;
    }

    seenCoords.add(coordKey);
    seenNames.add(nameKey);
    return true;
  });
}

export class PlacesService {
  /** Busca recomendações via OpenRouter (meta-llama/llama-3.3-70b-instruct:free) */
  static async searchPlaces(filters: PlaceFilters): Promise<Place[]> {
    try {
      logger.log('🔍 [PlacesService] Iniciando busca...');
      const results = await getAIRecommendations(filters);
      const unique   = deduplicatePlaces(results);
      if (unique.length < results.length) {
        logger.log(`🧹 [Dedup] ${results.length - unique.length} duplicata(s) removida(s)`);
      }
      logger.log(`✅ [PlacesService] ${unique.length} recomendações únicas prontas`);
      return unique;
    } catch (error) {
      logger.error('❌ Erro ao buscar recomendações:', error);
      if (isUserFacingError(error)) {
        throw error;
      }
      throw new UserFacingError(GENERIC_SEARCH_ERROR);
    }
  }

  /** Verifica se a permissão já foi concedida (sem abrir diálogo) e retorna a posição atual */
  static async getExistingLocation(): Promise<{ latitude: number; longitude: number } | null> {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') return null;
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        return { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      } catch {
        const lastKnown = await Location.getLastKnownPositionAsync();
        if (lastKnown) {
          return { latitude: lastKnown.coords.latitude, longitude: lastKnown.coords.longitude };
        }
        return null;
      }
    } catch {
      return null;
    }
  }

  /** Obtém localização atual via expo-location */
  static async getCurrentLocation(): Promise<{ latitude: number; longitude: number }> {
    try {
      const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        const err = Object.assign(new Error('Permissão de localização negada'), {
          type: 'PERMISSION_DENIED' as const,
          canAskAgain,
        });
        throw err;
      }
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        return { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      } catch {
        const lastKnown = await Location.getLastKnownPositionAsync();
        if (lastKnown) {
          return { latitude: lastKnown.coords.latitude, longitude: lastKnown.coords.longitude };
        }
        throw Object.assign(new Error('Não foi possível obter sua localização atual.'), {
          type: 'LOCATION_UNAVAILABLE' as const,
        });
      }
    } catch (error) {
      if (error instanceof Error && 'type' in error) throw error;
      throw Object.assign(new Error('Não foi possível obter sua localização.'), { type: 'UNKNOWN' as const });
    }
  }

  /** Localização padrão — São Luís, MA */
  static getDefaultLocation(): { latitude: number; longitude: number } {
    return { latitude: -2.5307, longitude: -44.3068 };
  }

  static getRandomPlace(places: Place[]): Place | null {
    if (places.length === 0) return null;
    return places[Math.floor(Math.random() * places.length)];
  }
}

export { PlaceFilters, Place };
