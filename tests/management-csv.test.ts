import assert from "node:assert/strict";
import test from "node:test";

import { readMemberCsv } from "../src/components/community/managedMemberCsv";

test("CSV import rejects duplicate headers mapped to the same member field", () => {
  assert.throws(
    () => readMemberCsv("nome,nome completo,email\nNome,Nome alternativo,membro@example.test"),
    /coluna duplicada.*nome completo/i,
  );
});

test("CSV import preserves well-formed rows and reports the physical lines of width mismatches", () => {
  const { rows, issues } = readMemberCsv([
    "nome;email;status",
    '"Membro\r\nExemplo";membro@example.test;Em integração',
    "",
    "Coluna faltando;faltando@example.test",
    "Coluna extra;extra@example.test;Ativo;Outro",
    "Membro seguinte;seguinte@example.test;",
  ].join("\r\n"));
  assert.equal(issues?.length, 2, "both width mismatches must be reported");
  assert.deepEqual(rows.map((row) => [row.line, row.name, row.status]), [
    [2, "Membro\nExemplo", "Em integracao"],
    [7, "Membro seguinte", undefined],
  ]);
  assert.deepEqual(issues.map((issue) => issue.line), [5, 6]);
  assert.match(issues[0].message, /3 colunas.*2/i);
  assert.match(issues[1].message, /3 colunas.*4/i);
});
