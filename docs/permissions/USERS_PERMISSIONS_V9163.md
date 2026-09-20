# WC Diárias V9.16.3 — Usuários & Permissões

## Implementado
- Usuários persistidos no localStorage com contas padrão preservadas.
- Criação, edição, ativação e desativação de usuários.
- Perfis Administrador, Supervisor e Operador.
- Permissões granulares por módulo e ação.
- Personalização individual das permissões.
- Bloqueio para desativar o próprio usuário.
- Bloqueio para desativar o último administrador ativo.
- Troca de senha na edição.
- Senhas não são exibidas na tela de usuários.
- Login usa usuários ativos e não inicia sessão automaticamente.
- Rotas protegidas também verificam a permissão exigida.
- Menu lateral usa permissões granulares.
- Ações de trabalhadores, planejamento, pagamentos e configurações validam permissões.
- Auditoria registra criação, alteração, ativação/desativação e login/logout.

## Observação
A autenticação continua sendo local ao navegador (localStorage), portanto esta versão é apropriada para protótipo/aplicação local. Para produção multiusuário, deve existir backend com autenticação e armazenamento seguro de credenciais.
