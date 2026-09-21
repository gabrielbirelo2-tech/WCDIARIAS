import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
const layout = fs.readFileSync(path.join(root,"client/src/components/layout/DashboardLayout.tsx"),"utf8");
const css = fs.readFileSync(path.join(root,"client/src/app/index.css"),"utf8");
const auth = fs.readFileSync(path.join(root,"client/src/contexts/auth/AuthContext.tsx"),"utf8");
const ops = fs.readFileSync(path.join(root,"client/src/pages/operations/OperationsPage.tsx"),"utf8");
const types = fs.readFileSync(path.join(root,"client/src/types/index.ts"),"utf8");
const checks = [
  ["Sidebar tem rolagem independente", layout.includes("sidebar-nav-scroll")],
  // v9.17: a rolagem personalizada virou barra fixa com arrastar (sem toggle/localStorage).
  ["Sidebar oferece rolagem personalizada", layout.includes("sidebar-custom-scrollbar")],
  ["Rolagem personalizada exclusiva da navegação", layout.includes("sidebar-nav-scroll") && css.includes(".sidebar-nav-scroll::-webkit-scrollbar")],
  ["CSS de scrollbar personalizada existe", css.includes("sidebar-scroll-custom") && css.includes("::-webkit-scrollbar")],
  ["Limpeza inicial de usuários antigos", auth.includes("wc_diarias_users_clean_v9169") && auth.includes("removeItem(\"wc_diarias_users_v9168\")")],
  // Tolerante à formatação (aspas simples/duplas, espaços do Prettier).
  ["Cadastro de trabalhador possui PIX", ops.replace(/[\s'\"]/g, "").includes("['pix','ChavePix']".replace(/[\s'\"]/g, ""))],
  ["Portaria inicia diária", ops.includes("INICIAR DIÁRIA")],
  ["Portaria finaliza diária", ops.includes("FINALIZAR DIÁRIA")],
  ["Perfis principais continuam definidos", types.includes('"admin" | "gerente" | "financeiro" | "porteiro"')],
];
let failed=0; for (const [name,ok] of checks) { console.log(`${ok?'PASS':'FAIL'} ${name}`); if(!ok) failed++; }
if (failed) process.exit(1);
console.log(`\nV9.16.9 QA: ${checks.length} checks OK`);
