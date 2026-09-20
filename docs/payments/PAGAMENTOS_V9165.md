# W&C Diárias V9.16.5 — Pagamentos

Fluxo implementado:
1. Diária confirmada entra em "pronta para pagamento".
2. O Financeiro agrupa automaticamente as diárias por trabalhador.
3. Um pagamento pode reunir várias diárias.
4. O sistema evita vincular uma mesma diária a dois pagamentos ativos.
5. Pagamento pode ser Pix, Dinheiro ou Outro.
6. Há vencimento, data de criação, confirmação, responsável e observação.
7. Pagamento pode ficar Pendente, Pago ou Cancelado.
8. WhatsApp usa o telefone cadastrado.
9. Ações de pagamento respeitam permissões granulares.
10. Ações importantes entram na auditoria.

Próxima evolução sugerida: comprovante real em arquivo, lote de pagamentos, conferência bancária e relatório/CSV específico de pagamentos.
