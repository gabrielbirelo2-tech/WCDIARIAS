# WC Diárias V9.16.4 — Usuários, permissões e administrador

- Administrador (`admin`) tem acesso total automaticamente a todos os módulos e ações.
- Matriz granular: Visualizar, Cadastrar, Editar, Excluir, Aprovar e Exportar.
- Permissões antigas salvas no localStorage são expandidas para o novo modelo.
- Cadastro/edição de usuários exige a ação correspondente no módulo Usuários.
- Cadastro, confirmação, correção, exclusão de diárias e saída da portaria verificam ações granulares.
- Trabalhadores, planejamento, pagamentos e configurações verificam ações granulares.
- Senhas não são exibidas na lista.
- O último administrador ativo não pode ser removido/rebaixado e o próprio usuário não pode se desativar.
- Login demo: `admin` (senha definida no `.env` do servidor — sem padrão publicada).
