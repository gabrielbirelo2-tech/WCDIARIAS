# QA — W&C Diárias V9.16.10 (melhorias de estabilidade)

## Alterações realizadas
- Corrigida a data "de hoje" para usar o calendário local do navegador (evita diferença de dia causada por UTC).
- Corrigida a data de vencimento dos pagamentos para usar a data local.
- Corrigida a permissão do Painel TV: menu e rota usam `tv:view` em vez de `reports:view`.
- Removida a duplicidade de aviso de sucesso após cadastro rápido na Portaria.
- O botão de preparo de pagamento fica bloqueado quando o trabalhador não possui PIX cadastrado, evitando uma ação que inevitavelmente falharia.
- Mantida a exibição da chave PIX e o botão Copiar PIX no pagamento.
- Confirmação de pagamento agora pede confirmação antes de marcar como pago.
- Texto de pagamento foi ajustado para descrever o fluxo já existente, sem anunciar novas funcionalidades.

## Verificações estáticas
- Estrutura de pastas preservada.
- Referências de `/tv` revisadas.
- Nenhum uso restante de `reports:view` para o Painel TV.
- Nenhum uso de `toISOString().slice(0,10)` no código da aplicação.
- ZIP validado com `unzip -t`.

## Limitação
O ambiente de execução não possui `node_modules` e a instalação via `npx` excedeu o tempo disponível. Portanto, não foi declarado build/execução completa do navegador como teste concluído.
