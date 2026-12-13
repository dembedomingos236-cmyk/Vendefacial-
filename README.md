# VENDEFÁCIL AI

> **O teu negócio, mais inteligente. As tuas vendas, mais simples.**

Plataforma SaaS completa (PWA instalável) de gestão comercial, faturação, loja online pública, CRM e Inteligência Artificial para pequenos comerciantes, lojas físicas, vendedores de WhatsApp, restaurantes, salões de beleza e PMEs em Angola, África e mercado internacional.

---

## 1. Arquitetura do Projeto

- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Lucide Icons + PWA (`vite-plugin-pwa`).
- **Backend**: Node.js + Express (`server.ts`) com Helmet, CORS configurável, rate limiting e validação de tokens Firebase ID (`firebase-admin/auth`).
- **Base de Dados e Autenticação**: Firebase Authentication (Google + Email/Palavra-passe), Cloud Firestore (`firestore.rules`), Firebase Storage (`storage.rules`), e suporte opcional a Firebase App Check (`VITE_FIREBASE_APP_CHECK_SITE_KEY`).
- **Inteligência Artificial**: Google Gemini (`@google/genai`) executado **exclusivamente no servidor** (`/api/ai/ad-studio` e `/api/ai/assistant`).
- **Exportação Local de Cartazes**: Geração de cartazes PNG em HTML5 Canvas diretamente no navegador do comerciante com os textos gerados pelo Gemini.

### Estrutura Principal

```text
├── server.ts                       # Servidor Express + Vite (dev) / estático dist (prod)
├── server/
│   ├── middleware/
│   │   ├── auth.ts                 # Verificação de Firebase ID Token + email_verified
│   │   └── rateLimit.ts            # Proteção contra abuso de API e endpoints AI
│   ├── routes/
│   │   └── aiRoutes.ts             # Endpoints /api/ai/ad-studio e /api/ai/assistant
│   └── services/
│       └── geminiService.ts        # Chamadas seguras ao Gemini via @google/genai
├── src/
│   ├── components/                 # AppShell, BrandLogo, PerformanceChart, PWAInstallButton, ErrorBoundary
│   ├── contexts/                   # AuthContext (sessão, negócios ativos, planos, RBAC)
│   ├── features/
│   │   ├── admin/                  # Backoffice RBAC separado (AdminPage)
│   │   ├── ai-studio/              # Estúdio de Publicidade AI + exportação PNG Canvas
│   │   ├── assistant/              # Assistente Comercial VENDEFÁCIL + histórico
│   │   ├── billing/                # Planos, créditos AI e submissão manual de comprovativos
│   │   ├── customers/              # CRM com consentimento WhatsApp
│   │   ├── dashboard/              # Painel com métricas 100% reais
│   │   ├── expenses/               # Despesas e apuramento Receita vs Lucro Bruto vs Líquido
│   │   ├── products/               # Produtos, margens, alertas de stock e histórico
│   │   ├── sales/                  # POS com dedução atómica de stock (runTransaction)
│   │   ├── settings/               # Perfil, multi-negócio e exportação CSV
│   │   └── store/                  # Construtor de Loja Online e gestão de encomendas
│   ├── hooks/                      # useBusinessData, useOnlineStatus, usePWAInstall
│   ├── lib/                        # firebase.ts, firestoreErrors.ts, countries.ts, plans.ts, i18n.ts
│   ├── pages/                      # LandingPage, AuthPage, OnboardingPage, PublicStorePage, LegalPages
│   └── services/                   # firestoreService.ts e aiClient.ts
├── firestore.rules                 # Regras de segurança Firestore com validação de schema e RBAC
├── storage.rules                   # Regras Firebase Storage (imagens públicas vs recibos privados)
├── firebase-blueprint.json         # Esquema de dados documentado
└── public/                         # Ícones PWA gerados e assets estáticos
```

---

## 2. Configuração de Variáveis de Ambiente

Copie `.env.example` para `.env` e configure as variáveis no servidor (nunca faça commit do `.env`):

