# Login com Google: guia passo a passo

Este guia explica como o login com Google do DnF funciona, o que já está pronto no código e o que você precisa
configurar no Google Cloud, na API, no DM-Control e no app.

| Parte | Situação |
|---|---|
| API (`POST /auth/google`, coluna `users.google_id`, testes) | Pronta |
| DM-Control (botão "Continuar com Google") | Pronta, falta configurar o client ID |
| App mobile (Android/iOS) e Expo Web | Falta: precisa instalar um pacote nativo e gerar um build novo (passo 7) |

---

## 1. Como funciona

O Google não substitui o login do DnF: ele só **prova quem a pessoa é**. Depois disso, a API entrega o mesmo
token de 30 dias do login por senha, e tudo continua igual (cookie no DM-Control, Keychain no app, `User.refresh()`…).

```
Cliente (app ou DM-Control)            Google                         API do DnF
        │  1. pede login ────────────────▶│                                   │
        │◀──────── 2. ID token (JWT) ─────│                                   │
        │  3. POST /auth/google { idToken } ─────────────────────────────────▶│
        │                                    4. confere assinatura, aud, iss, │
        │                                       exp e email_verified          │
        │◀──────────────────────────── 5. { token, user } (o login do DnF) ───│
```

O **ID token** é um JWT assinado pelo Google com os dados da pessoa (`sub`, `email`, `name`…). A API nunca confia no
que o cliente diz: ela mesma confere o token com as chaves públicas do Google.

### Onde está cada parte

| Arquivo | O quê |
|---|---|
| `core/src/api/auth/google.ts` | Confere o ID token: assinatura RS256 com as chaves do Google (guardadas por 1 h, busca de novo se aparecer chave nova), `iss`, `exp`, `aud` (um dos `GOOGLE_CLIENT_IDS`) e `email_verified` |
| `core/src/api/auth/auth.controller.ts` | `POST /auth/google`: acha, liga ou cria a conta. `/auth/email-exists` passa a dizer `google: true` quando a conta só entra pelo Google |
| `core/src/user/index.ts` | `User.GoogleLogin` e `User.loginWithGoogle({ idToken })`, para o app e o DM-Control |
| `packages/domain/src/user/user.sql.ts` + `core/drizzle/0001_*.sql` | Coluna `google_id` (única) |
| `apps/web/DM-Control/src/lib/features/login/google.server.ts` | Fluxo OAuth no servidor do DM-Control (código + PKCE + `state` + `nonce`) |
| `apps/web/DM-Control/src/routes/login/google/…/+server.ts` | `/login/google` (vai para o Google) e `/login/google/callback` (volta do Google) |

---

## 2. O que faz uma boa autenticação com Google (e o que o DnF já faz)

1. **Confira o ID token no servidor, sempre.** Assinatura com as chaves públicas do Google (JWKS), `iss`
   (`accounts.google.com`), `exp` e `aud`. ✅ `core/src/api/auth/google.ts`
2. **Confira o `aud`.** Sem isso, um token que o Google emitiu para *outro* app serviria para entrar no seu. Só os
   client IDs do DnF (`GOOGLE_CLIENT_IDS`) são aceitos. ✅
3. **Identifique a pessoa pelo `sub`, não pelo email.** O email de uma conta Google pode mudar; o `sub` nunca muda. ✅
   coluna `google_id`
4. **Só ligue contas pelo email se o Google confirmou o email** (`email_verified`). ✅ (sem isso, 403)
5. **Cuidado com a conta criada antes por outra pessoa.** O DnF não confirma o email no cadastro por senha. Alguém
   poderia criar uma conta com o seu email e esperar você entrar com o Google. Por isso, ao ligar o Google a uma
   conta com `verified = false`, **a senha dela é apagada** e a conta passa a entrar só pelo Google (e fica
   `verified = true`). ✅
   - Efeito prático: quem já tem conta com senha e clica em "Continuar com Google" perde a senha. O DM-Control
     avisa "Essa conta entra com o Google" quando a pessoa digita o email.
6. **Use `state` e PKCE no fluxo por redirecionamento** (contra CSRF e roubo do código) e o **`nonce`** (contra
   repetição do token). ✅ DM-Control
7. **A chave secreta nunca vai para o navegador nem para o app.** No DM-Control ela fica só no servidor. O app
   mobile não usa chave secreta (o client ID de Android/iOS não tem). ✅
8. **Peça só o necessário:** escopos `openid email profile`. ✅
9. **Limite tentativas.** `/auth/google` está no rate limit de login do Traefik (20/min por IP). ✅
   `core/deploy/compose.yaml`
10. **Mensagens de erro genéricas**: quem falha vê "Não foi possível entrar com o Google"; o motivo vai só para o log
    do servidor. ✅

---

## 3. Passo a passo no Google Cloud Console

Tudo em <https://console.cloud.google.com>, logado com a sua conta Google.

### 3.1 Criar o projeto

