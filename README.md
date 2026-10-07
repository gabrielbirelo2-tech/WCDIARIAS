# WC Diárias — W&C Alimentos

Sistema de gestão de diárias operacionais: cadastro na portaria, controle de entrada/saída,
cálculo automático de hora extra, confirmação de diárias, fechamento e pagamentos — com
permissões por perfil e auditoria completa.

> 📘 **Para o cliente:** guia de entrega e uso em
> [`docs/guia-do-cliente.md`](docs/guia-do-cliente.md) — versão imprimível em
> [`docs/guia-do-cliente.html`](docs/guia-do-cliente.html) (abrir → `Ctrl+P` → Salvar como PDF).

## Stack

React 19 + TypeScript + Vite + Tailwind CSS 4 + Radix UI (shadcn). Dados no `localStorage`
do navegador (sem servidor). PWA instalável com suporte offline.

## ⚠️ Dados locais e backup

Os dados (trabalhadores, diárias, pagamentos, usuários) ficam salvos **no navegador do
computador onde o sistema é usado**. Dois computadores não compartilham os mesmos dados.

Por isso:

- **Exporte o backup regularmente** em *Configurações → Backup dos dados* (arquivo JSON).
- Guarde o arquivo fora do computador (pendrive ou nuvem).
- Para trocar de computador ou restaurar após uma limpeza do navegador, use
  *Restaurar backup*.
- As senhas são armazenadas com **PBKDF2 (100 mil iterações + salt individual)** — nunca em texto puro.

## Desenvolvimento

```bash
pnpm install        # instalar dependências
pnpm dev            # servidor de desenvolvimento (http://localhost:5173)
pnpm check          # typecheck (tsc --noEmit)
pnpm qa             # testes QA (tests/qa)
pnpm build:netlify  # build de produção para o Netlify (dist/public)
```

Login do administrador: definido no `.env` do servidor (`SEED_ADMIN_PASS`) — não existe senha padrão publicada. Troque-a após o primeiro acesso.

## Release (pacote para deploy manual)

```bash
pnpm release V9.16.14   # gera WC_Diarias_V9.16.14_NETLIFY.zip na raiz
```

## Deploy na VPS (servidor próprio)

Guia passo a passo, em linguagem simples, para colocar o sistema completo
(site + servidor + banco) em uma VPS com Docker:

[docs/deploy/VPS_DEPLOY.md](docs/deploy/VPS_DEPLOY.md).

## Deploy automático (Netlify + GitHub)

O repositório já está configurado para deploy contínuo via `netlify.toml`:

1. Em app.netlify.com: **Add new site → Import an existing project → GitHub → WCDIARIAS**.
2. Nada a preencher: build `pnpm build:netlify`, pasta `dist/public`, Node 22.
3. A cada `git push` em `main`, o Netlify builda e publica sozinho.

O `_redirects` (gerado para o build) garante que rotas como `/diarias` funcionem ao
recarregar a página.

## Segurança

- Senhas com hash SHA-256; migração automática de usuários antigos no primeiro login.
- Sessão expira por inatividade (30 min) — importante em PCs compartilhados como a portaria.
- Permissões granulares por módulo e ação; toda ação sensível registra auditoria.
