# Plano de Implementação — DateApp Mobile

> **Status do repositório:** branch `main` (`739c3d85`)  
> **Projeto Supabase:** `dateapp` — Edge Functions `places-proxy` e `ai-recommend` na **v5 (`ACTIVE`)**

---

## ✅ Já concluído

### Backend & Segurança (Supabase)
- [x] Migração do backend para **Supabase** (Auth + Postgres + Edge Functions).
- [x] Tabela `public.profiles` (com trigger `handle_new_user`) e `public.search_usage` (com RLS e RPCs atômicos `consume_search` / `refund_search`).
- [x] Secrets configurados no Supabase (`GEOAPIFY_API_KEY`, `GROQ_API_KEY` / `OPENROUTER_API_KEY`) com helper `cleanSecret`.
- [x] Edge Function `places-proxy` (v5) protegendo a chave do Geoapify e exigindo usuário autenticado.
- [x] Edge Function `ai-recommend` (v5) com fallback de modelos Groq (`openai/gpt-oss-20b` → `llama-3.3-70b-versatile`) + OpenRouter, limite diário no servidor e **reembolso automático** (`refund_search`) quando a IA retorna lista vazia.

### App Mobile (React Native / Expo)
- [x] Login funcionando em aparelho Android real (incluindo tratamento de erros em [`src/lib/authErrors.ts`](../src/lib/authErrors.ts)).
- [x] Busca de lugares reais + recomendações por IA funcionando.
- [x] Correção dos filtros de subcategoria de gastronomia ([`src/services/placesValidationService.ts`](../src/services/placesValidationService.ts)):
  - Mapeamento das 10 culinárias para categorias específicas do Geoapify (`CUISINE_GEO_CATEGORIES`).
  - Fallback para busca ampla com priorização por keywords/tags OSM (`CUISINE_KEYWORDS`) e pool maior (`12` lugares) quando há subcategoria.
- [x] Melhoria do prompt da IA e tratamento de resposta vazia ([`src/services/placeService.ts`](../src/services/placeService.ts)) + exibição da mensagem real de erro na tela ([`src/screens/HomeScreen.tsx`](../src/screens/HomeScreen.tsx)).
- [x] `npm run typecheck` e `npm test` passando (4 suites, 17 testes).

---

## 🔜 O que está faltando

### P0 — Validação no Android & Publicação (curto prazo)
- [ ] **Testar os filtros de gastronomia no aparelho Android** após o commit `739c3d85`:
  - Validar subcategorias (Sushi, Churrasco, Pizza, Frutos do Mar, Mexicana, Vegetariana, Doceria, etc.) em diferentes raios (`Pertinho`, `Médio`, `Explorar`).
  - Confirmar que, quando não houver resultados, a mensagem amigável aparece e o contador diário **não** desconta a busca.
- [ ] **Integrar filtros `temEstacionamento` e `acessivel` no prompt/busca**:
  - Hoje [`src/screens/HomeScreen.tsx`](../src/screens/HomeScreen.tsx) envia essas flags em `filters`, mas [`src/services/placeService.ts`](../src/services/placeService.ts) ainda não as inclui nos critérios do prompt da IA.
- [ ] **Validar Google Sign-In em build `preview` e `production`**:
  - Garantir que o SHA-1 das credenciais do EAS / Google Play App Signing esteja cadastrado no Google Cloud Console.
- [ ] **Atualizar documentação e variáveis EAS**:
  - [`README.md`](../README.md) e [`docs/eas_secrets_setup.md`](./eas_secrets_setup.md) ainda referenciam Firebase e chaves de IA/Geoapify no app; atualizar para refletir a arquitetura atual com Supabase.
  - Conferir `eas env:list --environment production` e remover variáveis obsoletas (Firebase / OpenRouter / Geoapify do client).
- [ ] **Gerar build de produção e publicar na Play Store**:
  - Rodar `npm run build:prod` (`eas build --profile production --platform android`).
  - Revisar textos e screenshots em [`assets/playstore-assets/store_listing_pt_br.md`](../assets/playstore-assets/store_listing_pt_br.md) e [`assets/playstore-assets/screenshots_guide.md`](../assets/playstore-assets/screenshots_guide.md).

### P1 — Hardening & Performance no Supabase (Advisors do projeto)
Achados atuais retornados pelos Advisors do projeto `dateapp`:
- [ ] **Revogar `EXECUTE` público em funções `SECURITY DEFINER`** ([Documentação](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)):
  - `public.handle_new_user()` e `public.rls_auto_enable()` hoje podem ser executadas por `anon` e `authenticated`. Criar migration revogando `EXECUTE` de `public, anon, authenticated`.
- [ ] **Ativar Leaked Password Protection no Auth** ([Documentação](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)):
  - Habilitar no painel do Supabase Auth para bloquear senhas vazadas (HaveIBeenPwned).
- [ ] **Otimizar policies RLS (`initplan`)** ([Documentação](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan)):
  - Trocar `auth.uid()` por `(select auth.uid())` nas policies de `public.profiles` e `public.search_usage` para evitar reavaliação por linha.

### P2 — Monetização & Evolução (pós-lançamento)
- [ ] **Plano Premium real**:
  - [`src/context/PlanContext.tsx`](../src/context/PlanContext.tsx) está fixo em `'free'`. Integrar Google Play Billing / RevenueCat + validação server-side na `ai-recommend` para liberar buscas ilimitadas apenas a assinantes verificados.
- [ ] **Reativar anúncios (`AdBanner`)**:
  - [`src/components/AdBanner.tsx`](../src/components/AdBanner.tsx) está desativado (retornando `null`) devido à incompatibilidade de `react-native-google-mobile-ads` com Kotlin 2.3 no Expo SDK 54. Reativar quando compatível ou após pinar `play-services-ads`.
