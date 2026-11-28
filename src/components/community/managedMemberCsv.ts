const headers = ["nome", "email", "telefone", "bairro", "status", "jornada", "desde", "ebd", "celula", "ministerios", "aniversario"];

type CsvMemberDraft = Partial<Record<
  "name" | "email" | "phone" | "neighborhood" | "status" | "journeyStep" | "joinedAt" | "ebdClass" | "cell" | "ministries" | "birthday",
  string
>>;
type CsvMemberRow = Omit<CsvMemberDraft, "ministries"> & {
  line: number;
  ministries: string[];
};

const headerMap: Record<string, keyof CsvMemberDraft> = {
  nome: "name", nomecompleto: "name", member: "name", membro: "name", name: "name",
  email: "email", "e-mail": "email",
  telefone: "phone", phone: "phone", celular: "phone",
  bairro: "neighborhood", neighborhood: "neighborhood",
  status: "status",
  jornada: "journeyStep", jornadaatual: "journeyStep", journey: "journeyStep", journeystep: "journeyStep",
  desde: "joinedAt", joinedat: "joinedAt", ingressouem: "joinedAt", ingresso: "joinedAt",
  ebd: "ebdClass", turmaebd: "ebdClass", ebdclass: "ebdClass",
  celula: "cell", cell: "cell",
  ministerios: "ministries", ministries: "ministries",
  aniversario: "birthday", birthday: "birthday",
};

const statusAliases: Record<string, string> = {
  ativo: "Ativo",
  integracao: "Em integracao",
  "em integracao": "Em integracao",
  cuidado: "Em cuidado",
  "em cuidado": "Em cuidado",
};

export function normalizeSearch(value: string) {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function detectDelimiter(content: string) {
  const firstLine = content.trimStart().split(/\r?\n/, 1)[0] ?? "";
  const commas = (firstLine.match(/,/g) ?? []).length;
  const semicolons = (firstLine.match(/;/g) ?? []).length;
  return semicolons > commas ? ";" : ",";
}

function parseCsv(content: string, delimiter: string) {
  const rows: { values: string[]; line: number }[] = [];
  let values: string[] = [];
  let cell = "";
  let inQuotes = false;
  let hasQuotedCell = false;
  let line = 1;
  let rowStartLine = 1;

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    const nextCharacter = content[index + 1];
    if (character === '"') {
      hasQuotedCell = true;
      if (inQuotes && nextCharacter === '"') {
        cell += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && nextCharacter === "\n") index += 1;
      line += 1;
      if (inQuotes) {
        cell += "\n";
      } else {
        values.push(cell.trim());
        if (values.length > 1 || hasQuotedCell || values.some(Boolean)) rows.push({ values, line: rowStartLine });
        values = [];
        cell = "";
        hasQuotedCell = false;
        rowStartLine = line;
      }
    } else if (!inQuotes && character === delimiter) {
      values.push(cell.trim());
      cell = "";
    } else {
      cell += character;
    }
  }

  if (inQuotes) throw new Error(`Há um campo com aspas abertas na linha ${rowStartLine}.`);
  values.push(cell.trim());
  if (values.length > 1 || hasQuotedCell || values.some(Boolean)) rows.push({ values, line: rowStartLine });
  return rows;
}

export function splitMinistries(value: string) {
  return value.split(/[|,;]/).map((item) => item.trim()).filter(Boolean);
}

export function readMemberCsv(content: string) {
  const csv = content.replace(/^\uFEFF/, "");
  const [header, ...rows] = parseCsv(csv, detectDelimiter(csv));
  if (!header || !rows.length) throw new Error("O CSV precisa ter cabeçalho e pelo menos uma linha de dados.");

  const columns = header.values.map((value) => {
    const key = normalizeSearch(value).replace(/\s+/g, "");
    return Object.hasOwn(headerMap, key) ? headerMap[key] : undefined;
  });
  if (!columns.includes("name") || !columns.includes("email")) {
    throw new Error("O cabeçalho do CSV deve incluir as colunas nome e email.");
  }
  const seen = new Set<keyof CsvMemberDraft>();
  columns.forEach((column, index) => {
    if (!column) return;
    if (seen.has(column)) {
      throw new Error(`Linha ${header.line}. Coluna duplicada "${header.values[index]}". Use apenas uma coluna por campo.`);
    }
    seen.add(column);
  });

  const validRows: CsvMemberRow[] = [];
  const issues: { line: number; message: string }[] = [];
  for (const { values, line } of rows) {
    if (values.length !== columns.length) {
      issues.push({ line, message: `O cabeçalho tem ${columns.length} colunas e esta linha tem ${values.length}.` });
      continue;
    }
    const draft: CsvMemberDraft = {};
    columns.forEach((column, index) => {
      if (column) draft[column] = values[index];
    });
    const status = normalizeSearch(draft.status ?? "");
    validRows.push({
      ...draft,
      line,
      status: status && (Object.hasOwn(statusAliases, status) ? statusAliases[status] : draft.status) || undefined,
      ministries: splitMinistries(draft.ministries ?? ""),
    });
  }
  return { rows: validRows, issues };
}

export function downloadMemberCsv() {
  const rows = [
    headers,
    ["João da Silva", "joao.silva@example.com", "(21) 99999-0001", "Campo Grande", "Ativo", "Integrado na recepção", "Março de 2025", "Fundamentos", "", "Recepção|Intercessão", "12 de abril"],
  ];
  const content = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "modelo-importacao-membros.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
