/**
 * excelParser.js — Funções de parsing de Excel para uso no browser.
 * Todas as funções que precisam de XLSX recebem o objeto como 1º parâmetro.
 */

const MONTH_NAME_MAP = {
  janeiro: "01", fevereiro: "02", marco: "03", março: "03",
  abril: "04", maio: "05", junho: "06", julho: "07",
  agosto: "08", setembro: "09", outubro: "10", novembro: "11", dezembro: "12",
  jan: "01", fev: "02", mar: "03", abr: "04", mai: "05", jun: "06",
  jul: "07", ago: "08", set: "09", out: "10", nov: "11", dez: "12",
};

export const MONTH_SHEETS = [
  { name: "Janeiro", month: "2023-01" },
  { name: "Fevereiro", month: "2023-02" },
  { name: "Março", month: "2023-03" },
];

function normalizeText(value) {
  return String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

export function slug(value) {
  return normalizeText(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function firstNonEmpty(...values) {
  return values.find((v) => v !== undefined && v !== null && String(v).trim() !== "") ?? "";
}

export function parseNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const raw = String(value || "").trim();
  if (!raw) return 0;
  const normalized = raw.replace(/\s/g, "").replace(/R\$/gi, "").replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function excelDateToIso(XLSX, value) {
  if (!value && value !== 0) return "";
  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (!parsed) return "";
    return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
  }
  const raw = String(value).trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(raw)) {
    const [day, month, yearRaw] = raw.split("/");
    const year = yearRaw.length === 2 ? `20${yearRaw}` : yearRaw;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function monthFromValue(XLSX, value) {
  if (!value && value !== 0) return "";
  if (typeof value === "number") {
    const iso = excelDateToIso(XLSX, value);
    return iso ? iso.slice(0, 7) : "";
  }
  const raw = String(value).trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}$/.test(raw)) return raw;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw.slice(0, 7);
  if (/^\d{1,2}\/\d{4}$/.test(raw)) {
    const [month, year] = raw.split("/");
    return `${year}-${String(month).padStart(2, "0")}`;
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(raw)) return excelDateToIso(XLSX, raw).slice(0, 7);
  const normalized = normalizeText(raw).toLowerCase();
  const [monthName, year] = normalized.split("/");
  if (MONTH_NAME_MAP[monthName] && year) return `${year}-${MONTH_NAME_MAP[monthName]}`;
  return "";
}

function sheetRows(XLSX, workbook, sheetName, options = {}) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json(sheet, { defval: "", ...options });
}

export function parseServiceRecords(XLSX, workbook) {
  const sheetName = workbook.SheetNames.find(n => n === "Base Serviços") ?? workbook.SheetNames[0];
  return sheetRows(XLSX, workbook, sheetName)
    .map((row, index) => {
      const month =
        monthFromValue(XLSX, firstNonEmpty(row["Mês"], row["Mês Fat"])) ||
        (() => {
          const year = String(row.Ano || "").trim();
          const seq = String(row["Seq. Mês"] || "").trim();
          return year && seq ? `${year}-${String(seq).padStart(2, "0")}` : "";
        })() ||
        monthFromValue(XLSX, row.Emissão);
      return {
        id: `service-${index + 1}`,
        month,
        company: String(row.Empresa || "").trim(),
        client: String(row.Cliente || "").trim(),
        product: String(row["Produto/Serviço"] || "").trim(),
        type: String(row.Quantidade || "").trim() || "Não informado",
        revenue: parseNumber(row.Valor),
        price: parseNumber(row["Último preço"]),
        contract: String(row["CPF Contrato"] || "").trim(),
        faixa: String(row["Faixa de faturamento"] || "").trim() || "Não classificado",
        year: String(row.Ano || "").trim() || month.slice(0, 4),
        quantity: parseNumber(row.Quant),
      };
    })
    .filter((r) => r.month && r.company && r.client && r.product && r.revenue > 0);
}

