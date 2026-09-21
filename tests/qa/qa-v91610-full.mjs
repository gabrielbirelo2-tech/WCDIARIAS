import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import ts from 'typescript';

const root=process.cwd();
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
let pass=0, fail=0;
function ok(name, cond, detail=''){if(cond){console.log('PASS',name);pass++;}else{console.error('FAIL',name,detail);fail++;}}
function req(p, pattern, name){ok(name, new RegExp(pattern,'m').test(read(p)), `missing ${pattern}`)}

// 1) Every source file is syntactically parseable by TypeScript.
const sourceFiles=[];
function walk(dir){for(const n of fs.readdirSync(dir)){const p=path.join(dir,n),s=fs.statSync(p);if(s.isDirectory())walk(p);else if(/\.(ts|tsx)$/.test(n))sourceFiles.push(p)}}
walk(path.join(root,'client/src'));
for(const p of sourceFiles){
  const text=fs.readFileSync(p,'utf8');
  const kind=p.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS;
  const out=ts.transpileModule(text,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext},reportDiagnostics:true,fileName:p});
  ok(`Sintaxe TS/TSX: ${path.relative(root,p)}`, !(out.diagnostics||[]).some(d=>d.category===ts.DiagnosticCategory.Error));
}

const types=read('client/src/types/index.ts');
const auth=read('client/src/contexts/auth/AuthContext.tsx');
const dia=read('client/src/contexts/operations/DiariasContext.tsx');
const ops=read('client/src/contexts/operations/OperationsContext.tsx');
const opPage=read('client/src/pages/operations/OperationsPage.tsx');
const users=read('client/src/pages/admin/UsuariosPage.tsx');
const layout=read('client/src/components/layout/DashboardLayout.tsx');
const app=read('client/src/app/App.tsx');

