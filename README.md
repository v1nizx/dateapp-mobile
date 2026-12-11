# 💕 DateApp — Mobile App

Aplicativo mobile para casais descobrirem experiências românticas únicas perto de onde estão, combinando lugares reais (Geoapify) com curadoria por inteligência artificial (Groq / OpenRouter) via **Supabase Edge Functions**.

![React Native](https://img.shields.io/badge/React_Native-0.81-blue)
![Expo](https://img.shields.io/badge/Expo-54-black)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_Edge_Functions-3ECF8E)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)

## ✨ Funcionalidades

- 🔐 **Autenticação** — Login com Google Sign-In nativo (`@react-native-google-signin/google-signin`) e e-mail/senha via Supabase Auth
- 🎯 **Filtros personalizados** — Orçamento (`Econômico`, `Moderado`, `Premium`), tipo de experiência, subcategoria de culinária (10 tipos) e período do dia
- 🎵 **Filtros avançados** — Clima (`Íntimo`, `Animado`, `Tranquilo`), distância máxima, estacionamento e acessibilidade
- 📍 **Geolocalização obrigatória** — Solicita permissão de localização antes de recomendar lugares próximos
- 🤖 **Recomendações reais + IA** — Busca estabelecimentos reais via `places-proxy` (Geoapify) e gera descrições, dicas românticas e horários via `ai-recommend` (Groq + fallback OpenRouter)
- 🛡️ **Cota diária no servidor** — Controle atômico de buscas diárias por usuário no Postgres (`public.search_usage`) com reembolso automático em caso de falha ou lista vazia
- 🗺️ **Abertura de mapas** — Link direto para Google Maps ou Apple Maps com coordenadas exatas

## 🛠️ Tecnologias

| Tecnologia | Uso |
|---|---|
| React Native 0.81 + Expo 54 | Framework mobile |
| TypeScript | Tipagem estática |
| Supabase (Auth, Postgres, Edge Functions) | Autenticação, perfis, cota diária e proxies de API |
| Geoapify Places API | Busca de estabelecimentos reais (via Edge Function `places-proxy`) |
| Groq / OpenRouter | Curadoria e recomendações por IA (via Edge Function `ai-recommend`) |
| `@react-native-google-signin/google-signin` | Login Google nativo |
| `expo-location` | Geolocalização nativa |
| `expo-linear-gradient` | Gradientes visuais |

## 🚀 Instalação

> **Requisito:** Node.js 20+. Se usar `nvm`, rode `nvm use 20` antes.

```bash
# Clone o repositório
git clone https://github.com/v1nizx/dateapp-mobile.git
cd dateapp-mobile

# Instale as dependências
npm install

# Configure o .env a partir do exemplo
cp .env.example .env

# Inicie o app
npm start
```

## ⚙️ Configuração

### 1. Variáveis do app mobile (`.env` / EAS)

Preencha `.env` (veja [`.env.example`](.env.example) e [`docs/eas_secrets_setup.md`](docs/eas_secrets_setup.md)):

```env
EXPO_PUBLIC_SUPABASE_URL=https://<seu-projeto>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<sua-anon-key>
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<seu-web-client-id>.apps.googleusercontent.com
```

> **Segurança:** As chaves de **Geoapify**, **Groq** e **OpenRouter** **não ficam no app**. Elas são configuradas exclusivamente como secrets das Edge Functions no Supabase. Nunca coloque `service_role` no cliente.

### 2. Secrets das Edge Functions (Supabase)

```bash
supabase secrets set \
  GEOAPIFY_API_KEY=... \
  GROQ_API_KEY=... \
  OPENROUTER_API_KEY=...
```

Para aplicar migrations e publicar Edge Functions:

```bash
supabase db push
supabase functions deploy places-proxy
supabase functions deploy ai-recommend
```

## 📁 Estrutura do Projeto

```
src/
├── components/              # Componentes reutilizáveis (ChipButton, SectionCard, BottomNavBar, ...)
├── context/                 # AuthContext e PlanContext
├── hooks/                   # useRecommendations e useSearchLimit
├── lib/                     # Cliente Supabase e mapeamento de erros de autenticação
├── navigation/              # RootNavigator (stack de telas)
├── screens/                 # Welcome, LocationPermission, Login, Register, Home, Perfil, Planos
├── services/                # placeService (IA + localização) e placesValidationService (Geoapify)
├── styles/                  # Design system (cores, espaçamentos, tipografia)
├── types/                   # Tipos TypeScript
└── utils/                   # Logger e utilitários de mapa

supabase/
├── functions/
│   ├── _shared/utils.ts     # Auth, CORS, client admin e leitura de secrets
│   ├── places-proxy/        # Proxy autenticado para Geoapify Places API
│   └── ai-recommend/        # Proxy autenticado de IA com limite diário e reembolso
└── migrations/              # Migrations SQL (profiles, search_usage, RLS, hardening)
```

## 📱 Scripts

```bash
npm start            # Inicia o Expo (requer Node 20+)
npm run android      # Executa no Android
npm run ios          # Executa no iOS
npm run typecheck    # Validação de tipos TypeScript
npm test             # Executa a suíte de testes Jest
npm run build:preview # Build APK de preview via EAS
npm run build:prod    # Build AAB de produção via EAS
```

## 📄 Licença

MIT License — veja [LICENSE](LICENSE) para detalhes.

---

Feito com 💕 para casais apaixonados
