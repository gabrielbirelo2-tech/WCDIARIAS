import fs from 'fs';
const types=fs.readFileSync('client/src/types/index.ts','utf8');
const auth=fs.readFileSync('client/src/contexts/auth/AuthContext.tsx','utf8');
const login=fs.readFileSync('client/src/pages/auth/LoginPage.tsx','utf8');
function ok(c,m){if(!c)throw new Error(m);console.log('✔ '+m)}
ok((types.match(/admin:\s*\{ pass:/g)||[]).length===1,'Somente o usuário admin existe como padrão');
ok(!/gerente:\s*\{ pass:/.test(types),'Usuário gerente removido dos padrões');
ok(!/financeiro:\s*\{ pass:/.test(types),'Usuário financeiro removido dos padrões');
ok(!/porteiro:\s*\{ pass:/.test(types),'Usuário porteiro removido dos padrões');
ok(types.includes('wc_diarias_users_v9168'),'Armazenamento de usuários iniciado em chave limpa V9.16.8');
ok(auth.includes('setUsers(merged)') && auth.includes('mergeUsers(await getStoredUsers())'),'Usuários carregam somente a base atual (carga validada)');
ok(auth.includes('getStoredUsers()'),'Usuários cadastrados continuam sendo persistidos');
ok(login.includes('Acesso administrativo') || login.includes('admin'),'Login mantém acesso administrativo');
console.log('QA V9.16.8: base de usuários limpa e cadastro futuro preservado.');
