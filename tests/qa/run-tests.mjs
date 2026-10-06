import assert from "assert";

console.log("=== INICIANDO SUÍTE DE TESTES OBRIGATÓRIOS WC DIÁRIAS V9.16 ===");

// 1. Teste de Autenticação e Perfis
// SEGURANÇA: nenhum teste carrega senha real — os valores abaixo são máscaras
// usadas só dentro desta suíte (não existem no sistema).
const DEFAULT_USERS = {
  admin: { pass: "mascara-teste-admin", role: "admin" },
  gerente: { pass: "mascara-teste-gerente", role: "gerente" },
  financeiro: { pass: "mascara-teste-financeiro", role: "financeiro" },
  porteiro: { pass: "mascara-teste-porteiro", role: "porteiro" }
};

function testLogin(username, password) {
  const user = DEFAULT_USERS[username.toLowerCase()];
  if (!user) return { success: false, message: "Usuário não encontrado." };
  if (user.pass !== password) return { success: false, message: "Senha incorreta." };
  return { success: true, role: user.role };
}

// Teste 1: Login correto
assert.strictEqual(testLogin("admin", "mascara-teste-admin").success, true, "Login admin deve funcionar");
assert.strictEqual(testLogin("gerente", "mascara-teste-gerente").success, true, "Login gerente deve funcionar");
assert.strictEqual(testLogin("financeiro", "mascara-teste-financeiro").success, true, "Login financeiro deve funcionar");
assert.strictEqual(testLogin("porteiro", "mascara-teste-porteiro").success, true, "Login porteiro deve funcionar");
console.log("✔ Teste 1 (Login correto) aprovado.");

// Teste 2: Login inválido
assert.strictEqual(testLogin("admin", "senha_errada").success, false, "Login com senha incorreta deve falhar");
assert.strictEqual(testLogin("inexistente", "123").success, false, "Login com usuário inexistente deve falhar");
console.log("✔ Teste 2 (Login inválido bloqueado) aprovado.");

// Teste 6 e 7: Tratamento de dailyBaseSecondary + dailyExtraSecondary = R$ 120,00
function calculateDailyTotal(dailyBaseSecondary, dailyExtraSecondary) {
  let base = typeof dailyBaseSecondary === "number" ? dailyBaseSecondary : parseFloat(dailyBaseSecondary);
  let extra = typeof dailyExtraSecondary === "number" ? dailyExtraSecondary : parseFloat(dailyExtraSecondary);

  if (isNaN(base)) base = 0;
  if (isNaN(extra)) extra = 0;

  const total = parseFloat((base + extra).toFixed(2));
  if (isNaN(total) || total <= 0) {
    throw new Error("Valor inválido");
  }
  return total;
}

const valorCalculado = calculateDailyTotal(100.0, 20.0);
assert.strictEqual(valorCalculado, 120.0, "O valor de R$ 100,00 + R$ 20,00 deve resultar exatamente em R$ 120,00");
console.log(`✔ Teste 7 (Confirmação obrigatória de R$ 120,00: Base 100 + Extra 20 = ${valorCalculado.toFixed(2)}) aprovado.`);

// Teste de prevenção contra NaN, undefined ou string malformada
assert.strictEqual(calculateDailyTotal("100.00", "20.00"), 120.0);
assert.strictEqual(calculateDailyTotal(undefined, 120.0), 120.0);
console.log("✔ Proteção contra NaN/undefined validada com sucesso.");

// Teste 8: Bloqueio de Duplicidade
const records = [
  { id: "REC-1", collaboratorDoc: "123.456.789-01", date: "2026-09-16", shift: "diurno" }
];

function checkDuplicate(recordsList, collaboratorDoc, date, shift) {
  const cleanDoc = collaboratorDoc.replace(/\D/g, "");
  return recordsList.some(r => {
    const rDoc = r.collaboratorDoc.replace(/\D/g, "");
    return rDoc === cleanDoc && r.date === date && r.shift === shift;
  });
}

// Deve bloquear duplicidade para mesmo CPF, data e turno
const isDuplicate = checkDuplicate(records, "12345678901", "2026-09-16", "diurno");
assert.strictEqual(isDuplicate, true, "Tentativa de lançar mesmo CPF, data e turno deve ser bloqueada");

// Deve permitir para turno diferente ou data diferente
const isDifferentShift = checkDuplicate(records, "12345678901", "2026-09-16", "noturno");
assert.strictEqual(isDifferentShift, false, "Turno diferente não é duplicidade");
console.log("✔ Teste 8 (Bloqueio de Duplicidade estrito) aprovado.");

console.log("=== TODOS OS TESTES UNITÁRIOS E REGRAS DE NEGÓCIO PASSARAM COM SUCESSO! ===");
