import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import companyLogo from "../Logo_ (3).png";

const supabase = (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
  ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
  : null;

const COLORS = {
  blue: "#2d6cdf",
  blueDeep: "#173b6f",
  mint: "#0f8b73",
  gold: "#e0a01d",
  coral: "#d86452",
  violet: "#6657d6",
  slate: "#4f6675",
  ink: "#12212d",
  line: "rgba(18,33,45,0.10)"
};

const SERIES = [COLORS.blue, COLORS.mint, COLORS.gold, COLORS.violet, COLORS.coral, COLORS.slate];

const currency = (value) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(Number(value || 0));
const compact = (value) =>
  new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(Number(value || 0));
const integer = (value) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(Number(value || 0));
const percent = (value) =>
  new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 }).format(Number(value || 0) / 100);
const MONTH_LABEL = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric" });
const MONTH_ONLY_LABEL = new Intl.DateTimeFormat("pt-BR", { month: "long" });

function formatMonthLabel(value) {
  if (!value) return "-";
  const [year, month] = String(value).split("-");
  return MONTH_LABEL.format(new Date(Number(year), Number(month) - 1, 1));
}

function formatCalendarMonth(value) {
  return MONTH_ONLY_LABEL.format(new Date(2024, Number(value) - 1, 1));
}

function getYear(value) {
  return String(value || "").slice(0, 4);
}

function getMonthNumber(value) {
  return String(value || "").slice(5, 7);
}

function buildVariation(current = 0, previous = 0) {
  const delta = Number(current || 0) - Number(previous || 0);
  const deltaPct = previous ? (delta / previous) * 100 : current ? 100 : 0;
  return {
    current: Number(current || 0),
    previous: Number(previous || 0),
    delta,
    deltaPct
  };
}

function variationTone(delta) {
  if (delta > 0) return "up";
  if (delta < 0) return "down";
  return "flat";
}

function variationLabel(delta) {
  if (delta > 0) return "Alta";
  if (delta < 0) return "Queda";
  return "Estavel";
}

function dateTime(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function shorten(value, max = 28) {
  const safe = String(value || "").trim();
  return safe.length <= max ? safe : `${safe.slice(0, max - 1)}...`;
}

function sum(rows, getter) {
  return rows.reduce((total, row) => total + getter(row), 0);
}

function groupBy(rows, getKey) {
  const map = new Map();
  for (const row of rows) {
    const key = getKey(row);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
  }
  return map;
}

function topN(rows, limit, metric) {
  return [...rows].sort((a, b) => Number(b[metric] || 0) - Number(a[metric] || 0)).slice(0, limit);
}

const toggleValue = (list, value) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

function DashboardTooltip({ active, payload, label, formatter = currency }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((entry) => (
        <div key={entry.name} className="tooltip-row">
          <span>{entry.name}</span>
          <strong>{formatter(entry.value)}</strong>
        </div>
      ))}
    </div>
  );
}

function TypeMixTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const entry = payload[0]?.payload;
  if (!entry) return null;

  return (
    <div className="chart-tooltip">
      <strong>{entry.name}</strong>
      <div className="tooltip-row">
        <span>Receita</span>
        <strong>{currency(entry.value)}</strong>
      </div>
      <div className="tooltip-row">
        <span>Participacao</span>
        <strong>{percent(entry.share)}</strong>
      </div>
      <div className="tooltip-row">
        <span>Contratos</span>
        <strong>{integer(entry.count)}</strong>
      </div>
    </div>
  );
}

