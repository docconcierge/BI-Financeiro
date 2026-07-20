import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import XLSX from "xlsx";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.join(__dirname, "dist");

const WORKBOOK_CANDIDATES = [
  path.join(__dirname, "Base DASH.xlsx"),
  path.join(__dirname, "indicadores_financeiro_2026_unlocked.xlsx"),
  path.join(__dirname, "base_financeira.xlsx")
];

const MONTH_NAME_MAP = {
  janeiro: "01",
  fevereiro: "02",
  marco: "03",
  março: "03",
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

const supabase = (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY)
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
  : null;

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

let workbookCache = {
  workbookPath: "",
  updatedAt: 0,
  payload: null
};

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

function getWorkbookPath() {
  return WORKBOOK_CANDIDATES.find(async () => false);
}

async function resolveWorkbookPath() {
  for (const candidate of WORKBOOK_CANDIDATES) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // keep checking
    }
  }
  throw new Error("Nenhuma planilha encontrada no projeto.");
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

function buildDashboardPayload(records, meta = {}) {
  const { serviceRecords, portfolioRows, contractMap, receivableRecords, reimbursementRecords } = records;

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
    source: meta.source || "excel",
    workbook: meta.workbook || "",
    workbookSheets: meta.sheets || [],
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

async function getDashboardPayloadFromSupabase() {
  const [
    { data: serviceRows, error: e1 },
    { data: receivableRows, error: e2 },
    { data: portfolioData, error: e3 },
    { data: reimbursementRows, error: e4 },
  ] = await Promise.all([
    supabase.from("service_records").select("*"),
    supabase.from("receivable_records").select("*"),
    supabase.from("portfolio_records").select("*"),
    supabase.from("reimbursement_records").select("*"),
  ]);

  for (const [error, label] of [[e1, "service_records"], [e2, "receivable_records"], [e3, "portfolio_records"], [e4, "reimbursement_records"]]) {
    if (error) throw new Error(`Supabase ${label}: ${error.message}`);
  }

  if (!serviceRows?.length && !receivableRows?.length) {
    throw new Error("Banco Supabase sem dados. Execute: node scripts/migrate-to-supabase.mjs");
  }

  const serviceRecords = (serviceRows || []).map((r) => ({
    id: r.id, month: r.month, company: r.company, client: r.client,
    product: r.product, type: r.type, revenue: Number(r.revenue),
    price: Number(r.price), contract: r.contract, faixa: r.faixa,
    year: r.year, quantity: Number(r.quantity),
  }));

  const receivableRecords = (receivableRows || []).map((r) => ({
    id: r.id, month: r.month, issueDate: r.issue_date, dueDate: r.due_date,
    paymentDate: r.payment_date, invoice: r.invoice, client: r.client,
    type: r.type, company: r.company, notes: r.notes, delayLabel: r.delay_label,
    delayDays: Number(r.delay_days), billed: Number(r.billed), paid: Number(r.paid),
    difference: Number(r.difference), outstanding: Number(r.outstanding), status: r.status,
  }));

  const portfolioRows = (portfolioData || []).map((r) => ({
    id: r.id, company: r.company, contract: r.contract, client: r.client,
    totalValue: Number(r.total_value), value: Number(r.value),
    faixa: r.faixa, product: r.product, type: r.type,
  }));

  const reimbursementRecords = (reimbursementRows || []).map((r) => ({
    id: r.id, month: r.month, company: r.company, client: r.client,
    expenseType: r.expense_type, value: Number(r.value), advanceDate: r.advance_date,
    requestDate: r.request_date, paidDate: r.paid_date, notes: r.notes,
  }));

  const contractSet = new Set(
    [...serviceRecords.map((r) => r.contract), ...portfolioRows.map((r) => r.contract)].filter(Boolean)
  );
  const contractMap = [...contractSet].map((contract) => ({ contract, client: "" }));

  return buildDashboardPayload(
    { serviceRecords, portfolioRows, contractMap, receivableRecords, reimbursementRecords },
    { source: "supabase", workbook: "supabase", sheets: [] }
  );
}

let supabaseCache = { updatedAt: 0, payload: null };
const SUPABASE_CACHE_TTL = 30_000;

async function getDashboardPayload() {
  if (supabase) {
    try {
      const now = Date.now();
      if (supabaseCache.payload && now - supabaseCache.updatedAt < SUPABASE_CACHE_TTL) {
        return supabaseCache.payload;
      }
      const payload = await getDashboardPayloadFromSupabase();
      supabaseCache = { updatedAt: now, payload };
      return payload;
    } catch (error) {
      console.error("Supabase indisponível, usando Excel:", error.message);
    }
  }

  const workbookPath = await resolveWorkbookPath();
  const stats = await fs.stat(workbookPath);

  if (
    workbookCache.payload &&
    workbookCache.workbookPath === workbookPath &&
    workbookCache.updatedAt === stats.mtimeMs
  ) {
    return workbookCache.payload;
  }

  const workbook = XLSX.readFile(workbookPath, { cellDates: false });
  const payload = buildDashboardPayload({
    serviceRecords: parseServiceRecords(workbook),
    portfolioRows: parsePortfolioRows(workbook),
    contractMap: parseContractMap(workbook),
    receivableRecords: parseReceivableRecords(workbook),
    reimbursementRecords: parseReimbursementRecords(workbook),
  }, {
    source: "excel",
    workbook: path.basename(workbookPath),
    sheets: workbook.SheetNames,
  });

  workbookCache = { workbookPath, updatedAt: stats.mtimeMs, payload };
  return payload;
}

app.get("/api/health", async (_, res) => {
  try {
    const workbookPath = await resolveWorkbookPath();
    res.json({ ok: true, workbook: path.basename(workbookPath) });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get("/api/finance/dashboard", async (_, res) => {
  try {
    const payload = await getDashboardPayload();
    res.json(payload);
  } catch (error) {
    res.status(500).json({ error: "failed_to_build_dashboard", message: error.message });
  }
});

app.get("/api/finance/records", async (_, res) => {
  try {
    const payload = await getDashboardPayload();
    const workbook = XLSX.readFile(await resolveWorkbookPath(), { cellDates: false });
    const records = parseServiceRecords(workbook).map((item, index) => ({
      id: index + 1,
      month: item.month,
      company: item.company,
      client: item.client,
      service: item.product,
      type: item.type,
      revenue: item.revenue,
      cost: 0
    }));

    res.json({
      updatedAt: payload.updatedAt,
      count: records.length,
      records
    });
  } catch (error) {
    res.status(500).json({ error: "failed_to_fetch_records", message: error.message });
  }
});

async function start() {
  try {
    await fs.access(distPath);
    app.use(express.static(distPath));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      res.sendFile(path.join(distPath, "index.html"));
    });
  } catch {
    // During development the React app is served by Vite.
  }

  app.listen(port, () => {
    console.log(`Dashboard financeiro ativo em http://localhost:${port}`);
  });
}

start().catch((error) => {
  console.error("Falha ao iniciar a aplicação:", error);
  process.exit(1);
});
