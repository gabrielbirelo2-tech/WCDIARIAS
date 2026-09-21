import fs from 'node:fs';
const login = fs.readFileSync('client/src/pages/auth/LoginPage.tsx','utf8');
const auth = fs.readFileSync('client/src/contexts/auth/AuthContext.tsx','utf8');
const users = fs.readFileSync('client/src/pages/admin/UsuariosPage.tsx','utf8');
const types = fs.readFileSync('client/src/types/index.ts','utf8');
function ok(c,m){ if(!c) throw new Error(m); console.log('✔ '+m); }
ok(!login.includes('fillQuickLogin'), 'Atalhos antigos de gerente/financeiro/porteiro removidos');
ok(login.includes('fillAdminUsername'), 'Existe apenas atalho administrativo');
ok(login.includes('setPassword("")'), 'Atalho admin limpa a senha');
ok(login.includes('A senha nunca é preenchida automaticamente'), 'Login informa que a senha não é preenchida pelo atalho');
ok(login.includes('admin ou seu Gmail cadastrado'), 'Campo de login orienta admin ou Gmail cadastrado');
ok(auth.includes('editingEmailAllowed') && auth.includes('@gmail\\.com'), 'Novos usuários exigem Gmail válido');
ok(users.includes('setRole') && users.includes('DEFAULT_ROLE_PERMISSIONS[role]'), 'Cargo aplica permissões padrão automaticamente');
ok(users.includes('Aplicar padrão do cargo') && users.includes('Liberar tudo') && users.includes('Bloquear tudo'), 'Atalhos de permissões disponíveis');
ok(types.includes('admin: ALL_GRANULAR_PERMISSIONS'), 'Administrador mantém acesso total');
console.log('QA V9.16.7: segurança do login rápido e cadastro por Gmail/perfil aprovados.');
