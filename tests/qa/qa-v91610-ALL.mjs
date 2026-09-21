import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const root=process.cwd(); let P=0,F=0;
const ok=(n,c,d='')=>{if(c){P++;console.log('PASS',n)}else{F++;console.error('FAIL',n,d)}};
const R=p=>fs.readFileSync(path.join(root,p),'utf8');
const exists=p=>fs.existsSync(path.isAbsolute(p)?p:path.join(root,p));
const src=[]; function walk(d){for(const n of fs.readdirSync(d)){const p=path.join(d,n),s=fs.statSync(p);if(s.isDirectory())walk(p);else if(/\.(tsx?|css)$/.test(n))src.push(p)}} walk(path.join(root,'client/src'));
const all=src.map(f=>fs.readFileSync(f,'utf8')).join('\n');
const types=R('client/src/types/index.ts'),auth=R('client/src/contexts/auth/AuthContext.tsx'),dia=R('client/src/contexts/operations/DiariasContext.tsx'),ops=R('client/src/contexts/operations/OperationsContext.tsx'),page=R('client/src/pages/operations/OperationsPage.tsx'),users=R('client/src/pages/admin/UsuariosPage.tsx'),app=R('client/src/app/App.tsx'),layout=R('client/src/components/layout/DashboardLayout.tsx'),login=R('client/src/pages/auth/LoginPage.tsx'),css=R('client/src/app/index.css');

// FILE / PROJECT integrity
ok('package.json existe',exists('package.json')); ok('vite config existe',exists('vite.config.ts')); ok('index HTML existe',exists('client/index.html')); ok('manifest existe',exists('client/public/manifest.json')); ok('service worker existe',exists('client/public/sw.js'));
for(const f of [['App.tsx','client/src/app/App.tsx'],['main.tsx','client/src/app/main.tsx']]) ok(`entry ${f[0]}`,exists(f[1]));
for(const f of [['DashboardLayout.tsx','client/src/components/layout/DashboardLayout.tsx'],['Logo.tsx','client/src/components/branding/Logo.tsx'],['ErrorBoundary.tsx','client/src/components/feedback/ErrorBoundary.tsx']]) ok(`component ${f[0]}`,exists(f[1]));
for(const f of [['LoginPage.tsx','client/src/pages/auth/LoginPage.tsx'],['DashboardPage.tsx','client/src/pages/dashboard/DashboardPage.tsx'],['DiariasPage.tsx','client/src/pages/records/DiariasPage.tsx'],['CorrecoesPage.tsx','client/src/pages/records/CorrecoesPage.tsx'],['AuditoriaPage.tsx','client/src/pages/admin/AuditoriaPage.tsx'],['UsuariosPage.tsx','client/src/pages/admin/UsuariosPage.tsx'],['OperationsPage.tsx','client/src/pages/operations/OperationsPage.tsx'],['NotFound.tsx','client/src/pages/system/NotFound.tsx']]) ok(`page ${f[0]}`,exists(f[1]));
for(const f of [['AuthContext.tsx','client/src/contexts/auth/AuthContext.tsx'],['DiariasContext.tsx','client/src/contexts/operations/DiariasContext.tsx'],['OperationsContext.tsx','client/src/contexts/operations/OperationsContext.tsx'],['ThemeContext.tsx','client/src/contexts/theme/ThemeContext.tsx']]) ok(`context ${f[0]}`,exists(f[1]));

