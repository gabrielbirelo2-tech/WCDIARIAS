import fs from "fs";
import path from "path";

const SRC_DIR = path.resolve(process.cwd(), "client/src");

function findFiles(dir, extensions) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(findFiles(fullPath, extensions));
    } else if (extensions.some(ext => file.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

const files = findFiles(SRC_DIR, [".tsx", ".ts", ".html"]);
const staticIdMap = {};
let hasDuplicate = false;

// Regex para capturar id="..." estático literal
const idRegex = /\bid=["']([^"']+)["']/g;

for (const file of files) {
  const content = fs.readFileSync(file, "utf8");
  let match;
  while ((match = idRegex.exec(content)) !== null) {
    const idValue = match[1];
    // Ignora expressões dinâmicas que foram stringificadas
    if (!staticIdMap[idValue]) {
      staticIdMap[idValue] = [];
    }
    staticIdMap[idValue].push(file.replace(SRC_DIR, ""));
  }
}

console.log("=== VERIFICAÇÃO DE IDS DUPLICADOS ===");
let duplicateCount = 0;
for (const [idValue, occurrences] of Object.entries(staticIdMap)) {
  if (occurrences.length > 1) {
    console.error(`❌ ID Duplicado encontrado: "${idValue}" em:`, occurrences);
    duplicateCount++;
    hasDuplicate = true;
  }
}

if (!hasDuplicate) {
  console.log("✅ Sucesso Absoluto: 0 IDs duplicados detectados.");
} else {
  console.log(`⚠️ Total de IDs duplicados: ${duplicateCount}`);
  process.exit(1);
}