1. No topo da página, clique no seletor de projetos → **Novo projeto**.
2. Nome: `DnF` → **Criar**. Selecione o projeto novo.

### 3.2 Tela de consentimento (Google Auth Platform)

É o que a pessoa vê ao clicar em "Continuar com Google".

1. Menu ☰ → **APIs e serviços** → **Tela de permissão OAuth** (ou **Google Auth Platform**) → **Começar**.
2. **Informações do app**: nome `DnF`, email de suporte (o seu).
3. **Público**: **Externo** (qualquer conta Google pode entrar).
4. **Dados de contato**: o seu email → **Criar**.
5. Em **Branding**:
   - Logotipo (opcional, mas exige verificação do Google se você colocar).
   - Página inicial: `https://dnf.developale.com`.
   - Política de privacidade e Termos de serviço: links públicos (são obrigatórios para publicar o app).
   - **Domínios autorizados**: `developale.com`.
6. Em **Acesso a dados** → **Adicionar ou remover escopos**: marque `openid`, `.../auth/userinfo.email` e
   `.../auth/userinfo.profile`. São escopos "não sensíveis": não precisam de verificação do Google.
7. Em **Público**:
   - Enquanto estiver **Em teste**, só os emails da lista **Usuários de teste** conseguem entrar (até 100). Adicione o
     seu e o dos jogadores que vão testar.
   - Quando estiver pronto: **Publicar app** → status **Em produção**. Com só esses três escopos, o Google libera na
     hora (não pede revisão).

### 3.3 Client ID "Aplicativo da Web" (DM-Control e Expo Web)

1. **APIs e serviços** → **Credenciais** → **Criar credenciais** → **ID do cliente OAuth**.
2. Tipo: **Aplicativo da Web**. Nome: `DnF Web`.
3. **Origens JavaScript autorizadas**:
   - `http://localhost:5173` (DM-Control local)
   - `http://localhost:8081` (Expo Web local)
   - `https://dnf.developale.com` (app web publicado)
4. **URIs de redirecionamento autorizados** (precisam ser **idênticos**, com caminho):
   - `http://localhost:5173/login/google/callback`
   - quando o DM-Control for publicado: `https://<endereço do DM-Control>/login/google/callback`
5. **Criar**. Copie o **ID do cliente** (`….apps.googleusercontent.com`) e a **Chave secreta do cliente**.

> A mudança nas URIs pode levar alguns minutos para valer.

### 3.4 Client ID "Android" (app mobile)

O Android confere quem é o app pelo nome do pacote **e** pela impressão digital SHA-1 da chave que assinou o APK.

1. Descubra o SHA-1:
   - Build do EAS: `cd apps/mobile && bunx eas credentials` → Android → `production` (ou `development`) →
     anote o **SHA1 Fingerprint**.
   - Se publicar na Play Store com "Assinatura de apps do Google Play": Play Console → **Configuração** →
     **Integridade do app** → **Chave de assinatura do app** → SHA-1. Esse também precisa de um client ID.
2. **Criar credenciais** → **ID do cliente OAuth** → tipo **Android**.
3. Nome do pacote: `com.ale23.dnf` (está em `apps/mobile/app.json`). Cole o SHA-1 → **Criar**.
4. Repita para cada SHA-1 (desenvolvimento, EAS de produção, Play Store). Cada um vira um client ID.

> No Android o app pede o token com o client ID **da Web** (`webClientId`). O client ID Android só existe para o
> Google aceitar aquele app; o `aud` do token que chega à API é o da Web.

### 3.5 Client ID "iOS" (app mobile)

1. Antes, defina `ios.bundleIdentifier` no `apps/mobile/app.json` (hoje não existe; use, por exemplo,
   `com.ale23.dnf`).
2. **Criar credenciais** → **ID do cliente OAuth** → tipo **iOS** → bundle ID igual ao do `app.json` → **Criar**.
3. Anote o **ID do cliente** e o **esquema de URL do iOS** (`com.googleusercontent.apps.…`), usado no passo 7.

---

## 4. Configurar a API

A API aceita tokens cujo `aud` seja um dos client IDs listados. Coloque o da Web e o do iOS (o token do Android sai
com o `aud` da Web, mas pode listar também, não atrapalha).

**Produção (NAS)**: em `/srv/apps/dnf-api/.env`:

```sh
GOOGLE_CLIENT_IDS=123-web.apps.googleusercontent.com,123-ios.apps.googleusercontent.com
```

Depois envie a versão nova da API (a migration da coluna `google_id` roda sozinha ao subir):

```sh
docker build -f core/Dockerfile -t dnf-api:latest .
docker save dnf-api:latest | gzip | /usr/bin/ssh ale@nas-ale 'gunzip | docker load'
/usr/bin/ssh ale@nas-ale 'cd /srv/apps/dnf-api && docker compose up -d'
```

Faça um backup do Postgres antes (comando no `CLAUDE.md`, seção Deploy).

