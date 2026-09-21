import fs from 'fs';
const types = fs.readFileSync('client/src/types/index.ts','utf8');
const layout = fs.readFileSync('client/src/components/layout/DashboardLayout.tsx','utf8');
const users = fs.readFileSync('client/src/pages/admin/UsuariosPage.tsx','utf8');
const auth = fs.readFileSync('client/src/contexts/auth/AuthContext.tsx','utf8');
function ok(name, cond){ if(!cond){console.error('FAIL',name); process.exitCode=1;} else console.log('PASS',name); }
ok('Visualização é inferida quando existe outra ação do módulo', types.includes('hasAnyModuleAction'));
ok('Menu usa permissões granulares de visualização', layout.includes('allowed: can("gate:view")') && layout.includes('allowed: can("workers:view")'));
ok('Cadastrar/editar/etc. força visualização do módulo', users.includes('if (!has) next.add(`${module}:view`'));
ok('Gmail continua obrigatório', auth.includes('editingEmailAllowed(username)'));
ok('Porteiro mantém gate:view/create/edit', types.includes('porteiro:') && types.includes('"gate:view","gate:create","gate:edit"'));
if(!process.exitCode) console.log('QA V9.16.10 permissões: PASSOU');