export function parsePortfolioRows(XLSX, workbook) {
  return sheetRows(XLSX, workbook, "Planilha2")
    .map((row, index) => ({
      id: `portfolio-${index + 1}`,
      company: String(row.Empresa || "").trim(),
      contract: String(row["CPF Contrato"] || "").trim(),
      client: String(row.Cliente || "").trim(),
      total_value: parseNumber(row["Valor Total"]),
      value: parseNumber(row.Valor),
      faixa: String(row["Faixa de faturamento"] || "").trim() || "Não classificado",
      product: String(row["Produto/Serviço"] || "").trim(),
      type: String(row.Quantidade || "").trim() || "Não informado",
    }))
    .filter((r) => r.client && r.value > 0);
}

export function parseReceivableRecords(XLSX, workbook) {
  return sheetRows(XLSX, workbook, "Base Receita", { range: 1 })
    .map((row, index) => {
      const issueDate = excelDateToIso(XLSX, row.Data);
      const dueDate = excelDateToIso(XLSX, row["Dt. Vcto"]);
      const paymentDate = excelDateToIso(XLSX, row["Dt. Pagto"]);
      const month = monthFromValue(XLSX, firstNonEmpty(row["Mês"], issueDate, dueDate, paymentDate));
      const billed = Math.max(parseNumber(row.Valor), parseNumber(row["Vl Pago"]), Math.abs(parseNumber(row["Dif."])));
      const paid = parseNumber(row["Vl Pago"]);
      const difference = parseNumber(row["Dif."]);
      const outstanding = Math.max(billed - paid, 0);
      let status = "Em aberto";
      if (paid > 0 && outstanding > 0) status = "Parcial";
      if (paid > 0 && outstanding === 0) status = "Pago";
      return {
        id: `invoice-${index + 1}`,
        month,
        issue_date: issueDate,
        due_date: dueDate,
        payment_date: paymentDate,
        invoice: String(row.NF || "").trim(),
        client: String(row.Cliente || "").trim(),
        type: String(row.Tipo || "").trim() || "Não informado",
        company: String(row.Empresa || "").trim() || "Não informado",
        notes: String(row.Observação || "").trim(),
        delay_label: String(row.Atraso || "").trim() || status,
        delay_days: parseNumber(row["Atraso em dias"]),
        billed,
        paid,
        difference,
        outstanding,
        status,
      };
    })
    .filter((r) => r.month && r.client && r.billed > 0);
}

export function parseReimbursementRecords(XLSX, workbook) {
  const records = [];
  for (const { name, month } of MONTH_SHEETS) {
    sheetRows(XLSX, workbook, name, { range: 1 }).forEach((row, index) => {
      const company = String(row.Empresa || row.__EMPTY_15 || row.__EMPTY_12 || "").trim();
      const client = String(row.Cliente || row.__EMPTY_16 || row.__EMPTY_13 || "").trim();
      const expenseType = String(row["Tipo de Despesa"] || row.__EMPTY_17 || row.__EMPTY_14 || "").trim();
      const value = parseNumber(row.Valor || row.__EMPTY_18 || row.__EMPTY_15);
      if (!company && !client && !expenseType && !value) return;
      records.push({
        id: `reimburse-${slug(name)}-${index + 1}`,
        month,
        company,
        client,
        expense_type: expenseType || "Não informado",
        value,
        advance_date: excelDateToIso(XLSX, row["Dt. Adto"] || row.Reembolso),
        request_date: excelDateToIso(XLSX, row["Dt. Solicit."] || row.__EMPTY_19 || row.__EMPTY_16),
        paid_date: excelDateToIso(XLSX, row["Dt. Reemb."] || row.__EMPTY_20 || row.__EMPTY_17),
        notes: String(row.Observação || row.__EMPTY_21 || row.__EMPTY_18 || "").trim(),
      });
    });
  }
  return records.filter((r) => r.value > 0);
}