```env
GEMINI_API_KEY="SUA_CHAVE_GEMINI_SERVIDOR"
APP_URL="https://seu-dominio.com"
PORT="3000"
FIREBASE_PROJECT_ID="seu-project-id-firebase"
VITE_FIREBASE_APP_CHECK_SITE_KEY="opcional-recaptcha-v3-site-key"
ALLOWED_ORIGINS="https://seu-dominio.com"
```

> **Importante**: `GEMINI_API_KEY` nunca é exposta ao cliente (`VITE_*`). Todas as chamadas à API Gemini acontecem no servidor Express em `/api/ai/*`.

---

## 3. Configuração do Firebase

1. **Authentication**:
   - No Console Firebase > *Authentication* > *Sign-in method*, ative **Google** e **Email/Password** (necessário para o registo por email e palavra-passe).
   - Em *Authorized domains*, adicione `localhost` e o domínio final de produção.
2. **Cloud Firestore**:
   - Crie a base de dados Firestore e publique as regras incluídas em `firestore.rules`:
     ```bash
     firebase deploy --only firestore:rules
     ```
   - Caso utilize uma base de dados nomeada, verifique `firestoreDatabaseId` em `firebase-applet-config.json`.
3. **Firebase Storage**:
   - Ative o Storage no projeto e publique `storage.rules`:
     ```bash
     firebase deploy --only storage
     ```
4. **Firebase App Check (Opcional / Recomendado em Produção)**:
   - Crie uma chave reCAPTCHA v3 no Firebase App Check e defina `VITE_FIREBASE_APP_CHECK_SITE_KEY`.
5. **Bootstrap Super Admin**:
   - O primeiro acesso verificado com o email `dembedomingos236@gmail.com` inicializa automaticamente o documento `admin_roles/{uid}` com o papel `SUPER_ADMIN`. Outros membros da equipa (`ADMIN`, `FINANCE`, `MARKETING`, `SUPPORT`) são convidados exclusivamente no painel **Backoffice RBAC > Equipa RBAC**.

---

## 4. Instalação e Execução Local

Requisitos: **Node.js 20+** (testado em Node v22).

```bash
# Instalar dependências
npm install

# Executar em desenvolvimento (Express + Vite middleware na porta 3000)
npm run dev

# Verificar regras Firestore e qualidade de código
npm run lint
npx eslint firestore.rules

# Gerar build de produção e arrancar servidor
npm run build
npm start
```

---

## 5. Publicação Independente (GitHub + Hospedagem)

O projeto está preparado para publicação fora do Google AI Studio em plataformas como **Cloud Run**, **Render**, **Railway**, **Fly.io** ou **VPS Node.js**:

1. **Subir para o GitHub**:
   - Confirme que `.env` e `node_modules/` estão ignorados pelo `.gitignore`.
   - Para hospedagem independente, mantenha `firebase-applet-config.json` com a configuração pública do cliente Firebase Web (nunca inclua chaves privadas ou segredos de servidor).
2. **Build & Start na Hospedagem**:
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start` (executa `node server.ts` em `NODE_ENV=production`, servindo `/dist` e `/api/*` na porta `PORT`).
3. **Health Check**:
   - Endpoint disponível em `GET /api/health` (retorna HTTP `200`).
4. **HTTPS Obrigatório para PWA**:
   - A instalação PWA e o Service Worker requerem HTTPS em produção (fornecido automaticamente por Cloud Run, Render, Railway e Nginx/Caddy com Let's Encrypt).

---

## 6. Estratégia de Cópia de Segurança (Backup)

- **Exportação pelo Comerciante**: Os módulos de Vendas, Despesas e Definições incluem exportação direta em CSV para arquivo contabilístico local.
- **Backup de Base de Dados**: Em produção, ative agendamentos automáticos de exportação gerida do Cloud Firestore (`gcloud firestore export gs://<bucket-backup>`) com retenção regional no Google Cloud.