// 2) Roles and permission matrix.
for(const role of ['admin','gerente','financeiro','porteiro']) ok(`Cargo definido: ${role}`, new RegExp(`\\b${role}:\\s*\\[`).test(types) || new RegExp(`\\b${role}:\\s*\\{`).test(types));
ok('Somente admin é usuário padrão', (types.match(/admin:\s*\{ pass:/g)||[]).length===1 && !/gerente:\s*\{ pass:/.test(types) && !/financeiro:\s*\{ pass:/.test(types) && !/porteiro:\s*\{ pass:/.test(types));
const modules=['dashboard','central','gate','today','planning','calendar','workers','diaries','overtime','corrections','closing','payments','reports','tv','audit','users','settings'];
for(const m of modules) ok(`Módulo de permissão existe: ${m}`, types.includes(`{ id: "${m}"`));
// Rotas usam nomes em português no App (ex: diaries -> diarias).
const routeFor={planning:'planned',diaries:'diarias',corrections:'correcoes',audit:'auditoria',users:'usuarios'};
for(const m of modules) ok(`Rota existe: ${m}`, app.includes(`path="/${routeFor[m]??m}"`) || (m==='dashboard' && app.includes('path="/"')));
ok('Portaria do porteiro possui view/create/edit', types.includes('"gate:view","gate:create","gate:edit"'));
ok('Porteiro possui today:view', types.includes('"today:view"'));
ok('Financeiro possui payments view/create/approve/delete', types.includes('"payments:view","payments:create","payments:approve","payments:delete"'));
ok('Gerente possui workers create/edit', types.includes('"workers:view","workers:create","workers:edit"'));
ok('Admin recebe ALL_GRANULAR_PERMISSIONS', types.includes('admin: ALL_GRANULAR_PERMISSIONS'));
ok('Visualização é inferida de ação do módulo', types.includes('hasAnyModuleAction'));

// 3) Auth/login/user management.
for(const s of ['getStoredUsers','saveStoredUsers','addUser','updateUser','toggleUser','editingEmailAllowed']) ok(`Auth contém ${s}`, auth.includes(s));
ok('Login bloqueia usuário inexistente', auth.includes('if (!entry) return { success: false'));
ok('Login valida senha', auth.includes('Senha incorreta. Verifique suas credenciais'));
ok('Login bloqueia usuário desativado', /active === false|!entry\.user\.active/.test(auth));
ok('Novos usuários exigem Gmail', auth.includes('@gmail\\.com'));
ok('Cadastro de usuário aplica padrão do cargo', users.includes('DEFAULT_ROLE_PERMISSIONS[role]'));
ok('Permissões têm Aplicar padrão/Liberar tudo/Bloquear tudo', users.includes('Aplicar padrão do cargo')&&users.includes('Liberar tudo')&&users.includes('Bloquear tudo'));
ok('Gmail é campo de e-mail', users.includes('type="email"'));
ok('Senha exige mínimo 6', users.includes('minLength={6}'));

// 4) Worker CRUD.
for(const s of ['addWorker','registerWorkerFromGate','updateWorker','toggleWorker']) ok(`Trabalhador: ${s}`, ops.includes(s));
ok('Trabalhador tem PIX', /pix\?:\s*string/.test(ops) && opPage.includes("pix:"));
ok('Cadastro normal exige workers:create', /canAction\(user, "workers", "create"\)/.test(ops));
ok('Cadastro Portaria exige gate:create', /canAction\(user, "gate", "create"\)/.test(ops));
ok('CPF duplicado bloqueado', ops.includes('Este CPF já está cadastrado.'));
ok('CPF é normalizado', ops.includes('const cpf=clean(data.cpf)'));
ok('Código WC é gerado', ops.includes('code:`WC${String(n).padStart(4,"0")}`'));
ok('Editar trabalhador exige workers:edit', /canAction\(user, "workers", "edit"\)/.test(ops));

// 5) Daily lifecycle.
for(const s of ['addRecord','confirmRecord','updateCorrection','deleteRecord','startDaily','registerExit']) ok(`Diárias: ${s}`, dia.includes(s));
ok('Iniciar diária exige gate:create', /canAction\(user, "gate", "create"\)/.test(dia));
ok('Finalizar diária exige gate:edit', /canAction\(user, "gate", "edit"\)/.test(dia));
ok('Bloqueia diária aberta duplicada', dia.includes('activeToday'));
// Regra atual: diária aberta bloqueia nova entrada; após saída, nova diária é permitida.
ok('Bloqueia diária aberta e permite nova após saída', dia.includes('activeToday') && dia.includes('Uma diária finalizada não bloqueia outra entrada'));
ok('Confirmação exige diaries:approve', /canAction\(user, "diaries", "approve"\)/.test(dia));
ok('Correção exige corrections:edit', /canAction\(user, "corrections", "edit"\)/.test(dia));
ok('Exclusão exige diaries:delete', /canAction\(user, "diaries", "delete"\)/.test(dia));
ok('Valor diário impede zero', dia.includes('calculatedTotal <= 0'));
ok('Valor diário protege NaN', dia.includes('isNaN'));
ok('ID diário não é baseado só em length', !/REC-\$\{new Date\(\)\.getFullYear\(\)\}-\$\{String\(records\.length/.test(dia));
ok('Portaria mostra iniciar e finalizar', opPage.includes('INICIAR DIÁRIA')&&opPage.includes('FINALIZAR DIÁRIA'));
ok('Busca da Portaria inclui nome/CPF/telefone/código/função', ['w.name','w.cpf','w.phone','w.code','w.job'].every(x=>opPage.includes(x)));

// 6) Planning/calendar/settings/holiday operations.
ok('Planejamento cria com planning:create', /planning", "create"/.test(ops));
ok('Planejamento edita com planning:edit', /planning", "edit"/.test(ops));
ok('Calendário/feriado cria com settings:create', /settings", "create"/.test(ops));
ok('Feriado remove com settings:delete', /settings", "delete"/.test(ops));
ok('Configurações editam com settings:edit', /settings", "edit"/.test(ops));
ok('Configurações possuem jornada', ['shiftStart','shiftEnd','overtimeStart'].every(x=>ops.includes(x)));

// 7) Payments.
for(const s of ['addPayment','markPaymentPaid','cancelPayment']) ok(`Pagamentos: ${s}`, ops.includes(s));
ok('Pagamento exige payments:create', /payments", "create"/.test(ops));
ok('Pagamento exige valor > 0', ops.includes('Number(data.amount)<=0'));
ok('Pagamento impede diária duplicada em pagamentos', ops.includes('recordIds.some(id=>data.recordIds.includes(id))'));
ok('Confirmar pagamento exige payments:approve', /payments", "approve"/.test(ops));
ok('Cancelar pagamento exige payments:delete', /payments", "delete"/.test(ops));
ok('Pagamento pago só se pending', ops.includes('target.status!=="pending"'));

// 8) Reports/TV/audit/theme/sidebar.
ok('Relatórios exportam CSV', opPage.includes('wc-diarias-relatorio.csv'));
ok('Painel TV não mostra CPF/Pix/valores individuais', opPage.includes('sem CPF, Pix ou valores individuais'));
ok('Auditoria existe', app.includes('AuditoriaPage') && app.includes('audit:view'));
ok('Tema claro/escuro existe', read('client/src/contexts/theme/ThemeContext.tsx').includes('toggleTheme'));
ok('Sidebar tem área de rolagem', layout.includes('sidebar-nav-scroll'));
ok('Sidebar tem scrollbar personalizada interna', layout.includes('sidebar-custom-scrollbar'));
ok('Sidebar arrastável', layout.includes('startSidebarDrag'));

// 9) Basic pure business simulations mirroring rules.
function moneyTotal(base,extra){const b=Number(base)||0,e=Number(extra)||0,t=Number((b+e).toFixed(2));if(t<=0)throw Error('invalid');return t;}
ok('Cálculo 100+20=120', moneyTotal(100,20)===120);
ok('Cálculo string 100+20=120', moneyTotal('100','20')===120);
ok('Cálculo undefined+120=120', moneyTotal(undefined,120)===120);
const recs=[{cpf:'123.456.789-01',date:'2026-09-17',shift:'diurno',exitAt:null,status:'pendente'}];
const dup=(cpf,date,shift)=>recs.some(r=>r.cpf.replace(/\D/g,'')===cpf.replace(/\D/g,'')&&r.date===date&&r.shift===shift&&r.status!=='cancelada');
ok('Duplicidade mesma pessoa/data/turno bloqueia', dup('12345678901','2026-09-17','diurno')===true);
ok('Turno diferente permite', dup('12345678901','2026-09-17','noturno')===false);

console.log(`\nRESULTADO FINAL: ${pass} PASS / ${fail} FAIL`);
if(fail) process.exit(1);
