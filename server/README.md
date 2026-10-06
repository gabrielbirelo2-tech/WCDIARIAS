# WC Diárias — Servidor (monólito modular)

Back-end do sistema WC Diárias: uma única aplicação Node.js organizada em
**módulos independentes** (auth, users, workers, records, operations,
payments, audit) sobre **PostgreSQL**.

## Por que monólito modular

- Um único serviço para implantar, monitorar e escalar — simplicidade de operação
  para o porte do sistema.
- Cada módulo tem seu próprio roteador, acesso a dados e regras, com fronteiras
  claras (`modules/<nome>/`), o que permite extrair um módulo para serviço
  separado no futuro sem reescrita.

## Estrutura

```
server/src/
├── main.ts          # ponto de entrada (sobe HTTP após migrar o banco)
├── config.ts        # configuração central (env)
├── db/
│   ├── pool.ts      # pool de conexões pg
│   └── migrate.ts   # schema idempotente + seed do admin
├── lib/security.ts  # PBKDF2 (compatível com o cliente) + sessão HMAC
├── http/
│   ├── app.ts       # Express, CORS, erros, desligamento gracioso
│   └── middleware.ts# rate limit de login + guarda Bearer + papéis
└── modules/
    ├── auth/        # login/logout/me
    ├── users/       # CRUD de usuários e permissões
    ├── workers/     # trabalhadores (código sequencial WC0001…)
    ├── records/     # diárias e ciclo de vida (confirmar/corrigir/cancelar)
    ├── operations/  # escalas, feriados e configurações
    ├── payments/    # pagamentos transacionais (grava nas diárias)
    └── audit/       # trilha de auditoria
```

## Rodando localmente (sem Docker)

1. PostgreSQL 16 acessível em `localhost:5432` (ou ajuste as variáveis abaixo).
2. Instale e aplique o schema:

```bash
cd server
pnpm install
# Segredos vêm do .env da raiz do projeto (nunca versionado):
#   PGHOST, PGDATABASE, PGUSER, PGPASSWORD, SEED_ADMIN_PASS
npx tsx src/db/migrate.ts
```

3. Suba a API:

```bash
AUTH_SECRET="troque-por-um-segredo-longo" pnpm dev
# API em http://localhost:8082 (health: /health e /api/health)
```

## Testes

Com a API no ar:

```bash
node test-e2e.mjs   # 17 verificações ponta a ponta (login, porteiro, diárias, pagamentos, auditoria, permissões, rate limit)
```

## Deploy com Docker (VPS)

Na raiz do repositório:

```bash
cp .env.example .env          # defina AUTH_SECRET, POSTGRES_PASSWORD, CORS_ORIGINS
docker compose up -d --build  # postgres + api + frontend(nginx)
```

O nginx do frontend faz proxy de `/api/` para o serviço `api`, então o site e
a API compartilham o mesmo domínio — sem CORS em produção.

### Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `AUTH_SECRET` | ✅ | Segredo HMAC das sessões (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `POSTGRES_PASSWORD` | ✅ | Senha do banco no container |
| `CORS_ORIGINS` | — | Origens liberadas (padrão: `*`; em produção, liste a URL do site) |
| `SEED_ADMIN_USER` / `SEED_ADMIN_PASS` | ✅ | Credenciais do admin inicial — **defina no `.env`; não existe senha padrão no código** — troque após o primeiro acesso |

## Notas de segurança

- Senhas: PBKDF2-SHA256, 150.000 iterações, salt por usuário — o mesmo formato
  do cliente, então logins existentes continuam válidos.
- Sessão: token stateless assinado (HMAC-SHA256) com TTL de 12h.
- Login: bloqueio de 5 falhas por 15 minutos (conta tentativas com usuário
  inexistente também, evitando sonda de usernames).
- Auditoria: ações sensíveis (diárias, pagamentos, configurações) geram logs
  com usuário, ação e timestamp.
