# 🔐 Guia de Configuração de Segredos e Variáveis no EAS (Expo Application Services)

Este documento detalha o gerenciamento seguro das variáveis de ambiente do **DateApp Mobile** no EAS (Expo SDK 54), refletindo a arquitetura atual com **Supabase**.

---

## 📌 1. Visão Geral da Arquitetura de Segredos

No **DateApp Mobile**, separamos claramente o que vai no cliente mobile e o que fica apenas no servidor:

1. **No app mobile (EAS Environment Variables — `EXPO_PUBLIC_*`)**:
   - Apenas configurações públicas necessárias ao cliente (URL/anon key do Supabase, Google OAuth Web Client ID e IDs de AdMob quando ativos).
   - **Nunca** coloque `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` ou `GEOAPIFY_API_KEY` no EAS ou no `.env` do app.
2. **No servidor (Supabase Edge Functions Secrets)**:
   - As chaves privadas (`GEOAPIFY_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`) ficam exclusivamente no Supabase e são consumidas pelas Edge Functions `places-proxy` e `ai-recommend`.

---

## 🛠️ 2. Variáveis do App Mobile (EAS)

| Variável | Obrigatória | Descrição | Onde Obter |
| :--- | :---: | :--- | :--- |
| `EXPO_PUBLIC_SUPABASE_URL` | ✅ | URL do projeto Supabase (`https://<ref>.supabase.co`) | Supabase Dashboard → Project Settings → API |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Chave pública (`anon` / publishable) do Supabase | Supabase Dashboard → Project Settings → API |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | ✅ | Web Client ID (tipo 3) para Google Sign-In nativo | Google Cloud Console → APIs & Services → Credentials |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | Opcional | Android Client ID (apenas dev com `expo-auth-session`) | Google Cloud Console |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Opcional | iOS Client ID para login Google no iOS | Google Cloud Console |
| `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID` | Futuro | App ID AdMob Android (quando `AdBanner` for reativado) | Google AdMob Console |
| `EXPO_PUBLIC_ADMOB_IOS_APP_ID` | Futuro | App ID AdMob iOS | Google AdMob Console |
| `EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID` | Futuro | Bloco de anúncio Banner Android | Google AdMob Console |
| `EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL_ID` | Futuro | Bloco de anúncio Interstitial Android | Google AdMob Console |

### Variáveis obsoletas (podem ser removidas do EAS se ainda existirem)

Após a migração para o Supabase, estas variáveis **não são mais usadas pelo app** e devem ser removidas dos ambientes EAS (`eas env:delete`):

- `EXPO_PUBLIC_FIREBASE_*` (`API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`, `MEASUREMENT_ID`)
- `EXPO_PUBLIC_OPENROUTER_API_KEY`
- `EXPO_PUBLIC_GROQ_API_KEY`
- `EXPO_PUBLIC_GEOAPIFY_KEY`

---

## 🗄️ 3. Secrets das Edge Functions (Supabase)

Configurados diretamente no projeto Supabase (nunca no EAS):

```bash
supabase secrets set \
  GEOAPIFY_API_KEY="sua-chave-geoapify" \
  GROQ_API_KEY="sua-chave-groq" \
  OPENROUTER_API_KEY="sua-chave-openrouter"
```

Para conferir os secrets ativos no servidor:

```bash
supabase secrets list
```

---

## 🚀 4. Configuração Automática via Script (EAS)

Um script interativo está disponível em `scripts/setup-eas-secrets.sh`:

1. Copie e preencha seu `.env` local:
   ```bash
   cp .env.example .env
   ```
2. Execute o script:
   ```bash
   ./scripts/setup-eas-secrets.sh
   ```
3. Escolha a opção desejada (recomendado: **Opção 1 — EAS Environment Variables**).

---

## 💻 5. Comandos Manuais (EAS CLI)

### Criar / atualizar variáveis por ambiente (`production` ou `preview`):

```bash
eas env:create production --name EXPO_PUBLIC_SUPABASE_URL --value "https://<ref>.supabase.co" --visibility plaintext --force
eas env:create production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<anon-key>" --visibility plaintext --force
eas env:create production --name EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID --value "<web-client-id>.apps.googleusercontent.com" --visibility plaintext --force
```

### Listar e limpar variáveis obsoletas:

```bash
# Listar variáveis configuradas em produção
eas env:list --environment production

# Remover uma variável obsoleta
eas env:delete production --variable-name EXPO_PUBLIC_FIREBASE_API_KEY
```

---

## 🔍 6. Checklist Pré-Build de Produção

1. Conferir `eas env:list --environment production` e garantir que apenas as variáveis atuais do Supabase/Google estão presentes.
2. Confirmar que o SHA-1 das credenciais EAS / Google Play App Signing está cadastrado no Google Cloud Console.
3. Rodar `npm run typecheck && npm test` antes de disparar `npm run build:prod`.
