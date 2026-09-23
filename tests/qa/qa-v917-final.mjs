// QA V9.17 FINAL — PBKDF2 com salt, troca de própria senha, code-splitting e cleanup.
import fs from "node:fs";
import assert from "node:assert/strict";

const R = (p) => fs.readFileSync(p, "utf8");
const types = R("client/src/types/index.ts");
const auth = R("client/src/contexts/auth/AuthContext.tsx");
const layout = R("client/src/components/layout/DashboardLayout.tsx");
const app = R("client/src/app/App.tsx");
const pkg = JSON.parse(R("package.json"));
let n = 0;
const ok = (name, cond) => { assert(cond, name); n++; console.log("PASS", name); };

// 1) PBKDF2 com salt
ok("hash PBKDF2 com salt", types.includes("crypto.getRandomValues") && types.includes('"PBKDF2"') && /150_000|150000/.test(types));
ok("formato versionado pbkdf2$", types.includes("pbkdf2$"));
ok("verificação multi-formato (pbkdf2/sha256/texto)", types.includes("export async function verifyPassword"));
ok("migração para pbkdf2 no login", auth.includes("!entry.pass.startsWith(\"pbkdf2$\")"));

// 2) Troca da própria senha
ok("changeOwnPassword no contexto", auth.includes("changeOwnPassword") && auth.includes("A senha atual está incorreta."));
ok("exige senha atual e mín 6 caracteres", auth.includes("verifyPassword(entry.pass, current.trim())") && auth.includes("pelo menos 6 caracteres"));
ok("audit da troca de senha", auth.includes('"Senha Alterada"'));
ok("botão na sidebar para qualquer perfil", layout.includes("Trocar minha senha") && layout.includes("openPwdDialog"));

// 3) Code-splitting
ok("páginas com lazy loading", app.includes("lazy(() => import(\"@/pages/operations/OperationsPage\")") && app.includes("Suspense"));
ok("fallback de carregamento", app.includes("PageLoading"));

// 4) Cleanup: dependências mínimas
const deps = Object.keys(pkg.dependencies);
ok("sem react-hook-form/zod/axios/express", ["react-hook-form", "zod", "axios", "express", "nanoid", "@hookform/resolvers"].every(d => !deps.includes(d)));
ok("radix mínimo (7 pacotes)", deps.filter(d => d.startsWith("@radix-ui/")).length === 7);
ok("sem vitest/plugin manus", !pkg.devDependencies.vitest && !pkg.devDependencies["vite-plugin-manus-runtime"]);
ok("build simplificado", pkg.scripts.build === "vite build");

console.log(`\nQA V9.17 FINAL: ${n} verificações aprovadas.`);