// Import targets local
for(const f of src.filter(x=>x.endsWith('.tsx')||x.endsWith('.ts'))){const t=fs.readFileSync(f,'utf8'); for(const m of t.matchAll(/from\s+["'](@\/[^"']+|\.\/[^"']+|\.\.\/[^"']+)["']/g)){let q=m[1],rel=q.startsWith('@/')?path.join(root,'client/src',q.slice(2)):path.resolve(path.dirname(f),q); const candidates=[rel,rel+'.ts',rel+'.tsx',rel+'.css',path.join(rel,'index.ts'),path.join(rel,'index.tsx')]; ok(`import local resolve ${path.relative(root,f)} -> ${q}`,candidates.some(exists));}}

// Permission model
const modules=['dashboard','central','gate','today','planning','calendar','workers','diaries','overtime','corrections','closing','payments','reports','tv','audit','users','settings'];
const actions=['view','create','edit','delete','approve','export'];
for(const m of modules) ok(`permission module ${m}`,types.includes(`{ id: "${m}"`));
for(const role of ['admin','gerente','financeiro','porteiro']) ok(`role ${role}`,new RegExp(`\\b${role}:`).test(types));
ok('only default admin credential', (types.match(/admin:\s*\{ pass:/g)||[]).length===1 && !/gerente:\s*\{ pass:/.test(types) && !/financeiro:\s*\{ pass:/.test(types) && !/porteiro:\s*\{ pass:/.test(types));
ok('admin all granular',types.includes('admin: ALL_GRANULAR_PERMISSIONS'));
ok('role-based default permissions',types.includes('DEFAULT_ROLE_PERMISSIONS'));
ok('permission expansion legacy',types.includes('LEGACY_TO_GRANULAR')&&types.includes('expandPermissions'));
ok('module action implies view',types.includes('hasAnyModuleAction'));

// All permission references used in source must be declared (granular or legacy)
const granular=new Set([...types.matchAll(/"([a-z]+:(?:view|create|edit|delete|approve|export))"/g)].map(m=>m[1]));
// Permissões montadas dinamicamente (módulo × ação em PERMISSION_MODULES) também são válidas, ex.: tv:view.
for(const m of types.matchAll(/\{ id: "([a-z]+)"[^}]*?actions: \[([^\]]*)\]/g)){for(const a of m[2].matchAll(/"([a-z]+)"/g))granular.add(`${m[1]}:${a[1]}`);}
const legacy=new Set([...types.matchAll(/\|\s*"([a-zA-Z]+)"/g)].map(m=>m[1]));
for(const m of all.matchAll(/(?:can|canAction)\([^\n]*?["']([a-z]+:(?:view|create|edit|delete|approve|export))["']/g)){const p=m[1]; ok(`permission ref declared ${p}`,granular.has(p));}

// Routes
const routes=['/','/login','/diarias','/correcoes','/auditoria','/usuarios','/central','/gate','/today','/planned','/calendar','/workers','/overtime','/closing','/payments','/reports','/tv','/settings'];
for(const r of routes) ok(`route ${r}`,app.includes(`path="${r}"`));
for(const [r,p] of Object.entries({'/diarias':'diaries:view','/correcoes':'corrections:view','/auditoria':'audit:view','/usuarios':'users:view','/central':'central:view','/gate':'gate:view','/today':'today:view','/planned':'planning:view','/calendar':'calendar:view','/workers':'workers:view','/overtime':'overtime:view','/closing':'closing:view','/payments':'payments:view','/reports':'reports:view','/tv':'reports:view','/settings':'settings:view'})) ok(`route ${r} guards ${p}`,app.includes(`requiredPermission="${p}"`));

// Auth/user management
for(const x of ['getStoredUsers','saveStoredUsers','addUser','updateUser','toggleUser','login','logout']) ok(`auth ${x}`,auth.includes(x));
ok('unknown login blocked',auth.includes('if (!entry) return { success: false'));
ok('wrong password blocked',auth.includes('if (!valid) return { success: false, message: "Senha incorreta'));
ok('inactive user blocked',/active === false|!entry\.user\.active/.test(auth));
ok('gmail validation',auth.includes('@gmail\\.com'));
ok('new user persisted via state + effect',auth.includes('setUsers((prev) => [...prev, { user: newUser, pass: hashed }])')&&auth.includes('useEffect(() => { saveStoredUsers(users); }, [users])'));
ok('self-admin protection',/cannot|próprio|administrador ativo/i.test(auth));
ok('old user cleanup marker',auth.includes('CLEAN_USERS_MARKER'));
for(const x of ['Aplicar padrão do cargo','Liberar tudo','Bloquear tudo','DEFAULT_ROLE_PERMISSIONS[role]','type="email"','minLength={6}']) ok(`user UI ${x}`,users.includes(x));
ok('quick login does not auto-fill password',login.includes('A senha nunca é preenchida automaticamente')&&login.includes('setPassword("")'));
ok('no legacy quick-login helper',!login.includes('fillQuickLogin'));

// Worker
for(const x of ['addWorker','registerWorkerFromGate','updateWorker','toggleWorker']) ok(`worker method ${x}`,ops.includes(x));
for(const x of ['name','cpf','phone','area','sector','job','daily','overtimeHourly','pix']) ok(`worker field ${x}`,new RegExp(`\\b${x}\\b`).test(ops));
ok('worker create guarded',ops.includes('canAction(user, "workers", "create")'));
ok('gate worker create guarded',ops.includes('canAction(user, "gate", "create")'));
ok('worker edit guarded',ops.includes('canAction(user, "workers", "edit")'));
ok('duplicate CPF blocked',ops.includes('Este CPF já está cadastrado.'));
ok('CPF normalized',ops.includes('replace(/\\D/g,""'));
ok('worker code generated',ops.includes('WC${String(n).padStart(4,"0")}'));
ok('gate registration returns worker',ops.includes('worker};'));
ok('gate flow asks to start',ops.includes('Agora você pode iniciar a diária'));
ok('Gate form has PIX',/pix:\s*["']{2}/.test(page)||page.includes('pix:""'));

// Daily lifecycle
for(const x of ['addRecord','confirmRecord','updateCorrection','deleteRecord','startDaily','registerExit']) ok(`daily method ${x}`,dia.includes(x));
ok('daily create guard',dia.includes('canAction(user, "diaries", "create")'));
ok('daily approve guard',dia.includes('canAction(user, "diaries", "approve")'));
ok('daily correction guard',dia.includes('canAction(user, "corrections", "edit")'));
ok('daily delete guard',dia.includes('canAction(user, "diaries", "delete")'));
ok('start daily gate guard',dia.includes('canAction(user, "gate", "create")'));
ok('exit gate edit guard',dia.includes('canAction(user, "gate", "edit")'));
ok('open daily duplicate guard',dia.includes('activeToday'));
ok('duplicate guard ignores finished dailies (nova diária após saída é permitida)',dia.includes('!r.exitAt'));
ok('entryAt stored',dia.includes('entryAt'));
ok('exitAt stored',dia.includes('exitAt'));
ok('presence inside/out',dia.includes('presence: "inside"')||dia.includes('presence: "out"'));
ok('overtime calculated on exit',dia.includes('overtimeMinutes')&&dia.includes('overtimeValue'));
ok('total recalculated after exit',dia.includes('totalValue: Number((current.dailyBaseSecondary + current.dailyExtraSecondary + overtimeValue)'));
ok('zero-value blocked',dia.includes('calculatedTotal <= 0'));
ok('NaN guarded',dia.includes('isNaN'));
ok('unique daily id',dia.includes('Date.now()')&&dia.includes('Math.random().toString(36)'));

// Portaria UI
for(const x of ['Controle de entrada e saída','INICIAR DIÁRIA','FINALIZAR DIÁRIA','Novo trabalhador','INICIAR NOVA DIÁRIA']) ok(`Portaria UI ${x}`,page.includes(x));
for(const x of ['w.name','w.cpf','w.phone','w.code','w.job']) ok(`Portaria search ${x}`,page.includes(x));

// Planning/calendar/settings
ok('planning create',ops.includes('planning", "create'));
ok('planning edit',ops.includes('planning", "edit'));
ok('holiday create',ops.includes('settings", "create'));
ok('holiday delete',ops.includes('settings", "delete'));
ok('settings edit',ops.includes('settings", "edit'));
for(const x of ['shiftStart','shiftEnd','overtimeStart','overtimeHourly','weekendMultiplier','holidayMultiplier']) ok(`settings field ${x}`,ops.includes(x));

// Payments
for(const x of ['addPayment','markPaymentPaid','cancelPayment']) ok(`payment method ${x}`,ops.includes(x));
ok('payment create permission',ops.includes('payments", "create'));
ok('payment approve permission',ops.includes('payments", "approve'));
ok('payment delete permission',ops.includes('payments", "delete'));
ok('payment positive amount',ops.includes('Number(data.amount)<=0'));
ok('payment duplicate record protection',ops.includes('recordIds.some(id=>data.recordIds.includes(id))'));
ok('paid only pending',ops.includes('target.status!=="pending"'));
ok('payment proof field',ops.includes('proof?: string'));
ok('payment method Pix',ops.includes('"Pix"'));

// Reports/audit/theme/sidebar
ok('CSV report export',page.includes('wc-diarias-relatorio.csv'));
ok('TV privacy text',page.includes('sem CPF, Pix ou valores individuais'));
ok('audit page route',app.includes('AuditoriaPage')&&app.includes('audit:view'));
ok('theme switching',R('client/src/contexts/theme/ThemeContext.tsx').includes('toggleTheme'));
ok('sidebar isolated scroll wrapper',layout.includes('sidebar-nav-scroll'));
ok('sidebar custom scrollbar CSS',css.includes('sidebar-custom-scrollbar'));
ok('sidebar custom scrollbar rendered',layout.includes('sidebar-custom-scrollbar-thumb')&&layout.includes('sidebarScroll.thumb'));
ok('sidebar drag',layout.includes('startSidebarDrag')&&layout.includes('onPointerDown={startSidebarDrag}'));
ok('menu permission today correct',layout.includes('allowed: can("today:view")'));
ok('menu permission calendar correct',layout.includes('allowed: can("calendar:view")'));
ok('menu permission closing correct',layout.includes('allowed: can("closing:view")'));
ok('worker PIX required in form',/required=\{k\s*===\s*["']pix["']\}/.test(page));
ok('payment blocked without PIX',ops.includes('Informe a chave PIX do trabalhador.'));
const squeeze=s=>String(s).replace(/\s+/g,'').replace(/['"]/g,'');
ok('closing excludes linked payments',squeeze(page).includes(squeeze('const linked = new Set(payments.filter(p => p.status !== "cancelled").flatMap(p => p.recordIds));')));
ok('edit CPF duplicate protected',ops.includes('Este CPF já está cadastrado para outro trabalhador.'));
ok('no sidebar scroll settings button',!layout.includes('Rolagem lateral')&&!layout.includes('toggleSidebarScroll'));

// Pure simulations of critical business rules
function total(b,e){const x=Number(b)||0,y=Number(e)||0,z=Number((x+y).toFixed(2)); if(z<=0) throw new Error('invalid'); return z;}
ok('math 100+20',total(100,20)===120); ok('math strings',total('100','20')===120); ok('math undefined+120',total(undefined,120)===120);
let rs=[{cpf:'123.456.789-01',date:'2026-09-17',shift:'diurno',status:'pendente',exitAt:null}];
const isDup=(cpf,date,shift)=>rs.some(r=>r.cpf.replace(/\D/g,'')===cpf.replace(/\D/g,'')&&r.date===date&&r.shift===shift&&r.status!=='cancelada');
ok('duplicate same date/shift',isDup('12345678901','2026-09-17','diurno'));
ok('different shift allowed',!isDup('12345678901','2026-09-17','noturno'));
ok('different date allowed',!isDup('12345678901','2026-09-18','diurno'));
let pays=[{status:'pending',recordIds:['R1']}];
ok('payment duplicate simulation',pays.some(p=>p.status!=='cancelled'&&p.recordIds.some(id=>['R1'].includes(id))));
ok('cancelled payment reusable',!([{status:'cancelled',recordIds:['R1']}].some(p=>p.status!=='cancelled'&&p.recordIds.some(id=>['R1'].includes(id)))));

console.log(`\nFINAL: ${P} PASS / ${F} FAIL`);
if(F)process.exit(1);
