/**
 * migrate-to-supabase.mjs
 * Lê os arquivos Excel do projeto e importa todos os registros para o Supabase.
 *
 * Uso:
 *   node scripts/migrate-to-supabase.mjs
 *
 * Requer no .env:
 *   SUPABASE_URL=https://xxxx.supabase.co
 *   SUPABASE_SERVICE_KEY=eyJ...
 */

import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XLSX from "xlsx";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

// ── Supabase ──────────────────────────────────────────────────────────────────

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
  console.error("❌  Defina SUPABASE_URL e SUPABASE_SERVICE_KEY no .env");
  process.exit(1);
}

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// ── Helpers ───────────────────────────────────────────────────────────────────

const MONTH_NAME_MAP = {
  janeiro: "01", fevereiro: "02", marco: "03", março: "03",
  abril: "04", maio: "05", junho: "06", julho: "07",
  agosto: "08", setembro: "09", outubro: "10", novembro: "11", dezembro: "12",
  jan: "01", fev: "02", mar: "03", abr: "04", mai: "05", jun: "06",
  jul: "07", ago: "08", set: "09", out: "10", nov: "11", dez: "12",
};

const MONTH_SHEETS = [
  { name: "Janeiro", month: "2023-01" },
  { name: "Fevereiro", month: "2023-02" },
  { name: "Março", month: "2023-03" },
];

function normalizeText(value) {
  return String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

function slug(value) {
  return normalizeText(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function firstNonEmpty(...values) {
  return values.find((v) => v !== undefined && v !== null && String(v).trim() !== "") ?? "";
}

function parseNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const raw = String(value || "").trim();
  if (!raw) return 0;
  const normalized = raw.replace(/\s/g, "").replace(/R\$/gi, "").replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "");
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
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(raw)) return excelDateToIso(raw).slice(0, 7);
  const normalized = normalizeText(raw).toLowerCase();
  const [monthName, year] = normalized.split("/");
  if (MONTH_NAME_MAP[monthName] && year) return `${year}-${MONTH_NAME_MAP[monthName]}`;
  return "";
}

function sheetRows(workbook, sheetName, options = {}) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json(sheet, { defval: "", ...options });
}

// ── Parsing ───────────────────────────────────────────────────────────────────

function parseServiceRecords(workbook) {
  return sheetRows(workbook, "Base Serviços")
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
        quantity: parseNumber(row.Quant),
      };
    })
    .filter((r) => r.month && r.company && r.client && r.product && r.revenue > 0);
}

function parsePortfolioRows(workbook) {
  return sheetRows(workbook, "Planilha2")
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

function parseReceivableRecords(workbook) {
  return sheetRows(workbook, "Base Receita", { range: 1 })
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

function parseReimbursementRecords(workbook) {
  const records = [];
  for (const { name, month } of MONTH_SHEETS) {
    sheetRows(workbook, name, { range: 1 }).forEach((row, index) => {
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
        advance_date: excelDateToIso(row["Dt. Adto"] || row.Reembolso),
        request_date: excelDateToIso(row["Dt. Solicit."] || row.__EMPTY_19 || row.__EMPTY_16),
        paid_date: excelDateToIso(row["Dt. Reemb."] || row.__EMPTY_20 || row.__EMPTY_17),
        notes: String(row.Observação || row.__EMPTY_21 || row.__EMPTY_18 || "").trim(),
      });
    });
  }
  return records.filter((r) => r.value > 0);
}

// ── Upsert helper ─────────────────────────────────────────────────────────────

async function upsertBatch(table, rows, batchSize = 500) {
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await supabase.from(table).upsert(batch, { onConflict: "id" });
    if (error) throw new Error(`Erro ao inserir em ${table}: ${error.message}`);
    process.stdout.write(`  ${table}: ${Math.min(i + batchSize, rows.length)}/${rows.length}\r`);
  }
  console.log(`  ✅  ${table}: ${rows.length} registros importados.`);
}

const TABLES = ["service_records", "portfolio_records", "receivable_records", "reimbursement_records"];

async function cleanTables() {
  console.log("🗑️   Limpando tabelas antigas...");
  for (const table of TABLES) {
    const { error } = await supabase.from(table).delete().neq("id", "__never__");
    if (error) throw new Error(`Erro ao limpar ${table}: ${error.message}`);
    console.log(`    ✅  ${table} limpa.`);
  }
  console.log();
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const clean = process.argv.includes("--clean");

  const candidates = [
    path.join(ROOT, "Base DASH.xlsx"),
    path.join(ROOT, "indicadores_financeiro_2026_unlocked.xlsx"),
    path.join(ROOT, "base_financeira.xlsx"),
  ];

  let workbookPath = null;
  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      workbookPath = candidate;
      break;
    } catch {
      // continua
    }
  }

  if (!workbookPath) {
    console.error("❌  Nenhuma planilha Excel encontrada no projeto.");
    process.exit(1);
  }

  console.log(`\n📂  Planilha: ${path.basename(workbookPath)}`);
  console.log("🔄  Lendo e processando dados...\n");

  const workbook = XLSX.readFile(workbookPath, { cellDates: false });

  const serviceRecords = parseServiceRecords(workbook);
  const portfolioRows = parsePortfolioRows(workbook);
  const receivableRecords = parseReceivableRecords(workbook);
  const reimbursementRecords = parseReimbursementRecords(workbook);

  console.log(`📊  Registros encontrados:`);
  console.log(`    Serviços:    ${serviceRecords.length}`);
  console.log(`    Portfólio:   ${portfolioRows.length}`);
  console.log(`    Recebíveis:  ${receivableRecords.length}`);
  console.log(`    Reembolsos:  ${reimbursementRecords.length}`);
  console.log();

  if (clean) await cleanTables();

  console.log("⬆️   Enviando para o Supabase...\n");

  await upsertBatch("service_records", serviceRecords);
  await upsertBatch("portfolio_records", portfolioRows);
  await upsertBatch("receivable_records", receivableRecords);
  await upsertBatch("reimbursement_records", reimbursementRecords);

  console.log("\n✅  Migração concluída! O dashboard agora usa o Supabase.\n");
}

main().catch((error) => {
  console.error("❌  Falha na migração:", error.message);
  process.exit(1);
});
