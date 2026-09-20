# WC Diárias V9.16.2

Base: WC Diárias V9.16.1 corrigida.

Esta versão incorpora somente os módulos da linha V9.16 que estavam ausentes na base React atual, preservando Login, Dashboard, Diárias, Correções, Auditoria e Usuários.

## Módulos adicionados
- Central de Trabalho
- Portaria
- Quem está hoje
- Planejamento / Escala
- Calendário
- Trabalhadores
- Horas Extras
- Fechamento
- Pagamentos
- Relatórios
- Painel TV
- Configurações

## Correções preservadas
- Login sem autenticação automática
- Tipos `@/types` restaurados
- Regra de duplicidade
- Cálculo de `dailyBaseSecondary + dailyExtraSecondary`
- Permissões existentes
- Temas claro/escuro
- PWA existente

## Observação de execução
O projeto é React + TypeScript + Vite. Execute `pnpm install` e depois `pnpm dev` a partir da pasta que contém `package.json`.
