# QA V9.16.10 — Teste abrangente

Foram executados 364 checks estáticos/estruturais e simulações de regras de negócio.

## Resultado
- 364 PASS
- 0 FAIL
- ZIP íntegro com `unzip -t`

## Áreas verificadas
- Autenticação, logout e usuário inexistente
- Cadastro de usuários por Gmail
- Perfis Administrador, Gerente, Financeiro e Porteiro
- Permissões granulares por módulo/ação
- Rotas protegidas
- Cadastro, edição, ativação/inativação de trabalhadores
- CPF duplicado
- PIX obrigatório no cadastro do trabalhador
- Portaria: cadastro → início da diária → finalização
- Busca de trabalhador na Portaria
- Duplicidade de diária
- Cálculo de diária e proteção contra NaN/zero
- Hora extra no fechamento da diária
- Correções e aprovação
- Planejamento
- Calendário e feriados
- Fechamento
- Pagamentos, duplicidade de pagamento e cancelamento
- Relatórios CSV
- Painel TV
- Auditoria
- Tema claro/escuro
- Rolagem isolada da sidebar e barra personalizada

## Correções feitas durante o QA
1. Menu lateral agora usa a permissão granular correta para Quem está hoje, Calendário e Fechamento.
2. A barra personalizada da sidebar agora é realmente renderizada e arrastável dentro da área do menu.
3. PIX passou a ser obrigatório no cadastro/edição de trabalhador.
4. Preparação de pagamento sem PIX é bloqueada.
5. CPF duplicado durante edição de trabalhador é bloqueado.
6. Fechamento deixa de listar diárias já vinculadas a pagamento não cancelado.

## Limitação
O `npm run check`/build completo não pôde ser executado neste ambiente porque o ZIP não contém `node_modules` e a instalação das dependências excedeu o tempo disponível. Os 364 checks acima são testes estruturais e de regras; eles não substituem um teste visual/interativo real no navegador.
