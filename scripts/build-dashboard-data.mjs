import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XLSX from "xlsx";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const outputDir = path.join(projectRoot, "public");
const outputFile = path.join(outputDir, "dashboard.json");

const WORKBOOK_CANDIDATES = [
  path.join(projectRoot, "indicadores_financeiro_2026_unlocked.xlsx"),
  path.join(projectRoot, "base_financeira.xlsx")
];

const MONTH_NAME_MAP = {
  janeiro: "01",
  fevereiro: "02",
  marco: "03",
  "março": "03",
  abril: "04",
  maio: "05",
  junho: "06",
  julho: "07",
  agosto: "08",
  setembro: "09",
  outubro: "10",
  novembro: "11",
  dezembro: "12",
  jan: "01",
  fev: "02",
  mar: "03",
  abr: "04",
  mai: "05",
  jun: "06",
  jul: "07",
  ago: "08",
  set: "09",
  out: "10",
  nov: "11",
  dez: "12"
};

const MONTH_SHEETS = [
  { name: "Janeiro", month: "2023-01" },
  { name: "Fevereiro", month: "2023-02" },
  { name: "Março", month: "2023-03" }
];

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function slug(value) {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function firstNonEmpty(...values) {
  return values.find((value) => value !== undefined && value !== null && String(value).trim() !== "") ?? "";
}

function parseNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const raw = String(value || "").trim();
  if (!raw) return 0;
  const normalized = raw
    .replace(/\s/g, "")
    .replace(/R\$/gi, "")
    .replace(/\./g, "")
    .replace(",", ".")
    .replace(/[^\d.-]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function excelDateToIso(value) {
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

function monthFromValue(value) {
  if (!value && value !== 0) return "";
  if (typeof value === "number") {
    const iso = excelDateToIso(value);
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
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(raw)) {
    return excelDateToIso(raw).slice(0, 7);
  }

  const normalized = normalizeText(raw).toLowerCase();
  const [monthName, year] = normalized.split("/");
  if (MONTH_NAME_MAP[monthName] && year) return `${year}-${MONTH_NAME_MAP[monthName]}`;

  return "";
}

function monthLabel(month) {
  if (!month) return "";
  const [year, mon] = month.split("-");
  const date = new Date(Number(year), Number(mon) - 1, 1);
  return new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric" }).format(date);
}

function sum(items, getter) {
  return items.reduce((acc, item) => acc + getter(item), 0);
}

function groupBy(items, getKey) {
  const map = new Map();
  for (const item of items) {
    const key = getKey(item);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
}

function sheetRows(workbook, sheetName, options = {}) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json(sheet, { defval: "", ...options });
}

function parseServiceRecords(workbook) {
  const rows = sheetRows(workbook, "Base Serviços");
  return rows
    .map((row, index) => {
      const month =
        monthFromValue(firstNonEmpty(row["Mês"], row["Mês Fat"])) ||
        (() => {
          const year = String(row.Ano || "").trim();
          const seq = String(row["Seq. Mês"] || "").trim();
          return year && seq ? `${year}-${String(seq).padStart(2, "0")}` : "";
        })() ||
        monthFromValue(row.Emissão);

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
        quantity: parseNumber(row.Quant)
      };
    })
    .filter((item) => item.month && item.company && item.client && item.product && item.revenue > 0);
}

function parsePortfolioRows(workbook) {
  const rows = sheetRows(workbook, "Planilha2");
  return rows
    .map((row, index) => ({
      id: `portfolio-${index + 1}`,
      company: String(row.Empresa || "").trim(),
      contract: String(row["CPF Contrato"] || "").trim(),
      client: String(row.Cliente || "").trim(),
      totalValue: parseNumber(row["Valor Total"]),
      value: parseNumber(row.Valor),
      faixa: String(row["Faixa de faturamento"] || "").trim() || "Não classificado",
      product: String(row["Produto/Serviço"] || "").trim(),
      type: String(row.Quantidade || "").trim() || "Não informado"
    }))
    .filter((item) => item.client && item.value > 0);
}

function parseContractMap(workbook) {
  const baseCpf = sheetRows(workbook, "Base CPF")
    .map((row) => ({
      client: String(row.Cliente || "").trim(),
      contract: String(row["CPF Contrato"] || "").trim()
    }))
    .filter((item) => item.client && item.contract);

  const planilha3 = sheetRows(workbook, "Planilha3")
    .map((row) => ({
      client: String(row.Cliente || "").trim(),
      contract: String(row["CPF Contrato"] || "").replace(/\u200b/g, "").trim()
    }))
    .filter((item) => item.client && item.contract);

  const deduped = new Map();
  for (const item of [...baseCpf, ...planilha3]) {
    deduped.set(`${item.client}::${item.contract}`, item);
  }
  return [...deduped.values()];
}

function parseReceivableRecords(workbook) {
  const rows = sheetRows(workbook, "Base Receita", { range: 1 });
  return rows
    .map((row, index) => {
      const issueDate = excelDateToIso(row.Data);
      const dueDate = excelDateToIso(row["Dt. Vcto"]);
      const paymentDate = excelDateToIso(row["Dt. Pagto"]);
      const month = monthFromValue(firstNonEmpty(row["Mês"], issueDate, dueDate, paymentDate));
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
        issueDate,
        dueDate,
        paymentDate,
        invoice: String(row.NF || "").trim(),
        client: String(row.Cliente || "").trim(),
        type: String(row.Tipo || "").trim() || "Não informado",
        company: String(row.Empresa || "").trim() || "Não informado",
        notes: String(row.Observação || "").trim(),
        delayLabel: String(row.Atraso || "").trim() || status,
        delayDays: parseNumber(row["Atraso em dias"]),
        billed,
        paid,
        difference,
        outstanding,
        status
      };
    })
    .filter((item) => item.month && item.client && item.billed > 0);
}

function parseReimbursementRecords(workbook) {
  const records = [];

  for (const { name, month } of MONTH_SHEETS) {
    const rows = sheetRows(workbook, name, { range: 1 });
    rows.forEach((row, index) => {
      const company = String(row.Empresa || row.__EMPTY_15 || row.__EMPTY_12 || "").trim();
      const client = String(row.Cliente || row.__EMPTY_16 || row.__EMPTY_13 || "").trim();
      const expenseType = String(row["Tipo de Despesa"] || row.__EMPTY_17 || row.__EMPTY_14 || "").trim();
      const value = parseNumber(row.Valor || row.__EMPTY_18 || row.__EMPTY_15);
      const advanceDate = excelDateToIso(row["Dt. Adto"] || row.Reembolso);
      const requestDate = excelDateToIso(row["Dt. Solicit."] || row.__EMPTY_19 || row.__EMPTY_16);
      const paidDate = excelDateToIso(row["Dt. Reemb."] || row.__EMPTY_20 || row.__EMPTY_17);
      const notes = String(row.Observação || row.__EMPTY_21 || row.__EMPTY_18 || "").trim();

      if (!company && !client && !expenseType && !value) return;

      records.push({
        id: `reimburse-${slug(name)}-${index + 1}`,
        month,
        company,
        client,
        expenseType: expenseType || "Não informado",
        value,
        advanceDate,
        requestDate,
        paidDate,
        notes
      });
    });
  }

  return records.filter((item) => item.value > 0);
}

function topList(rows, limit, metric = "value") {
  return [...rows].sort((a, b) => Number(b[metric] || 0) - Number(a[metric] || 0)).slice(0, limit);
}

function buildDashboardPayload(workbookPath, workbook) {
  const serviceRecords = parseServiceRecords(workbook);
  const portfolioRows = parsePortfolioRows(workbook);
  const contractMap = parseContractMap(workbook);
  const receivableRecords = parseReceivableRecords(workbook);
  const reimbursementRecords = parseReimbursementRecords(workbook);

  const serviceMonths = [...new Set(serviceRecords.map((item) => item.month))].sort();
  const invoiceMonths = [...new Set(receivableRecords.map((item) => item.month))].sort();
  const reimburseMonths = [...new Set(reimbursementRecords.map((item) => item.month))].sort();
  const companyNames = [...new Set(serviceRecords.map((item) => item.company))].sort();

  const serviceMonthly = serviceMonths.map((month) => {
    const scoped = serviceRecords.filter((item) => item.month === month);
    const row = {
      month,
      label: monthLabel(month),
      revenue: sum(scoped, (item) => item.revenue),
      contracts: scoped.length,
      clients: new Set(scoped.map((item) => item.client)).size
    };

    for (const company of companyNames) {
      row[company] = sum(
        scoped.filter((item) => item.company === company),
        (item) => item.revenue
      );
    }
    return row;
  });

  const typeMix = [...groupBy(serviceRecords, (item) => item.type)].map(([name, rows]) => ({
    name,
    value: sum(rows, (item) => item.revenue),
    count: rows.length
  }));

  const companyRevenue = [...groupBy(serviceRecords, (item) => item.company)].map(([name, rows]) => ({
    name,
    revenue: sum(rows, (item) => item.revenue),
    contracts: rows.length,
    clients: new Set(rows.map((item) => item.client)).size,
    ticket: rows.length ? sum(rows, (item) => item.revenue) / rows.length : 0
  }));

  const productRevenue = [...groupBy(serviceRecords, (item) => item.product)].map(([name, rows]) => ({
    name,
    value: sum(rows, (item) => item.revenue),
    contracts: rows.length
  }));

  const clientRevenue = [...groupBy(serviceRecords, (item) => item.client)].map(([name, rows]) => ({
    name,
    revenue: sum(rows, (item) => item.revenue),
    contracts: rows.length,
    companies: new Set(rows.map((item) => item.company)).size,
    products: new Set(rows.map((item) => item.product)).size
  }));

  const faixaDistribution = [...groupBy(portfolioRows, (item) => item.faixa)].map(([name, rows]) => ({
    name,
    value: sum(rows, (item) => item.value),
    clients: new Set(rows.map((item) => item.client)).size
  }));

  const cpfRanking = [...groupBy(portfolioRows, (item) => item.contract || "Sem CPF contrato")].map(([name, rows]) => ({
    name,
    value: sum(rows, (item) => item.value),
    clients: new Set(rows.map((item) => item.client)).size,
    companies: new Set(rows.map((item) => item.company)).size
  }));

  const ticketByMonth = serviceMonths.map((month) => {
    const scoped = serviceRecords.filter((item) => item.month === month);
    const row = { month, label: monthLabel(month), total: scoped.length ? sum(scoped, (item) => item.revenue) / scoped.length : 0 };
    for (const company of companyNames) {
      const companyRows = scoped.filter((item) => item.company === company);
      row[company] = companyRows.length ? sum(companyRows, (item) => item.revenue) / companyRows.length : 0;
    }
    return row;
  });

  const receivablesMonthly = invoiceMonths.map((month) => {
    const scoped = receivableRecords.filter((item) => item.month === month);
    const billed = sum(scoped, (item) => item.billed);
    const paid = sum(scoped, (item) => item.paid);
    return {
      month,
      label: monthLabel(month),
      billed,
      paid,
      outstanding: Math.max(billed - paid, 0),
      difference: sum(scoped, (item) => item.difference)
    };
  });

  const receivablesStatus = [...groupBy(receivableRecords, (item) => item.status)].map(([name, rows]) => ({
    name,
    value: sum(rows, (item) => item.billed),
    count: rows.length
  }));

  const invoiceCompany = [...groupBy(receivableRecords, (item) => item.company)].map(([name, rows]) => ({
    name,
    billed: sum(rows, (item) => item.billed),
    paid: sum(rows, (item) => item.paid),
    outstanding: sum(rows, (item) => item.outstanding)
  }));

  const dueFlow = [...groupBy(receivableRecords.filter((item) => item.dueDate), (item) => item.dueDate.slice(8, 10))].map(([day, rows]) => ({
    day,
    label: `${day}`,
    value: sum(rows, (item) => item.billed)
  }));

  const reimbursementsMonthly = reimburseMonths.map((month) => {
    const scoped = reimbursementRecords.filter((item) => item.month === month);
    return {
      month,
      label: monthLabel(month),
      total: sum(scoped, (item) => item.value),
      count: scoped.length
    };
  });

  const reimbursementsByType = [...groupBy(reimbursementRecords, (item) => item.expenseType)].map(([name, rows]) => ({
    name,
    value: sum(rows, (item) => item.value),
    count: rows.length
  }));

  const reimbursementsByCompany = [...groupBy(reimbursementRecords, (item) => item.company || "Não informado")].map(([name, rows]) => ({
    name,
    value: sum(rows, (item) => item.value),
    count: rows.length
  }));

  const overview = {
    serviceRevenue: sum(serviceRecords, (item) => item.revenue),
    receivablesBilled: sum(receivableRecords, (item) => item.billed),
    receivablesPaid: sum(receivableRecords, (item) => item.paid),
    receivablesOutstanding: sum(receivableRecords, (item) => item.outstanding),
    reimbursements: sum(reimbursementRecords, (item) => item.value),
    activeClients: new Set(serviceRecords.map((item) => item.client)).size,
    contracts: serviceRecords.length,
    cpfContracts: new Set(contractMap.map((item) => item.contract)).size,
    avgTicket: serviceRecords.length ? sum(serviceRecords, (item) => item.revenue) / serviceRecords.length : 0
  };

  return {
    workbook: path.basename(workbookPath),
    workbookSheets: workbook.SheetNames,
    updatedAt: new Date().toISOString(),
    periods: {
      services: { start: serviceMonths[0] || "", end: serviceMonths.at(-1) || "" },
      receivables: { start: invoiceMonths[0] || "", end: invoiceMonths.at(-1) || "" },
      reimbursements: { start: reimburseMonths[0] || "", end: reimburseMonths.at(-1) || "" }
    },
    overview,
    serviceMonthly,
    typeMix: topList(typeMix, 8),
    companyRevenue: topList(companyRevenue, 8, "revenue"),
    productRevenue: topList(productRevenue, 12),
    topClients: topList(clientRevenue, 12, "revenue"),
    faixaDistribution: topList(faixaDistribution, 10),
    cpfRanking: topList(cpfRanking, 12),
    ticketByMonth,
    receivablesMonthly,
    receivablesStatus: topList(receivablesStatus, 8),
    invoiceCompany: topList(invoiceCompany, 10, "billed"),
    dueFlow: [...dueFlow].sort((a, b) => a.day.localeCompare(b.day)),
    openInvoices: topList(receivableRecords.filter((item) => item.outstanding > 0), 15, "outstanding"),
    reimbursementsMonthly,
    reimbursementsByType: topList(reimbursementsByType, 12),
    reimbursementsByCompany: topList(reimbursementsByCompany, 10),
    recentReimbursements: topList(reimbursementRecords, 15),
    raw: {
      serviceRecords,
      portfolioRows,
      contractMap,
      receivableRecords,
      reimbursementRecords
    }
  };
}

async function resolveWorkbookPath() {
  for (const candidate of WORKBOOK_CANDIDATES) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // Keep checking candidates.
    }
  }

  throw new Error("Nenhuma planilha encontrada no projeto.");
}

async function main() {
  const workbookPath = await resolveWorkbookPath();
  const workbook = XLSX.readFile(workbookPath, { cellDates: false });
  const payload = buildDashboardPayload(workbookPath, workbook);

  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(outputFile, JSON.stringify(payload));

  console.log(`Dashboard estático gerado em ${path.relative(projectRoot, outputFile)}`);
}

main().catch((error) => {
  console.error("Falha ao gerar dashboard.json:", error);
  process.exit(1);
});
