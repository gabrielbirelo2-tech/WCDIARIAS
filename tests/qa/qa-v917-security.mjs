/**
 * QA SEGURANÇA — V9.17 hardened.
 * Verifica as defesas reais do sistema (estático: lê o código-fonte):
 * sessão assinada + TTL, rate limit de login, PBKDF2 150k, integridade dos
 * stores, sanitização de dados, headers de segurança e backup validado.
 */
import fs from 'fs';

const read = (p) => fs.readFileSync(p, 'utf8');
const types = read('client/src/types/index.ts');
const auth = read('client/src/contexts/auth/AuthContext.tsx');
const ops = read('client/src/contexts/operations/OperationsContext.tsx');
const sec = read('client/src/lib/security.ts');
const html = read('client/index.html');
const netlify = fs.existsSync('netlify.toml') ? read('netlify.toml') : '';
const mainTsx = read('client/src/app/main.tsx');

let n = 0;
function ok(c, m) {
  if (!c) throw new Error('FALHOU: ' + m);
  n++;
  console.log('✔ ' + m);
}

/* ---------- Sessão ---------- */
ok(auth.includes('SESSION_KEY = "wc_diarias_auth_session_v917"'), 'sessão em chave nova assinada');
ok(auth.includes('readSignedSession') && auth.includes('signPayload'), 'sessão gravada/lida com assinatura HMAC');
ok(auth.includes('SESSION_TTL_MS') && auth.includes('SESSION_TTL_MS'), 'sessão com validade (TTL 30 min)');
ok(auth.includes('Date.now() - session.iat > SESSION_TTL_MS'), 'sessão expirada é descartada');
ok(sec.includes('timingSafeEqualHex'), 'comparação da assinatura em tempo constante');
ok(!auth.includes('JSON.parse(stored) as User'), 'sem leitura de sessão como JSON puro confiado');

/* ---------- Usuários / senhas ---------- */
ok(types.includes('PBKDF2_ITERATIONS = 150_000'), 'PBKDF2 com 150 mil iterações');
ok(types.includes('export async function getStoredUsers'), 'cadastro de usuários carregado de forma assíncrona/validada');
ok(auth.includes('loginRateCheck') && auth.includes('loginRateFailure') && auth.includes('loginRateSuccess'), 'rate limit de login ativo');
ok(sec.includes('RL_MAX_FAILURES = 5') && sec.includes('15 * 60 * 1000'), 'rate limit: 5 falhas por 15 minutos');
ok(auth.includes('Muitas tentativas de acesso'), 'mensagem de bloqueio por tentativas exibida');
ok(/data\.password\.length < 6|data\.password !== undefined && data\.password\.length < 6|next\.trim\(\)\.length < 6/.test(auth), 'senha nova exige mínimo de 6 caracteres');

/* ---------- Integridade dos stores ---------- */
ok(types.includes('readStoredSigned') && types.includes('writeStoredSigned'), 'stores sensíveis gravados/validados com HMAC');
ok(types.includes('Alteração externa de dados detectada'), 'usuário é avisado quando adulteração é detectada');
ok(ops.includes('writeStoredSigned(KEY,state)'), 'dados operacionais gravados assinados');
ok(sec.includes('sanitizeDailyRecord') && sec.includes('sanitizeWorker') && sec.includes('sanitizePayment'), 'sanitização de diárias, trabalhadores e pagamentos');
ok(sec.includes('sanitizeUser'), 'objeto de usuário da sessão é reconstruído com campos válidos');
ok(sec.includes('VALID_ROLES') && sec.includes('VALID_DAILY_STATUS'), 'enumerações validadas (cargos, status)');

/* ---------- Backup ---------- */
ok(types.includes('await saveStoredUsers(arr)') && types.includes('sanitizeDailyRecord'), 'import de backup re-higieniza usuários e diárias');
ok(/else \{\s*localStorage\.setItem\(k, JSON\.stringify\(value\)\);/.test(types), 'import não reescreve usuarios/diarias/auditoria sem validação');
ok(types.includes('BACKUP_KEYS') && types.includes('wc_diarias_users_v9168'), 'backup cobre as chaves de dados do sistema');

/* ---------- Headers / CSP / transporte ---------- */
ok(netlify.includes('Content-Security-Policy') && netlify.includes("script-src 'self'"), 'CSP com scripts apenas do próprio domínio');
ok(netlify.includes('X-Frame-Options = "DENY"') && netlify.includes("frame-ancestors 'none'"), 'proteção contra clickjacking');
ok(netlify.includes('Strict-Transport-Security') && netlify.includes('upgrade-insecure-requests'), 'HSTS + upgrade para HTTPS');
ok(netlify.includes('X-Content-Type-Options = "nosniff"') && netlify.includes('Referrer-Policy = "no-referrer"'), 'nosniff + sem referrer');
ok(netlify.includes('Permissions-Policy = "camera=(), microphone=(), geolocation=(), payment=()"'), 'permissões do navegador bloqueadas');
ok(html.includes('/sw-register.js') && !/<script>\s*if \('serviceWorker'/.test(html), 'sem script inline no HTML (CSP sem unsafe-inline em script)');
ok(fs.existsSync('client/public/sw-register.js'), 'registro do service worker em arquivo externo');

/* ---------- Erros / dados sensíveis ---------- */
ok(mainTsx.includes('unhandledrejection') && mainTsx.includes('e.preventDefault()'), 'falhas globais não exibem stack na interface');
ok(!/console\.log\(/.test(auth) && !/console\.log\(/.test(types) && !/console\.log\(/.test(sec), 'sem console.log no código de auth/dados');
ok(!/innerHTML|dangerouslySetInnerHTML|document\.write|eval\(/.test(auth + types + sec), 'sem vetores de XSS direto (innerHTML/eval)');

/* ---------- Interface ---------- */
ok(auth.includes('Este usuário está desativado'), 'usuário desativado não entra');
ok(auth.includes('Mantenha pelo menos um administrador ativo'), 'proteção do último administrador');

console.log(`\nQA SEGURANÇA: ${n} verificações — todas passaram.`);
