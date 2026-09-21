# W&C Diárias — Estrutura do Projeto

A estrutura foi organizada para facilitar a manutenção sem mudar as rotas ou a lógica do sistema.

## Aplicação

- `client/src/pages/auth/` — login e autenticação visual
- `client/src/pages/dashboard/` — dashboard/início
- `client/src/pages/operations/` — portaria, central, trabalhadores, pagamentos, planejamento etc.
- `client/src/pages/records/` — diárias e correções
- `client/src/pages/admin/` — usuários/permissões e auditoria
- `client/src/pages/system/` — páginas de sistema/not-found
- `client/src/components/` — componentes reutilizáveis e layout
- `client/src/contexts/` — autenticação, diárias, operações e tema
- `client/src/types/` — tipos, permissões e regras compartilhadas
- `client/public/` — logos, ícones, manifest e arquivos públicos

## Testes e documentação

- `tests/qa/` — scripts de QA
- `tests/results/` — resultados dos testes
- `docs/` — documentação e relatórios

## Deploy

Para o Netlify, o projeto continua usando `netlify.toml` e `client` como aplicação Vite. A organização das pastas não muda as URLs do sistema.
