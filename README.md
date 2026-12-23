# Estúdio Solar Digital — Deploy na Vercel (Upstash Redis + Vercel Blob)

Loja virtual desenvolvida em **Vite + React + TypeScript + Tailwind CSS v4**, mantendo integralmente o visual original, agora com back-end serverless na pasta `/api` usando **Upstash Redis** (dados e estoque atômico via Lua) e **Vercel Blob** (upload direto de imagens).

## Arquitetura Serverless (`/api`)

Total de **8 funções serverless** (abaixo do limite de 12 funções do plano Hobby da Vercel):

| Rota | Métodos | Acesso | Descrição |
| --- | --- | --- | --- |
| `/api/store` | `GET` | Público | Retorna os dados públicos ativos da loja (banners, categorias, serviços com preço em centavos e estoque real, blog, textos, rodapé). |
| `/api/products` | `GET`, `POST` | `GET` público / `POST` admin | Lista produtos (com filtros `category`, `q` e `includeInactive=1` para admin) e cria novos produtos. |
| `/api/products/[id]` | `GET`, `PUT`, `PATCH`, `DELETE` | `GET` público / demais admin | Detalha, edita ou exclui produto. Ao trocar ou excluir imagens do Blob, apaga o arquivo antigo automaticamente. |
| `/api/orders` | `POST`, `GET`, `PATCH` | `POST` público / demais admin | Cria pedido com **status `"pendente"`**, **cálculo de preços e totais exclusivamente no servidor**, **rate limit** e **baixa atômica de estoque via script Lua**. Admin lista e atualiza status. |
| `/api/auth` | `GET`, `POST` | Público / cookie | Verifica sessão, realiza login com `ADMIN_PASSWORD` (com rate limit) emitindo cookie `HttpOnly; Secure; SameSite=None; Partitioned` (JWT `jose`) e realiza logout. |
| `/api/blob` | `POST`, `DELETE` | Admin (+ webhook assinado Vercel) | Autoriza upload direto via `handleUpload()` de `@vercel/blob/client` (somente JPG, PNG e WebP até 5 MB) e remove imagens antigas do Blob. |
| `/api/admin` | `GET`, `PUT`, `PATCH`, `DELETE` | Admin | Lê/salva toda a configuração do CMS (banners, textos, blog, rodapé, SEO) e gerencia mensagens de contato (`?resource=messages&id=...`). |
| `/api/contact` | `POST` | Público | Registra mensagens do formulário de contato com validação `zod` e rate limit. |

Os arquivos auxiliares ficam em `/api/_lib/` (prefixo `_` impede a Vercel de contabilizá-los como funções separadas).

---

## Variáveis de Ambiente

Configure estas variáveis no arquivo `.env` local (para rodar o seed) e em **Vercel → Project → Settings → Environment Variables**:

- `KV_REST_API_URL` — URL REST do banco Upstash Redis
- `KV_REST_API_TOKEN` — Token REST do banco Upstash Redis
- `BLOB_READ_WRITE_TOKEN` — Token do store público do Vercel Blob
- `ADMIN_PASSWORD` — Senha forte para acessar `/admin`
- `SESSION_SECRET` — Segredo aleatório longo (mín. 32 caracteres) para assinar o JWT da sessão
- `ADMIN_USERNAME` *(opcional)* — Se preenchida, exige também esse usuário no login

> **Dica:** Gere um `SESSION_SECRET` seguro com:
> ```bash
> node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
> ```

---

## Passo a Passo do Deploy na Vercel

### 1. Suba o repositório para o GitHub
Envie todos os arquivos do projeto (incluindo `/api`, `/scripts`, `vercel.json` e `package.json`).

### 2. Importe o projeto na Vercel
1. Acesse [vercel.com/new](https://vercel.com/new) e selecione o repositório.
2. Framework Preset: **Vite** (já configurado em `vercel.json`).
3. Build Command: `npm run build` | Output Directory: `dist`.

### 3. Crie o banco Upstash Redis
1. No projeto da Vercel, vá em **Storage → Create Database → Upstash Redis**.
2. Conecte ao projeto. A Vercel preencherá automaticamente `KV_REST_API_URL` e `KV_REST_API_TOKEN`.

### 4. Crie o Vercel Blob Store (Público)
1. Em **Storage → Create Database → Blob**, crie um store com acesso **Public**.
2. Conecte ao projeto. A Vercel preencherá `BLOB_READ_WRITE_TOKEN`.

### 5. Adicione as variáveis de segurança
Em **Settings → Environment Variables**, adicione:
- `ADMIN_PASSWORD`
- `SESSION_SECRET`
- *(Opcional)* `ADMIN_USERNAME`

Faça um **Redeploy** após salvar as variáveis.

### 6. Cadastre os produtos iniciais no Redis (Seed)
No seu computador, copie `.env.example` para `.env`, preencha `KV_REST_API_URL` e `KV_REST_API_TOKEN`, e execute:

```bash
npm install
npm run seed:redis
```

O script é idempotente: se já houver dados em `store:state`, ele não sobrescreve. Para reiniciar o catálogo demonstrativo, use:

```bash
npm run seed:redis -- --force
```

### 7. Valide o deploy
- Acesse `/` para conferir a vitrine carregada do Redis.
- Acesse `/produto/<slug>` e teste **Fazer pedido agora** (pedido gravado com status `pendente` e baixa atômica no estoque).
- Acesse `/admin`, entre com `ADMIN_PASSWORD`, confira a aba **Pedidos**, edite preços/estoque em **Serviços** e faça upload de uma imagem (JPG, PNG ou WebP até 5 MB) enviada diretamente para o Vercel Blob.

---

## Segurança Implementada

- Nenhuma chave, token ou segredo no código do front-end.
- Preços e totais dos pedidos são sempre recalculados no servidor a partir do Redis.
- Baixa de estoque atômica via script Lua (evita venda acima do disponível em requisições simultâneas).
- Validação de todas as entradas com `zod`.
- Autenticação em cookie `HttpOnly; Secure; SameSite=None; Partitioned` com verificação de `Origin` / `X-Requested-With` em todas as mutações.
- Autorização de upload no Vercel Blob (`/api/blob`) exige sessão de admin válida e limita tipos (`image/jpeg`, `image/png`, `image/webp`) e tamanho (5 MB).
- Limite de requisições (`@upstash/ratelimit`) no login, na criação de pedidos e no formulário de contato.
