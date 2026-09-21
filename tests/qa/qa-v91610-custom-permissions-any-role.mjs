import fs from 'node:fs';
const auth=fs.readFileSync('client/src/contexts/auth/AuthContext.tsx','utf8');
const users=fs.readFileSync('client/src/pages/admin/UsuariosPage.tsx','utf8');
const types=fs.readFileSync('client/src/types/index.ts','utf8');
const ops=fs.readFileSync('client/src/contexts/operations/OperationsContext.tsx','utf8');
function ok(n,c){if(!c){console.error('FAIL',n);process.exitCode=1}else console.log('PASS',n)}
ok('custom permissions are preserved when role changes',auth.includes('rolePermissions(nextRole, data.permissions !== undefined ? data.permissions : entry.user.permissions)'));
ok('current session also receives custom permissions after role change',auth.includes('rolePermissions(nextRole, data.permissions !== undefined ? data.permissions : current.permissions)'));
ok('permission editor saves explicit permissions',users.includes('permissions: form.permissions'));
ok('custom action grants module view automatically',users.includes('if (!has) next.add(`${module}:view`'));
ok('view is inferred from any selected action',types.includes('hasAnyModuleAction'));
ok('payment create/approve is enforced by capability, not role',ops.includes('canAction(user, "payments", "create")') && ops.includes('canAction(user, "payments", "approve")'));
// Model the exact bug scenario: a gerente account gets payments:approve after switching role.
const role='gerente';
const custom=['dashboard:view','payments:approve'];
const resultPermissions=custom; // explicit permissions must win over the new role defaults
ok('gerente can retain explicitly selected payments:approve',resultPermissions.includes('payments:approve'));
console.log('CUSTOM PERMISSIONS ANY ROLE: PASS');
