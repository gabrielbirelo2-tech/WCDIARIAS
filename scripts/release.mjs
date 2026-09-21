// Gera o pacote .zip para deploy manual no Netlify, a partir de dist/public.
// Uso:  pnpm release            (nome automático com data/hora)
//       pnpm release V9.16.14   (nome com rótulo da versão)
// O build roda antes automaticamente (ver script "release" no package.json).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const dist = path.join(root, "dist", "public");
const outDir = path.join(root, "scripts", "release");

if (!existsSync(dist)) {
  console.error("dist/public não existe — rode o build primeiro (pnpm build:netlify).");
  process.exit(1);
}

const label = process.argv[2] ? process.argv[2].replace(/^V/i, "V") : null;
const now = new Date();
const stamp = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}`;
const name = label ? `WC_Diarias_${label}_NETLIFY.zip` : `WC_Diarias_${stamp}_NETLIFY.zip`;

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// Copia o conteúdo de dist/public para uma pasta limpa (sem lixo de build nem arquivos ocultos).
const stage = (src, dest) => {
  for (const entry of readdirSync(src)) {
    if (entry.startsWith(".")) continue;
    const s = path.join(src, entry);
    const d = path.join(dest, entry);
    if (statSync(s).isDirectory()) {
      mkdirSync(d, { recursive: true });
      stage(s, d);
    } else {
      execFileSync("cp", [s, d]);
    }
  }
};
stage(dist, outDir);

// tar.exe do Windows (bsdtar) cria zip com barras "/" — compatível com Linux do Netlify.
// O zip final vai para a raiz do projeto, junto dos releases anteriores.
const tar = path.join(process.env.SYSTEMROOT || "C:\\Windows", "System32", "tar.exe");
const outZip = path.join(root, name);
execFileSync(tar, ["-caf", outZip, "--", "."], { cwd: outDir });
rmSync(outDir, { recursive: true, force: true });

const kb = Math.round(statSync(outZip).size / 1024);
console.log(`\n✅ Pacote gerado: ${name} (${kb} KB) na raiz do projeto`);
console.log("   Para publicar: app.netlify.com → Add new site → Deploy manually → arraste o zip.\n");