function SectionTitle({ eyebrow, title, text, meta, actionLabel, onAction }) {
  return (
    <div className="section-title">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      <div className="section-side">
        {meta ? <span className="meta-chip">{meta}</span> : null}
        {onAction ? (
          <button className="ghost-btn" onClick={onAction}>
            {actionLabel || "Ver detalhe"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function MetricCard({ label, value, meta, onClick }) {
  return (
    <button className={`metric-card panel ${onClick ? "interactive" : ""}`} onClick={onClick}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{meta}</small>
    </button>
  );
}

function FilterGroup({ label, options, selected, onToggle, limit = 12, formatOption }) {
  return (
    <div className="filter-group">
      <span className="filter-label">{label}</span>
      <div className="filter-chips">
        {options.slice(0, limit).map((option) => (
          <button key={option} className={`filter-chip ${selected.includes(option) ? "active" : ""}`} onClick={() => onToggle(option)}>
            {formatOption ? formatOption(option) : option}
          </button>
        ))}
      </div>
    </div>
  );
}

function ChartCard({ title, text, meta, onDetail, children }) {
  return (
    <article className="panel chart-card">
      <SectionTitle eyebrow="Analitico" title={title} text={text} meta={meta} actionLabel="Abrir modal" onAction={onDetail} />
      <div className="chart-wrap">{children}</div>
    </article>
  );
}

function SimpleTable({ title, text, columns, rows, onRowClick }) {
  return (
    <article className="panel table-card">
      <SectionTitle eyebrow="Detalhe" title={title} text={text} meta={`${rows.length} linhas`} />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={row.id || `${title}-${rowIndex}`} className={onRowClick ? "clickable-row" : ""} onClick={() => onRowClick?.(row)}>
                {columns.map((column) => <td key={column.key}>{column.render ? column.render(row[column.key], row) : row[column.key]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length ? <div className="empty-state">Sem dados para exibir.</div> : null}
      </div>
    </article>
  );
}

function DetailModal({ state, onClose }) {
  if (!state) return null;
  return (
    <div className="modal-shell" onClick={onClose}>
      <div className="modal-card" onClick={(event) => event.stopPropagation()}>
        <div className="modal-top">
          <div>
            <span className="eyebrow">Detalhe interativo</span>
            <h2>{state.title}</h2>
            <p>{state.subtitle}</p>
          </div>
          <button className="ghost-btn" onClick={onClose}>
            Fechar
          </button>
        </div>
        {state.highlights?.length ? (
          <div className="modal-highlights">
            {state.highlights.map((item) => (
              <div key={item.label} className="modal-highlight">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
        ) : null}
        {state.content}
      </div>
    </div>
  );
}

const IMPORT_TABLES = ["service_records", "portfolio_records", "receivable_records", "reimbursement_records"];

function AdminPanel({ onClose, onDone }) {
  const [file, setFile] = useState(null);
  const [clean, setClean] = useState(false);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState({ label: "", pct: 0 });

  async function handleImport() {
    if (!file || !supabase) return;
    setStatus("parsing");
    setMessage("Lendo arquivo Excel...");
    setProgress({ label: "", pct: 0 });
    try {
      const xlsxModule = await import("xlsx");
      const XLSX = xlsxModule.default ?? xlsxModule;
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(new Uint8Array(buffer), { cellDates: false });

      const { parseServiceRecords, parsePortfolioRows, parseReceivableRecords, parseReimbursementRecords } =
        await import("./excelParser.js");

      const serviceRecords   = parseServiceRecords(XLSX, workbook);
      const portfolioRows    = parsePortfolioRows(XLSX, workbook);
      const receivableRecords = parseReceivableRecords(XLSX, workbook);
      const reimbursementRecords = parseReimbursementRecords(XLSX, workbook);

      const totalParsed = serviceRecords.length + portfolioRows.length + receivableRecords.length + reimbursementRecords.length;
      if (totalParsed === 0) {
        const sheets = workbook.SheetNames.join(", ");
        throw new Error(`Nenhum dado encontrado. Abas detectadas no arquivo: ${sheets}\n\nAbas esperadas: "Base Serviços", "Planilha2", "Base Receita", "Janeiro", "Fevereiro", "Março"`);
      }

      setMessage(`${serviceRecords.length} serviços · ${receivableRecords.length} recebíveis · ${reimbursementRecords.length} reembolsos encontrados.`);
      setStatus("uploading");

      if (clean) {
        setProgress({ label: "Limpando tabelas...", pct: 5 });
        for (const table of IMPORT_TABLES) {
          const { error } = await supabase.from(table).delete().neq("id", "__never__");
          if (error) throw new Error(`Erro ao limpar ${table}: ${error.message}`);
        }
      }

      const allTables = [
        { name: "service_records",       rows: serviceRecords },
        { name: "portfolio_records",     rows: portfolioRows },
        { name: "receivable_records",    rows: receivableRecords },
        { name: "reimbursement_records", rows: reimbursementRecords },
      ];
      const totalRows = allTables.reduce((s, t) => s + t.rows.length, 0);
      let done = 0;
      const batchSize = 500;

      for (const { name, rows } of allTables) {
        for (let i = 0; i < rows.length; i += batchSize) {
          const batch = rows.slice(i, i + batchSize);
          const { error } = await supabase.from(name).upsert(batch, { onConflict: "id" });
          if (error) throw new Error(`Erro em ${name}: ${error.message}`);
          done += batch.length;
          setProgress({ label: `${name} — ${Math.min(i + batchSize, rows.length)}/${rows.length}`, pct: Math.round((done / totalRows) * 100) });
        }
      }

      setStatus("done");
      setMessage("Base atualizada com sucesso!");
      onDone?.();
    } catch (err) {
      setStatus("error");
      setMessage(err.message);
    }
  }

  const busy = status === "parsing" || status === "uploading";

  return (
    <div className="modal-shell" onClick={busy ? undefined : onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
        <div className="modal-top">
          <div>
            <span className="eyebrow">Administração</span>
            <h2>Atualizar base de dados</h2>
          </div>
          {!busy && <button className="ghost-btn" onClick={onClose}>Fechar</button>}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 16 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Arquivo Excel (.xlsx)</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              disabled={busy}
              onChange={(e) => { setFile(e.target.files[0] || null); setStatus("idle"); setMessage(""); }}
              style={{ fontSize: 13 }}
            />
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: busy ? "default" : "pointer" }}>
            <input type="checkbox" checked={clean} disabled={busy} onChange={(e) => setClean(e.target.checked)} />
            <span style={{ fontSize: 13 }}>Limpar dados antigos antes de importar</span>
          </label>

          {status !== "idle" && (
            <div style={{ fontSize: 13, color: status === "error" ? "#d86452" : status === "done" ? "#0f8b73" : "#2d6cdf", background: "rgba(0,0,0,0.04)", borderRadius: 8, padding: "10px 14px" }}>
              {message}
              {busy && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ height: 6, background: "#e0e0e0", borderRadius: 4, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${progress.pct}%`, background: "#2d6cdf", transition: "width 0.3s", borderRadius: 4 }} />
                  </div>
                  <span style={{ fontSize: 11, color: "#666", marginTop: 4, display: "block" }}>{progress.label}</span>
                </div>
              )}
            </div>
          )}

          <button
            className="ghost-btn"
            disabled={!file || busy}
            onClick={handleImport}
            style={{ alignSelf: "flex-start", opacity: (!file || busy) ? 0.5 : 1 }}
          >
            {busy ? "Importando..." : "Importar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastRefresh, setLastRefresh] = useState(0);
  const isFirstLoad = useRef(true);
  const [selectedYears, setSelectedYears] = useState([]);
  const [selectedCalendarMonths, setSelectedCalendarMonths] = useState([]);
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [selectedTypes, setSelectedTypes] = useState([]);
  const [selectedFaixas, setSelectedFaixas] = useState([]);
  const [comparisonMode, setComparisonMode] = useState("month");
  const [comparisonPeriodA, setComparisonPeriodA] = useState("");
  const [comparisonPeriodB, setComparisonPeriodB] = useState("");
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);
  const [modalState, setModalState] = useState(null);
  const [adminOpen, setAdminOpen] = useState(false);

  useEffect(() => {
    async function load() {
      if (isFirstLoad.current) setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/finance/dashboard");
        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload.message || "Falha ao carregar os dados da API local.");
        }

        setData(payload);
      } catch (loadError) {
        setError(loadError.message || "Falha ao carregar os dados.");
      } finally {
        setLoading(false);
        isFirstLoad.current = false;
      }
    }
    load();
  }, [lastRefresh]);

  useEffect(() => {
    if (!supabase) return;
    const refresh = () => setLastRefresh(Date.now());
    const channel = supabase
      .channel("dashboard-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "service_records" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "receivable_records" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "portfolio_records" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "reimbursement_records" }, refresh)
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, []);

  const raw = data?.raw || {};
  const monthOptions = useMemo(
    () =>
      [...new Set([...(raw.serviceRecords || []).map((item) => item.month), ...(raw.receivableRecords || []).map((item) => item.month)])]
        .filter(Boolean)
        .sort(),
    [raw]
  );
  const yearOptions = useMemo(() => [...new Set(monthOptions.map((item) => getYear(item)))].filter(Boolean).sort(), [monthOptions]);
  const calendarMonthOptions = useMemo(
    () => [...new Set(monthOptions.map((item) => getMonthNumber(item)))].filter(Boolean).sort(),
    [monthOptions]
  );
  const companyOptions = useMemo(() => [...new Set((raw.serviceRecords || []).map((item) => item.company))].filter(Boolean).sort(), [raw]);
  const typeOptions = useMemo(() => [...new Set((raw.serviceRecords || []).map((item) => item.type))].filter(Boolean).sort(), [raw]);
  const faixaOptions = useMemo(() => [...new Set((raw.serviceRecords || []).map((item) => item.faixa))].filter(Boolean).sort(), [raw]);

  const serviceRecords = useMemo(() => {
    const rows = raw.serviceRecords || [];
    return rows.filter(
      (item) =>
        (!selectedYears.length || selectedYears.includes(getYear(item.month))) &&
        (!selectedCalendarMonths.length || selectedCalendarMonths.includes(getMonthNumber(item.month))) &&
        (!selectedCompanies.length || selectedCompanies.includes(item.company)) &&
        (!selectedTypes.length || selectedTypes.includes(item.type)) &&
        (!selectedFaixas.length || selectedFaixas.includes(item.faixa))
    );
  }, [raw, selectedYears, selectedCalendarMonths, selectedCompanies, selectedTypes, selectedFaixas]);

  const serviceMonths = useMemo(() => [...new Set(serviceRecords.map((item) => item.month))].sort(), [serviceRecords]);
  const comparisonPeriods = useMemo(
    () => (comparisonMode === "year" ? yearOptions : serviceMonths),
    [comparisonMode, yearOptions, serviceMonths]
  );

  useEffect(() => {
    if (!comparisonPeriods.length) return;

    const latest = comparisonPeriods.at(-1) || "";
    const previous = comparisonPeriods.at(-2) || latest;

    setComparisonPeriodA((current) => (comparisonPeriods.includes(current) ? current : latest));
    setComparisonPeriodB((current) => (comparisonPeriods.includes(current) ? current : previous));
  }, [comparisonPeriods]);

  const overview = useMemo(() => {
    const serviceRevenue = sum(serviceRecords, (item) => item.revenue);
    const recurrentRevenue = sum(serviceRecords.filter((item) => item.type === "Recorrente"), (item) => item.revenue);
    const pontualRevenue = serviceRevenue - recurrentRevenue;
    return {
      serviceRevenue,
      recurrentRevenue,
      pontualRevenue,
      recurrentPct: serviceRevenue ? (recurrentRevenue / serviceRevenue) * 100 : 0,
      activeClients: new Set(serviceRecords.map((item) => item.client)).size,
      contracts: serviceRecords.length,
      avgTicket: serviceRecords.length ? serviceRevenue / serviceRecords.length : 0,
    };
  }, [serviceRecords]);

  const companyRows = useMemo(
    () =>
      topN(
        [...groupBy(serviceRecords, (item) => item.company)].map(([name, rows]) => ({
          id: name,
          name,
          revenue: sum(rows, (item) => item.revenue),
          contracts: rows.length,
          clients: new Set(rows.map((item) => item.client)).size,
          ticket: rows.length ? sum(rows, (item) => item.revenue) / rows.length : 0
        })),
        8,
        "revenue"
      ),
    [serviceRecords]
  );

  const topCompanyKeys = companyRows.slice(0, 4).map((item) => item.name);
  const serviceMonthly = useMemo(
    () =>
      serviceMonths.map((month) => {
        const scoped = serviceRecords.filter((item) => item.month === month);
        const row = { month, label: formatMonthLabel(month), revenue: sum(scoped, (item) => item.revenue) };
        for (const company of topCompanyKeys) row[company] = sum(scoped.filter((item) => item.company === company), (item) => item.revenue);
        return row;
      }),
    [serviceMonths, serviceRecords, topCompanyKeys]
  );

  const annualRevenue = useMemo(
    () =>
      yearOptions.map((year) => {
        const scoped = serviceRecords.filter((item) => getYear(item.month) === year);
        return {
          year,
          label: year,
          revenue: sum(scoped, (item) => item.revenue),
          contracts: scoped.length,
          clients: new Set(scoped.map((item) => item.client)).size
        };
      }),
    [yearOptions, serviceRecords]
  );

  const ticketByMonth = useMemo(
    () =>
      serviceMonths.map((month) => {
        const scoped = serviceRecords.filter((item) => item.month === month);
        const row = { month, label: formatMonthLabel(month), total: scoped.length ? sum(scoped, (item) => item.revenue) / scoped.length : 0 };
        for (const company of topCompanyKeys) {
          const companyScoped = scoped.filter((item) => item.company === company);
          row[company] = companyScoped.length ? sum(companyScoped, (item) => item.revenue) / companyScoped.length : 0;
        }
        return row;
      }),
    [serviceMonths, serviceRecords, topCompanyKeys]
  );

  const typeMix = useMemo(
    () => {
      const totalRevenue = sum(serviceRecords, (item) => item.revenue);
      return topN(
        [...groupBy(serviceRecords, (item) => item.type)].map(([name, rows]) => {
          const value = sum(rows, (item) => item.revenue);
          return {
            name,
            value,
            count: rows.length,
            share: totalRevenue ? (value / totalRevenue) * 100 : 0,
            label: `${name} (${percent(totalRevenue ? (value / totalRevenue) * 100 : 0)})`
          };
        }),
        8,
        "value"
      );
    },
    [serviceRecords]
  );
  const monthlyTypeComparison = useMemo(
    () =>
      serviceMonths.map((month) => {
        const scoped = serviceRecords.filter((item) => item.month === month);
        const row = { month, label: formatMonthLabel(month) };
        for (const type of typeOptions) {
          row[type] = sum(scoped.filter((item) => item.type === type), (item) => item.revenue);
        }
        return row;
      }),
    [serviceMonths, serviceRecords, typeOptions]
  );
  const productRevenue = useMemo(
    () => topN([...groupBy(serviceRecords, (item) => item.product)].map(([name, rows]) => ({ name, value: sum(rows, (item) => item.revenue), contracts: rows.length })), 12, "value"),
    [serviceRecords]
  );
  const faixaFromService = useMemo(
    () => topN([...groupBy(serviceRecords, (item) => item.faixa || "Não classificado")].map(([name, rows]) => ({ name, value: sum(rows, (item) => item.revenue), clients: new Set(rows.map((item) => item.client)).size, contracts: rows.length })), 10, "value"),
    [serviceRecords]
  );
  const sazonalidade = useMemo(
    () => ["01","02","03","04","05","06","07","08","09","10","11","12"].map((m) => {
      const scoped = serviceRecords.filter((item) => getMonthNumber(item.month) === m);
      return { month: m, label: formatCalendarMonth(m), revenue: sum(scoped, (item) => item.revenue), contracts: scoped.length };
    }).filter((item) => item.contracts > 0),
    [serviceRecords]
  );
  const topClients = useMemo(
    () => topN([...groupBy(serviceRecords, (item) => item.client)].map(([name, rows]) => ({ id: name, name, revenue: sum(rows, (item) => item.revenue), contracts: rows.length, companies: new Set(rows.map((item) => item.company)).size })), 15, "revenue"),
    [serviceRecords]
  );
  const cpfFromService = useMemo(
    () => topN([...groupBy(serviceRecords, (item) => item.contract || "")].map(([name, rows]) => ({ id: name || "Sem CPF", name: name || "Sem CPF", revenue: sum(rows, (item) => item.revenue), clients: new Set(rows.map((item) => item.client)).size, contracts: rows.length })).filter((item) => item.name !== "Sem CPF"), 15, "revenue"),
    [serviceRecords]
  );
  const ticketByProduct = useMemo(
    () => topN([...groupBy(serviceRecords, (item) => item.product)].map(([name, rows]) => ({ id: name, name, ticket: rows.length ? sum(rows, (item) => item.revenue) / rows.length : 0, revenue: sum(rows, (item) => item.revenue), contracts: rows.length, clients: new Set(rows.map((item) => item.client)).size })), 12, "revenue"),
    [serviceRecords]
  );
  const comparisonLabel = comparisonMode === "year" ? "ano" : "mes";
  const compareLabel = (value) => (comparisonMode === "year" ? value : formatMonthLabel(value));
  const periodRowsA = useMemo(
    () =>
      serviceRecords.filter((item) =>
        comparisonMode === "year" ? getYear(item.month) === comparisonPeriodA : item.month === comparisonPeriodA
      ),
    [serviceRecords, comparisonMode, comparisonPeriodA]
  );
  const periodRowsB = useMemo(
    () =>
      serviceRecords.filter((item) =>
        comparisonMode === "year" ? getYear(item.month) === comparisonPeriodB : item.month === comparisonPeriodB
      ),
    [serviceRecords, comparisonMode, comparisonPeriodB]
  );
  const totalComparison = useMemo(
    () => buildVariation(sum(periodRowsA, (item) => item.revenue), sum(periodRowsB, (item) => item.revenue)),
    [periodRowsA, periodRowsB]
  );
  const companyComparison = useMemo(
    () =>
      topN(
        [...new Set([...periodRowsA.map((item) => item.company), ...periodRowsB.map((item) => item.company)])]
          .filter(Boolean)
          .map((name) => {
            const current = sum(periodRowsA.filter((item) => item.company === name), (item) => item.revenue);
            const previous = sum(periodRowsB.filter((item) => item.company === name), (item) => item.revenue);
            return {
              id: name,
              name,
              ...buildVariation(current, previous)
            };
          }),
        12,
        "current"
      ),
    [periodRowsA, periodRowsB]
  );
  const typeComparison = useMemo(
    () =>
      topN(
        [...new Set([...periodRowsA.map((item) => item.type), ...periodRowsB.map((item) => item.type)])]
          .filter(Boolean)
          .map((name) => {
            const current = sum(periodRowsA.filter((item) => item.type === name), (item) => item.revenue);
            const previous = sum(periodRowsB.filter((item) => item.type === name), (item) => item.revenue);
            return {
              id: name,
              name,
              ...buildVariation(current, previous)
            };
          }),
        12,
        "current"
      ),
    [periodRowsA, periodRowsB]
  );
  const comparisonHighlights = useMemo(
    () => [
      { id: "current", label: compareLabel(comparisonPeriodA), value: totalComparison.current },
      { id: "previous", label: compareLabel(comparisonPeriodB), value: totalComparison.previous },
      { id: "delta", label: "Variacao R$", value: totalComparison.delta },
      { id: "deltaPct", label: "Variacao %", value: totalComparison.deltaPct }
    ],
    [comparisonPeriodA, comparisonPeriodB, totalComparison]
  );
  const consecutiveComparisons = useMemo(() => {
    const periods = serviceMonths;
    return periods.slice(1).map((period, index) => {
      const current = sum(serviceRecords.filter((item) => item.month === period), (item) => item.revenue);
      const previousPeriod = periods[index];
      const previous = sum(serviceRecords.filter((item) => item.month === previousPeriod), (item) => item.revenue);
      return {
        id: `${previousPeriod}-${period}`,
        currentPeriod: period,
        previousPeriod,
        currentLabel: formatMonthLabel(period),
        previousLabel: formatMonthLabel(previousPeriod),
        ...buildVariation(current, previous)
      };
    });
  }, [serviceMonths, serviceRecords]);
  const biggestDrop = useMemo(
    () => [...consecutiveComparisons].sort((a, b) => a.delta - b.delta)[0] || null,
    [consecutiveComparisons]
  );
  const biggestRise = useMemo(
    () => [...consecutiveComparisons].sort((a, b) => b.delta - a.delta)[0] || null,
    [consecutiveComparisons]
  );
  const momGrowthSeries = useMemo(
    () => consecutiveComparisons.map((item) => ({ ...item, pct: item.deltaPct })),
    [consecutiveComparisons]
  );
  const leadCompany = companyRows[0] || null;
  const leadClient = topClients[0] || null;
  const topProduct = productRevenue[0] || null;
  const lastMomChange = consecutiveComparisons.at(-1) || null;

  const serviceColumns = [
    { key: "month", label: "Mes" },
    { key: "company", label: "Empresa", render: (value) => shorten(value, 18) },
    { key: "client", label: "Cliente", render: (value) => shorten(value, 32) },
    { key: "product", label: "Servico", render: (value) => shorten(value, 28) },
    { key: "type", label: "Tipo" },
    { key: "faixa", label: "Faixa" },
    { key: "revenue", label: "Receita", render: (value) => currency(value) }
  ];
  const comparisonColumns = [
    { key: "name", label: "Grupo", render: (value) => shorten(value, 24) },
    { key: "previous", label: compareLabel(comparisonPeriodB), render: (value) => currency(value) },
    { key: "current", label: compareLabel(comparisonPeriodA), render: (value) => currency(value) },
    { key: "delta", label: "Variacao R$", render: (value) => currency(value) },
    { key: "deltaPct", label: "Variacao %", render: (value) => percent(value) }
  ];
  const periodChangeColumns = [
    { key: "previousLabel", label: "Periodo anterior" },
    { key: "currentLabel", label: "Periodo atual" },
    { key: "previous", label: "Anterior", render: (value) => currency(value) },
    { key: "current", label: "Atual", render: (value) => currency(value) },
    { key: "delta", label: "Variacao R$", render: (value) => currency(value) },
    { key: "deltaPct", label: "Variacao %", render: (value) => percent(value) }
  ];

  function openRowsModal(title, subtitle, rows, columns, highlights = []) {
    setModalState({
      title,
      subtitle,
      highlights,
      content: (
        <div className="table-wrap modal-table">
          <table>
            <thead>
              <tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={row.id || `${title}-${rowIndex}`}>
                  {columns.map((column) => <td key={column.key}>{column.render ? column.render(row[column.key], row) : row[column.key]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    });
  }

  if (loading) {
    return (
      <div className="app-shell loading-state">
        <div className="panel hero-card">
          <span className="eyebrow">Carregando</span>
          <h1>Montando o dashboard a partir da planilha.</h1>
          <p>Consolidando servicos, faturamento, fluxo, ticket, CPF contrato e reembolsos.</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="app-shell loading-state">
        <div className="panel hero-card">
          <span className="eyebrow">Erro</span>
          <h1>Falha ao carregar o dashboard.</h1>
          <p>{error || "Sem dados disponiveis."}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="app-shell">

        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section className="hero-grid">
          <article className="panel hero-card hero-main">
            <div className="hero-brand">
              <img src={companyLogo} alt="Logo" className="hero-logo" />
              <div>
                <span className="eyebrow">Dashboard financeiro consolidado</span>
                <p>{data.source === "supabase" ? "Banco de dados Supabase" : `Planilha ${data.workbook}`} · {integer(serviceRecords.length)} registros no recorte</p>
              </div>
            </div>
            <h1>Visao completa de receita, clientes, produtos e desempenho comercial.</h1>
            <div className="hero-tags">
              <span className="tag">{integer(serviceRecords.length)} contratos</span>
              <span className="tag">{integer(overview.activeClients)} clientes ativos</span>
              <span className="tag">{integer(companyRows.length)} empresas</span>
              <span className="tag">{integer(productRevenue.length)} produtos/servicos</span>
              <span className="tag">{integer(serviceMonths.length)} meses de historico</span>
            </div>
          </article>
          <article className="panel hero-card hero-side">
            <span className="eyebrow">Sincronizacao</span>
            <h2>Ultima atualizacao</h2>
            <strong>{dateTime(data.updatedAt)}</strong>
            <p>{data.source === "supabase" ? "Dados carregados do Supabase." : "Dados carregados pela API local a partir da planilha."}</p>
            <button className="ghost-btn" style={{ marginTop: 12 }} onClick={() => setAdminOpen(true)}>
              Atualizar base
            </button>
          </article>
        </section>

        {/* ── Filtros ───────────────────────────────────────────────────── */}
        <section className={`panel filters-panel ${filtersCollapsed ? "collapsed" : ""}`}>
          <div className="filters-header">
            <SectionTitle
              eyebrow="Filtros"
              title="Recorte ativo do dashboard"
              text="Filtre por ano, mes, empresa, tipo ou faixa para recalcular todos os indicadores."
              meta={`${selectedYears.length + selectedCalendarMonths.length + selectedCompanies.length + selectedTypes.length + selectedFaixas.length} filtros ativos`}
            />
            <div className="filters-actions">
              <button className="ghost-btn" onClick={() => setFiltersCollapsed((c) => !c)}>
                {filtersCollapsed ? "Expandir" : "Recolher"}
              </button>
              <button className="ghost-btn" onClick={() => { setSelectedYears([]); setSelectedCalendarMonths([]); setSelectedCompanies([]); setSelectedTypes([]); setSelectedFaixas([]); }}>
                Limpar
              </button>
            </div>
          </div>
          {!filtersCollapsed && (
            <div className="filter-toolbar">
              <FilterGroup label="Anos" options={[...yearOptions].reverse()} selected={selectedYears} onToggle={(v) => setSelectedYears((c) => toggleValue(c, v))} limit={8} />
              <FilterGroup label="Mes do calendario" options={calendarMonthOptions} selected={selectedCalendarMonths} onToggle={(v) => setSelectedCalendarMonths((c) => toggleValue(c, v))} limit={12} formatOption={formatCalendarMonth} />
              <FilterGroup label="Empresas" options={companyOptions} selected={selectedCompanies} onToggle={(v) => setSelectedCompanies((c) => toggleValue(c, v))} />
              <FilterGroup label="Tipo" options={typeOptions} selected={selectedTypes} onToggle={(v) => setSelectedTypes((c) => toggleValue(c, v))} limit={8} />
              <FilterGroup label="Faixa de faturamento" options={faixaOptions} selected={selectedFaixas} onToggle={(v) => setSelectedFaixas((c) => toggleValue(c, v))} limit={10} />
            </div>
          )}
        </section>

        {/* ── KPIs ─────────────────────────────────────────────────────── */}
        <section className="metrics-grid">
          <MetricCard
            label="Receita total"
            value={currency(overview.serviceRevenue)}
            meta={`${integer(overview.contracts)} contratos`}
            onClick={() => openRowsModal("Receita total", "Todos os registros no recorte atual.", serviceRecords, serviceColumns, [{ label: "Receita", value: currency(overview.serviceRevenue) }, { label: "Contratos", value: integer(overview.contracts) }])}
          />
          <MetricCard
            label="Receita recorrente"
            value={currency(overview.recurrentRevenue)}
            meta={`${percent(overview.recurrentPct)} da receita total`}
            onClick={() => openRowsModal("Receita recorrente", "Registros do tipo Recorrente.", serviceRecords.filter((r) => r.type === "Recorrente"), serviceColumns, [{ label: "Receita", value: currency(overview.recurrentRevenue) }, { label: "Participacao", value: percent(overview.recurrentPct) }])}
          />
          <MetricCard
            label="Receita pontual"
            value={currency(overview.pontualRevenue)}
            meta={`${percent(overview.serviceRevenue ? (overview.pontualRevenue / overview.serviceRevenue) * 100 : 0)} da receita total`}
            onClick={() => openRowsModal("Receita pontual", "Registros nao recorrentes.", serviceRecords.filter((r) => r.type !== "Recorrente"), serviceColumns, [{ label: "Receita", value: currency(overview.pontualRevenue) }])}
          />
          <MetricCard
            label="Clientes ativos"
            value={integer(overview.activeClients)}
            meta="Clientes unicos no recorte"
            onClick={() => openRowsModal("Clientes ativos", "Top clientes por receita.", topClients, [{ key: "name", label: "Cliente", render: (v) => shorten(v, 38) }, { key: "revenue", label: "Receita", render: (v) => currency(v) }, { key: "contracts", label: "Contratos" }, { key: "companies", label: "Empresas" }], [{ label: "Clientes", value: integer(overview.activeClients) }])}
          />
          <MetricCard
            label="Ticket medio"
            value={currency(overview.avgTicket)}
            meta="Receita / contrato"
            onClick={() => openRowsModal("Ticket medio por mes", "Evolucao do ticket medio mensal.", ticketByMonth, [{ key: "label", label: "Mes" }, { key: "total", label: "Ticket medio", render: (v) => currency(v) }], [{ label: "Ticket medio", value: currency(overview.avgTicket) }])}
          />
          <MetricCard
            label="Contratos"
            value={integer(overview.contracts)}
            meta="Linhas na base filtrada"
            onClick={() => openRowsModal("Contratos", "Linhas detalhadas da base no recorte.", serviceRecords, serviceColumns, [{ label: "Contratos", value: integer(overview.contracts) }])}
          />
          <MetricCard
            label="Empresas"
            value={integer(companyRows.length)}
            meta="Empresas com receita no recorte"
            onClick={() => openRowsModal("Empresas", "Resumo por empresa.", companyRows, [{ key: "name", label: "Empresa" }, { key: "revenue", label: "Receita", render: (v) => currency(v) }, { key: "contracts", label: "Contratos" }, { key: "clients", label: "Clientes" }, { key: "ticket", label: "Ticket", render: (v) => currency(v) }], [{ label: "Empresas", value: integer(companyRows.length) }])}
          />
          <MetricCard
            label="Variacao ultimo mes"
            value={lastMomChange ? percent(lastMomChange.deltaPct) : "-"}
            meta={lastMomChange ? `${lastMomChange.previousLabel} → ${lastMomChange.currentLabel}` : "Sem historico"}
            onClick={() => openRowsModal("Variacao mes a mes", "Historico de comparativos mensais consecutivos.", consecutiveComparisons, periodChangeColumns, [{ label: "Maior alta", value: biggestRise ? currency(biggestRise.delta) : "-" }, { label: "Maior queda", value: biggestDrop ? currency(biggestDrop.delta) : "-" }])}
          />
        </section>

        {/* ── Comparativo entre periodos ────────────────────────────────── */}
        <section className="panel comparison-panel">
          <SectionTitle
            eyebrow="Comparativos"
            title="Comparacao entre periodos"
            text="Selecione dois meses ou dois anos para comparar receita total, por empresa e por tipo."
            meta={`${comparisonPeriods.length} periodos disponiveis`}
          />
          <div className="comparison-toolbar">
            <div className="mode-toggle">
              <button className={`filter-chip ${comparisonMode === "month" ? "active" : ""}`} onClick={() => setComparisonMode("month")}>Mes a mes</button>
              <button className={`filter-chip ${comparisonMode === "year" ? "active" : ""}`} onClick={() => setComparisonMode("year")}>Ano a ano</button>
            </div>
            <label className="select-field">
              <span>Periodo atual</span>
              <select value={comparisonPeriodA} onChange={(e) => setComparisonPeriodA(e.target.value)}>
                {comparisonPeriods.map((p) => <option key={`a-${p}`} value={p}>{compareLabel(p)}</option>)}
              </select>
            </label>
            <label className="select-field">
              <span>Periodo de comparacao</span>
              <select value={comparisonPeriodB} onChange={(e) => setComparisonPeriodB(e.target.value)}>
                {comparisonPeriods.map((p) => <option key={`b-${p}`} value={p}>{compareLabel(p)}</option>)}
              </select>
            </label>
          </div>
          <div className="comparison-cards">
            {comparisonHighlights.map((item) => (
              <article key={item.id} className={`comparison-card ${item.id === "delta" || item.id === "deltaPct" ? variationTone(totalComparison.delta) : ""}`}>
                <span>{item.label}</span>
                <strong>{item.id === "deltaPct" ? percent(item.value) : currency(item.value)}</strong>
                {item.id === "delta" ? <small>{variationLabel(totalComparison.delta)}</small> : null}
              </article>
            ))}
          </div>
        </section>

        {/* ── Resumo executivo ─────────────────────────────────────────── */}
        <section className="summary-strip">
          <article className="panel summary-card">
            <span className="eyebrow">Resumo executivo</span>
            <h3>Empresa lider</h3>
            <strong>{leadCompany ? leadCompany.name : "-"}</strong>
            <p>{leadCompany ? `${currency(leadCompany.revenue)} · ${integer(leadCompany.clients)} clientes · ticket ${currency(leadCompany.ticket)}` : "Sem dados."}</p>
          </article>
          <article className="panel summary-card">
            <span className="eyebrow">Resumo executivo</span>
            <h3>Cliente lider</h3>
            <strong>{leadClient ? shorten(leadClient.name, 36) : "-"}</strong>
            <p>{leadClient ? `${currency(leadClient.revenue)} em ${integer(leadClient.contracts)} contratos · ${integer(leadClient.companies)} empresa(s).` : "Sem dados."}</p>
          </article>
          <article className="panel summary-card">
            <span className="eyebrow">Resumo executivo</span>
            <h3>Produto/servico lider</h3>
            <strong>{topProduct ? shorten(topProduct.name, 36) : "-"}</strong>
            <p>{topProduct ? `${currency(topProduct.value)} em ${integer(topProduct.contracts)} contratos.` : "Sem dados."}</p>
          </article>
        </section>

        <section className="summary-strip">
          <article className={`panel summary-card ${biggestRise ? variationTone(biggestRise.delta) : ""}`}>
            <span className="eyebrow">Movimento</span>
            <h3>Maior alta sequencial</h3>
            <strong>{biggestRise ? `${biggestRise.previousLabel} → ${biggestRise.currentLabel}` : "-"}</strong>
            <p>{biggestRise ? `${currency(biggestRise.delta)} (${percent(biggestRise.deltaPct)}).` : "Sem historico suficiente."}</p>
          </article>
          <article className={`panel summary-card ${biggestDrop ? variationTone(biggestDrop.delta) : ""}`}>
            <span className="eyebrow">Movimento</span>
            <h3>Maior queda sequencial</h3>
            <strong>{biggestDrop ? `${biggestDrop.previousLabel} → ${biggestDrop.currentLabel}` : "-"}</strong>
            <p>{biggestDrop ? `${currency(biggestDrop.delta)} (${percent(biggestDrop.deltaPct)}).` : "Sem historico suficiente."}</p>
          </article>
          <article className={`panel summary-card ${variationTone(totalComparison.delta)}`}>
            <span className="eyebrow">Comparativo selecionado</span>
            <h3>{`Faturamento ${comparisonLabel} a ${comparisonLabel}`}</h3>
            <strong>{variationLabel(totalComparison.delta)}</strong>
            <p>{`${compareLabel(comparisonPeriodA)} vs ${compareLabel(comparisonPeriodB)}: ${currency(totalComparison.delta)} (${percent(totalComparison.deltaPct)}).`}</p>
          </article>
        </section>

        {/* ── Evolucao temporal ────────────────────────────────────────── */}
        <section className="dashboard-grid two-up">
          <ChartCard
            title="Faturamento mensal"
            text="Receita consolidada mes a mes no recorte ativo."
            meta={`${serviceMonthly.length} meses`}
            onDetail={() => openRowsModal("Faturamento mensal", "Consolidado mensal.", serviceMonthly, [{ key: "label", label: "Mes" }, { key: "revenue", label: "Faturamento", render: (v) => currency(v) }], [{ label: "Receita", value: currency(overview.serviceRevenue) }])}
          >
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={serviceMonthly}>
                <CartesianGrid stroke={COLORS.line} vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={74} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} />
                <Tooltip content={<DashboardTooltip />} />
                <Bar dataKey="revenue" name="Faturamento" fill={COLORS.blue} radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Faturamento anual"
            text="Consolidado por ano para visao executiva ampla."
            meta={`${annualRevenue.length} anos`}
            onDetail={() => openRowsModal("Faturamento anual", "Consolidado anual.", annualRevenue, [{ key: "label", label: "Ano" }, { key: "revenue", label: "Faturamento", render: (v) => currency(v) }, { key: "contracts", label: "Contratos" }, { key: "clients", label: "Clientes" }], [{ label: "Receita", value: currency(overview.serviceRevenue) }])}
          >
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={annualRevenue}>
                <CartesianGrid stroke={COLORS.line} vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} />
                <Tooltip content={<DashboardTooltip />} />
                <Bar dataKey="revenue" name="Faturamento anual" fill={COLORS.mint} radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </section>

        {/* ── Receita por empresa + Mix tipo ───────────────────────────── */}
        <section className="dashboard-grid feature-grid">
          <ChartCard
            title="Receita mensal por empresa"
            text="Evolucao das principais empresas no recorte ativo."
            meta={`${topCompanyKeys.length} empresas destacadas`}
            onDetail={() => openRowsModal("Receita por empresa", "Base detalhada do recorte.", serviceRecords, serviceColumns, [{ label: "Receita", value: currency(overview.serviceRevenue) }])}
          >
            <ResponsiveContainer width="100%" height={340}>
              <AreaChart data={serviceMonthly}>
                <CartesianGrid stroke={COLORS.line} vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} />
                <Tooltip content={<DashboardTooltip />} />
                <Legend />
                <Area type="monotone" dataKey="revenue" name="Receita total" stroke={COLORS.blueDeep} fill="rgba(23,59,111,.16)" />
                {topCompanyKeys.map((company, i) => (
                  <Area key={company} type="monotone" dataKey={company} name={company} stroke={SERIES[i % SERIES.length]} fillOpacity={0} />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Mix por tipo"
            text="Distribuicao percentual entre Recorrente, Pontual e demais tipos."
            meta={`${typeMix.length} tipos`}
            onDetail={() => openRowsModal("Mix por tipo", "Resumo por tipo.", typeMix, [{ key: "name", label: "Tipo" }, { key: "value", label: "Receita", render: (v) => currency(v) }, { key: "share", label: "Participacao", render: (v) => percent(v) }, { key: "count", label: "Contratos" }], [{ label: "Receita", value: currency(overview.serviceRevenue) }])}
          >
            <ResponsiveContainer width="100%" height={340}>
              <PieChart>
                <Pie
                  data={typeMix}
                  dataKey="value"
                  nameKey="label"
                  innerRadius={74}
                  outerRadius={118}
                  paddingAngle={4}
                  labelLine={false}
                  label={({ percent: p }) => percent((p || 0) * 100)}
                  onClick={(entry) => openRowsModal(`Tipo ${entry.name}`, "Registros do tipo selecionado.", serviceRecords.filter((r) => r.type === entry.name), serviceColumns, [{ label: "Receita", value: currency(entry.value) }, { label: "Participacao", value: percent(entry.share) }])}
                >
                  {typeMix.map((entry, i) => <Cell key={entry.name} fill={SERIES[i % SERIES.length]} />)}
                </Pie>
                <Tooltip content={<TypeMixTooltip />} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        </section>

        {/* ── Tipo no tempo + Variacao M/M ─────────────────────────────── */}
        <section className="dashboard-grid two-up">
          <ChartCard
            title="Receita por tipo no tempo"
            text="Comparativo mensal empilhado entre Recorrente, Pontual e demais tipos."
            meta={`${typeOptions.length} tipos`}
            onDetail={() => openRowsModal("Receita por tipo", "Consolidado mensal por tipo.", monthlyTypeComparison, [{ key: "label", label: "Mes" }, ...typeOptions.slice(0, 6).map((t) => ({ key: t, label: t, render: (v) => currency(v) }))], [{ label: "Tipos", value: integer(typeOptions.length) }])}
          >
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={monthlyTypeComparison}>
                <CartesianGrid stroke={COLORS.line} vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={74} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} />
                <Tooltip content={<DashboardTooltip />} />
                <Legend />
                {typeOptions.slice(0, 4).map((type, i) => (
                  <Bar key={type} dataKey={type} stackId="types" name={type} fill={SERIES[i % SERIES.length]} radius={i === typeOptions.slice(0, 4).length - 1 ? [8, 8, 0, 0] : [0, 0, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Variacao mes a mes (R$)"
            text="Delta de receita entre meses consecutivos — destaca aceleracao e queda."
            meta={`${consecutiveComparisons.length} comparacoes`}
            onDetail={() => openRowsModal("Variacao M/M", "Historico de variacoes mensais.", consecutiveComparisons, periodChangeColumns, [{ label: "Maior alta", value: biggestRise ? currency(biggestRise.delta) : "-" }, { label: "Maior queda", value: biggestDrop ? currency(biggestDrop.delta) : "-" }])}
          >
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={consecutiveComparisons}>
                <CartesianGrid stroke={COLORS.line} vertical={false} />
                <XAxis dataKey="currentLabel" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={74} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} />
                <Tooltip content={<DashboardTooltip formatter={currency} />} />
                <Line type="monotone" dataKey="delta" name="Variacao R$" stroke={COLORS.coral} strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </section>

        {/* ── Sazonalidade + Faixa de faturamento ──────────────────────── */}
        <section className="dashboard-grid two-up">
          <ChartCard
            title="Sazonalidade"
            text="Receita acumulada por mes do calendario — revela padrao sazonal independente do ano."
            meta={`${sazonalidade.length} meses com dados`}
            onDetail={() => openRowsModal("Sazonalidade", "Receita por mes do calendario.", sazonalidade, [{ key: "label", label: "Mes" }, { key: "revenue", label: "Receita", render: (v) => currency(v) }, { key: "contracts", label: "Contratos" }], [])}
          >
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={sazonalidade}>
                <CartesianGrid stroke={COLORS.line} vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={74} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} />
                <Tooltip content={<DashboardTooltip />} />
                <Bar dataKey="revenue" name="Receita acumulada" fill={COLORS.violet} radius={[10, 10, 0, 0]}>
                  {sazonalidade.map((entry, i) => <Cell key={entry.month} fill={SERIES[i % SERIES.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Faixa de faturamento"
            text="Distribuicao da receita por faixa de faturamento dos clientes."
            meta={`${faixaFromService.length} faixas`}
            onDetail={() => openRowsModal("Faixa de faturamento", "Receita e clientes por faixa.", faixaFromService, [{ key: "name", label: "Faixa" }, { key: "value", label: "Receita", render: (v) => currency(v) }, { key: "clients", label: "Clientes" }, { key: "contracts", label: "Contratos" }], [{ label: "Faixas", value: integer(faixaFromService.length) }])}
          >
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={faixaFromService} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid stroke={COLORS.line} horizontal={false} />
                <XAxis type="number" tickFormatter={compact} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} tickFormatter={(v) => shorten(v, 16)} />
                <Tooltip content={<DashboardTooltip />} />
                <Bar dataKey="value" name="Receita" radius={[0, 10, 10, 0]} onClick={(entry) => openRowsModal(`Faixa ${entry.name}`, "Registros da faixa selecionada.", serviceRecords.filter((r) => (r.faixa || "Nao classificado") === entry.name), serviceColumns, [{ label: "Receita", value: currency(entry.value) }, { label: "Clientes", value: integer(entry.clients) }])}>
                  {faixaFromService.map((entry, i) => <Cell key={entry.name} fill={SERIES[i % SERIES.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </section>

        {/* ── Top empresas + Top produtos ──────────────────────────────── */}
        <section className="dashboard-grid two-up">
          <ChartCard
            title="Empresas com maior receita"
            text="Concentracao de receita por empresa no recorte ativo."
            meta="Top 8"
            onDetail={() => openRowsModal("Empresas", "Resumo por empresa.", companyRows, [{ key: "name", label: "Empresa" }, { key: "revenue", label: "Receita", render: (v) => currency(v) }, { key: "contracts", label: "Contratos" }, { key: "clients", label: "Clientes" }, { key: "ticket", label: "Ticket medio", render: (v) => currency(v) }], [{ label: "Empresas", value: integer(companyRows.length) }])}
          >
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={companyRows} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid stroke={COLORS.line} horizontal={false} />
                <XAxis type="number" tickFormatter={compact} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" width={100} tickLine={false} axisLine={false} />
                <Tooltip content={<DashboardTooltip />} />
                <Bar dataKey="revenue" name="Receita" radius={[0, 10, 10, 0]} onClick={(entry) => openRowsModal(`Empresa ${entry.name}`, "Registros da empresa.", serviceRecords.filter((r) => r.company === entry.name), serviceColumns, [{ label: "Receita", value: currency(entry.revenue) }])}>
                  {companyRows.map((entry, i) => <Cell key={entry.name} fill={SERIES[i % SERIES.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Produtos e servicos"
            text="Top produtos por receita consolidada no recorte ativo."
            meta="Top 12"
            onDetail={() => openRowsModal("Produtos e servicos", "Resumo por produto.", productRevenue, [{ key: "name", label: "Produto/Servico" }, { key: "value", label: "Receita", render: (v) => currency(v) }, { key: "contracts", label: "Contratos" }], [{ label: "Produtos", value: integer(productRevenue.length) }])}
          >
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={productRevenue}>
                <CartesianGrid stroke={COLORS.line} vertical={false} />
                <XAxis dataKey="name" tickFormatter={(v) => shorten(v, 16)} tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={74} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} />
                <Tooltip content={<DashboardTooltip />} />
                <Bar dataKey="value" name="Receita" radius={[10, 10, 0, 0]} onClick={(entry) => openRowsModal(`Produto ${entry.name}`, "Registros do produto.", serviceRecords.filter((r) => r.product === entry.name), serviceColumns, [{ label: "Receita", value: currency(entry.value) }])}>
                  {productRevenue.map((entry, i) => <Cell key={entry.name} fill={SERIES[i % SERIES.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </section>

        {/* ── Ticket medio mensal + Crescimento % ─────────────────────── */}
        <section className="dashboard-grid two-up">
          <ChartCard
            title="Ticket medio mensal"
            text="Evolucao do ticket medio (receita / contratos) por mes e por empresa."
            meta={`${ticketByMonth.length} meses`}
            onDetail={() => openRowsModal("Ticket medio", "Ticket medio por mes.", ticketByMonth, [{ key: "label", label: "Mes" }, { key: "total", label: "Ticket medio", render: (v) => currency(v) }], [{ label: "Ticket medio", value: currency(overview.avgTicket) }])}
          >
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={ticketByMonth}>
                <CartesianGrid stroke={COLORS.line} vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={74} />
                <YAxis tickFormatter={compact} tickLine={false} axisLine={false} />
                <Tooltip content={<DashboardTooltip formatter={currency} />} />
                <Legend />
                <Line type="monotone" dataKey="total" name="Ticket medio" stroke={COLORS.blueDeep} strokeWidth={3} dot={{ r: 3 }} />
                {topCompanyKeys.slice(0, 3).map((company, i) => (
                  <Line key={company} type="monotone" dataKey={company} name={company} stroke={SERIES[i % SERIES.length]} strokeWidth={2} dot={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Crescimento M/M (%)"
            text="Variacao percentual da receita entre meses consecutivos."
            meta={`${momGrowthSeries.length} periodos`}
            onDetail={() => openRowsModal("Crescimento M/M", "Variacao percentual mensal.", momGrowthSeries, [{ key: "previousLabel", label: "Anterior" }, { key: "currentLabel", label: "Atual" }, { key: "deltaPct", label: "Variacao %", render: (v) => percent(v) }, { key: "delta", label: "Variacao R$", render: (v) => currency(v) }], [])}
          >
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={momGrowthSeries}>
                <CartesianGrid stroke={COLORS.line} vertical={false} />
                <XAxis dataKey="currentLabel" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={74} />
                <YAxis tickFormatter={(v) => `${v.toFixed(0)}%`} tickLine={false} axisLine={false} />
                <Tooltip content={<DashboardTooltip formatter={(v) => `${Number(v).toFixed(1)}%`} />} />
                <Bar dataKey="deltaPct" name="Crescimento %" radius={[6, 6, 0, 0]}>
                  {momGrowthSeries.map((entry, i) => <Cell key={i} fill={entry.deltaPct >= 0 ? COLORS.mint : COLORS.coral} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </section>

        {/* ── Comparativos por empresa e tipo ──────────────────────────── */}
        <section className="dashboard-grid two-up">
          <SimpleTable
            title="Comparativo por empresa"
            text={`Receita por empresa em ${compareLabel(comparisonPeriodA)} vs ${compareLabel(comparisonPeriodB)}.`}
            columns={comparisonColumns}
            rows={companyComparison}
            onRowClick={(row) => openRowsModal(`Empresa ${row.name}`, "Registros nos dois periodos.", [...periodRowsB.filter((r) => r.company === row.name), ...periodRowsA.filter((r) => r.company === row.name)], serviceColumns, [{ label: compareLabel(comparisonPeriodB), value: currency(row.previous) }, { label: compareLabel(comparisonPeriodA), value: currency(row.current) }, { label: "Variacao", value: `${currency(row.delta)} | ${percent(row.deltaPct)}` }])}
          />
          <SimpleTable
            title="Comparativo por tipo"
            text={`Receita por tipo em ${compareLabel(comparisonPeriodA)} vs ${compareLabel(comparisonPeriodB)}.`}
            columns={comparisonColumns}
            rows={typeComparison}
            onRowClick={(row) => openRowsModal(`Tipo ${row.name}`, "Registros nos dois periodos.", [...periodRowsB.filter((r) => r.type === row.name), ...periodRowsA.filter((r) => r.type === row.name)], serviceColumns, [{ label: compareLabel(comparisonPeriodB), value: currency(row.previous) }, { label: compareLabel(comparisonPeriodA), value: currency(row.current) }, { label: "Variacao", value: `${currency(row.delta)} | ${percent(row.deltaPct)}` }])}
          />
        </section>

        {/* ── Top clientes + CPF Contrato ───────────────────────────────── */}
        <section className="dashboard-grid two-up">
          <SimpleTable
            title="Top clientes"
            text="Clientes com maior receita no recorte ativo."
            columns={[
              { key: "name", label: "Cliente", render: (v) => shorten(v, 38) },
              { key: "revenue", label: "Receita", render: (v) => currency(v) },
              { key: "contracts", label: "Contratos" },
              { key: "companies", label: "Empresas" }
            ]}
            rows={topClients}
            onRowClick={(row) => openRowsModal(`Cliente ${row.name}`, "Registros do cliente.", serviceRecords.filter((r) => r.client === row.name), serviceColumns, [{ label: "Receita", value: currency(row.revenue) }, { label: "Contratos", value: integer(row.contracts) }])}
          />
          <SimpleTable
            title="CPF Contrato — desempenho comercial"
            text="Receita gerada por responsavel/contrato (CPF Contrato)."
            columns={[
              { key: "name", label: "CPF Contrato", render: (v) => shorten(v, 34) },
              { key: "revenue", label: "Receita", render: (v) => currency(v) },
              { key: "clients", label: "Clientes" },
              { key: "contracts", label: "Contratos" }
            ]}
            rows={cpfFromService}
            onRowClick={(row) => openRowsModal(`CPF Contrato ${row.name}`, "Registros do responsavel.", serviceRecords.filter((r) => r.contract === row.name), serviceColumns, [{ label: "Receita", value: currency(row.revenue) }, { label: "Clientes", value: integer(row.clients) }])}
          />
        </section>

        {/* ── Ticket por produto ───────────────────────────────────────── */}
        <section className="dashboard-grid two-up">
          <SimpleTable
            title="Ticket medio por produto/servico"
            text="Comparativo de ticket medio, receita total e numero de contratos por produto."
            columns={[
              { key: "name", label: "Produto/Servico", render: (v) => shorten(v, 32) },
              { key: "ticket", label: "Ticket medio", render: (v) => currency(v) },
              { key: "revenue", label: "Receita total", render: (v) => currency(v) },
              { key: "contracts", label: "Contratos" },
              { key: "clients", label: "Clientes" }
            ]}
            rows={ticketByProduct}
            onRowClick={(row) => openRowsModal(`Produto ${row.name}`, "Registros do produto.", serviceRecords.filter((r) => r.product === row.name), serviceColumns, [{ label: "Ticket medio", value: currency(row.ticket) }, { label: "Receita", value: currency(row.revenue) }])}
          />
          <SimpleTable
            title="Faixa de faturamento — detalhe"
            text="Receita e base de clientes segmentada por faixa de faturamento."
            columns={[
              { key: "name", label: "Faixa", render: (v) => shorten(v, 28) },
              { key: "value", label: "Receita", render: (v) => currency(v) },
              { key: "clients", label: "Clientes" },
              { key: "contracts", label: "Contratos" }
            ]}
            rows={faixaFromService}
            onRowClick={(row) => openRowsModal(`Faixa ${row.name}`, "Registros da faixa.", serviceRecords.filter((r) => (r.faixa || "Nao classificado") === row.name), serviceColumns, [{ label: "Receita", value: currency(row.value) }, { label: "Clientes", value: integer(row.clients) }])}
          />
        </section>

      </div>

      <DetailModal state={modalState} onClose={() => setModalState(null)} />
      {adminOpen && (
        <AdminPanel
          onClose={() => setAdminOpen(false)}
          onDone={() => { setAdminOpen(false); setLastRefresh(Date.now()); }}
        />
      )}
    </>
  );
}

export default App;
