import fs from "fs";
const auth = fs.readFileSync("client/src/contexts/auth/AuthContext.tsx", "utf8");
const ops = fs.readFileSync("client/src/contexts/operations/OperationsContext.tsx", "utf8");
const page = fs.readFileSync("client/src/pages/operations/OperationsPage.tsx", "utf8");
const users = fs.readFileSync("client/src/pages/admin/UsuariosPage.tsx", "utf8");
function ok(name, cond){ if(!cond){ console.error("FAIL", name); process.exitCode=1; } else console.log("PASS", name); }
ok("Usuário personalizado preserva permissões salvas", auth.includes("data.permissions !== undefined ? data.permissions : entry.user.permissions"));
ok("Aprovar pagamento permite preparar o pagamento", ops.includes('!canAction(user, "payments", "create") && !canAction(user, "payments", "approve")'));
// Tolerante à formatação: remove espaços e normaliza aspas antes de comparar.
const squeeze=(s)=>s.replace(/\s+/g,"").replace(/["']/g,"'");
ok("Tela mostra preparar quando possui criar ou aprovar", squeeze(page).includes(squeeze("can('payments:create')||can('payments:approve')")));
ok("Confirmar pagamento usa payments:approve", squeeze(page).includes(squeeze("can('payments:approve')")));
ok("Permissão de pagamento tem rótulo claro", users.includes('module === "payments" && action === "approve"') && users.includes('Confirmar pagamento'));
if(!process.exitCode) console.log("QA pagamento/permissão: PASSOU");
