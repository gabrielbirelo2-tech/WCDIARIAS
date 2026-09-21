import fs from 'node:fs';
import path from 'node:path';
const required = [
  'client/src/contexts/operations/OperationsContext.tsx',
  'client/src/pages/operations/OperationsPage.tsx',
  'client/src/types/index.ts',
  'client/src/app/App.tsx',
  'client/src/components/layout/DashboardLayout.tsx'
];
for (const f of required) if (!fs.existsSync(f)) throw new Error(`Arquivo ausente: ${f}`);
const app=fs.readFileSync('client/src/app/App.tsx','utf8');
const modules=['central','gate','today','planned','calendar','workers','overtime','closing','payments','reports','tv','settings'];
for(const m of modules){ if(!app.includes(`path="/${m}"`)) throw new Error(`Rota ausente: ${m}`); }
const layout=fs.readFileSync('client/src/components/layout/DashboardLayout.tsx','utf8');
for(const m of modules){ if(!layout.includes(`href: "/${m}"`)) throw new Error(`Menu ausente: ${m}`); }
const files=[];
function walk(d){for(const n of fs.readdirSync(d)){const f=path.join(d,n),s=fs.statSync(f);if(s.isDirectory())walk(f);else if(/\.(ts|tsx)$/.test(f))files.push(f)}}
walk('client/src');
console.log(`Arquivos TS/TSX verificados: ${files.length}`);
console.log('Módulos V9.16 adicionados: '+modules.join(', '));
console.log('OK');