**Local**: exporte `GOOGLE_CLIENT_IDS=...` antes de `docker compose up -d --wait api` (o `compose.yaml` da raiz já
repassa a variável).

Sem `GOOGLE_CLIENT_IDS`, `/auth/google` responde **503** ("O login com Google não está configurado").

---

## 5. Configurar o DM-Control

Em `apps/web/DM-Control/.env`:

```sh
GOOGLE_CLIENT_ID="123-web.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="GOCSPX-..."
```

Reinicie o `bun run dev`. O botão "Continuar com Google" leva a `/login/google`. Se algo falhar, a pessoa volta para
`/login?erro=google` e o motivo aparece no terminal do servidor (`[login google] …`).

---

## 6. Testar

1. Entre no DM-Control com uma conta Google que esteja na lista de **Usuários de teste**.
2. Confira no Postgres que a conta tem `google_id` preenchido e `verified = true`:
   ```sh
   docker compose exec postgres psql -U dnf -c "select email, google_id is not null as google, verified, password_hash is null as sem_senha from users;"
   ```
3. Saia e entre de novo: deve cair na mesma conta.
4. Digite o mesmo email no passo "Continuar com email": aparece "Essa conta entra com o Google".
5. Testes automáticos da API: `cd core && DATABASE_URL=postgres://dnf:dnf@localhost:5432/dnf bun test tests/` (eles
   assinam tokens falsos com uma chave RSA própria e apontam `GOOGLE_JWKS_URL` para ela).

---

## 7. App mobile (falta fazer)

O app usa o mesmo `User.loginWithGoogle({ idToken })` do core; só muda como o ID token é obtido em cada plataforma.

1. Instale o pacote nativo (precisa de *development build*; não funciona no Expo Go):
   ```sh
   cd apps/mobile && bunx expo install @react-native-google-signin/google-signin
   ```
2. No `app.json`, em `plugins`, adicione
   `["@react-native-google-signin/google-signin", { "iosUrlScheme": "com.googleusercontent.apps.<id-do-ios>" }]`
   e o `ios.bundleIdentifier`.
3. Variáveis públicas do app (no `eas.json` e no `.env` local):
   `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` e `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (client IDs não são segredo).
4. Código, seguindo a estrutura do app:
   - `lib/features/auth/functions/google.ts` (celular): `GoogleSignin.configure({ webClientId, iosClientId })`,
     `GoogleSignin.signIn()` → `response.data.idToken` → `User.loginWithGoogle({ idToken })`.
   - `lib/features/auth/functions/google.web.ts` (Expo Web): o botão oficial do Google Identity Services
     (`accounts.google.com/gsi/client`, `google.accounts.id.initialize({ client_id, callback })`), que entrega o
     `credential` (o ID token).
   - Trocar `soon` por `onPress` nos botões "Google" de `welcome/components/StartSheet.tsx` e
     `auth/pages/LoginLayout.tsx`, e tratar `google: true` do `lookupEmail` na etapa do email.
5. Gerar o build: `bunx eas build --profile development --platform android` (e iOS), instalar e testar.

---

## 8. Erros comuns

| Erro | Causa | Solução |
|---|---|---|
| `redirect_uri_mismatch` | A URI de retorno não está igual no client Web | Copie exatamente `http://localhost:5173/login/google/callback` (porta, `http`/`https`, sem `/` no fim) |
| `Error 403: access_denied` | App "Em teste" e a conta não é usuário de teste | Adicione o email em **Público → Usuários de teste** ou publique o app |
| `invalid_client` | Client ID ou chave secreta errados no `.env` do DM-Control | Copie de novo das Credenciais |
| `DEVELOPER_ERROR` (Android) | SHA-1 ou nome do pacote não batem com um client Android | Cadastre o SHA-1 da chave que assinou *este* build |
| API responde 401 "Login do Google inválido" | `aud` do token não está em `GOOGLE_CLIENT_IDS`, ou token vencido | Inclua o client ID usado pelo cliente |
| API responde 403 | Email da conta Google não confirmado | A pessoa confirma o email no Google |
| API responde 503 | `GOOGLE_CLIENT_IDS` vazio | Configure a variável e reinicie a API |

---

## Referências

- Google: [Verificar o ID token no servidor](https://developers.google.com/identity/sign-in/web/backend-auth)
- Google: [OAuth 2.0 para apps de servidor web](https://developers.google.com/identity/protocols/oauth2/web-server)
- Google: [OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)
- Google: [Configurar a tela de permissão OAuth](https://support.google.com/cloud/answer/10311615)
- [`@react-native-google-signin/google-signin` com Expo](https://react-native-google-signin.github.io/docs/setting-up/expo)
- [Google Identity Services para a Web](https://developers.google.com/identity/gsi/web/guides/overview)
- OWASP: [Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- RFC 7636: [PKCE](https://www.rfc-editor.org/rfc/rfc7636)
