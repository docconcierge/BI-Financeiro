-- ============================================================
-- PULSE BI FINANCEIRO — Schema Supabase
-- Cole este conteúdo no SQL Editor do Supabase e execute.
-- ============================================================

-- 1. Registros de serviços (Base Serviços)
create table if not exists service_records (
  id           text        primary key,
  month        text        not null,
  company      text        not null default '',
  client       text        not null default '',
  product      text        not null default '',
  type         text        not null default 'Não informado',
  revenue      numeric(14,2) not null default 0,
  price        numeric(14,2) not null default 0,
  contract     text        not null default '',
  faixa        text        not null default 'Não classificado',
  year         text        not null default '',
  quantity     numeric     not null default 0,
  imported_at  timestamptz not null default now()
);

-- 2. Registros de recebíveis (Base Receita)
create table if not exists receivable_records (
  id            text        primary key,
  month         text        not null,
  issue_date    text        not null default '',
  due_date      text        not null default '',
  payment_date  text        not null default '',
  invoice       text        not null default '',
  client        text        not null default '',
  type          text        not null default 'Não informado',
  company       text        not null default 'Não informado',
  notes         text        not null default '',
  delay_label   text        not null default '',
  delay_days    integer     not null default 0,
  billed        numeric(14,2) not null default 0,
  paid          numeric(14,2) not null default 0,
  difference    numeric(14,2) not null default 0,
  outstanding   numeric(14,2) not null default 0,
  status        text        not null default 'Em aberto',
  imported_at   timestamptz not null default now()
);

-- 3. Portfólio de clientes (Planilha2)
create table if not exists portfolio_records (
  id           text        primary key,
  company      text        not null default '',
  contract     text        not null default '',
  client       text        not null default '',
  total_value  numeric(14,2) not null default 0,
  value        numeric(14,2) not null default 0,
  faixa        text        not null default 'Não classificado',
  product      text        not null default '',
  type         text        not null default 'Não informado',
  imported_at  timestamptz not null default now()
);

-- 4. Reembolsos mensais (abas Janeiro, Fevereiro, Março...)
create table if not exists reimbursement_records (
  id            text        primary key,
  month         text        not null,
  company       text        not null default '',
  client        text        not null default '',
  expense_type  text        not null default 'Não informado',
  value         numeric(14,2) not null default 0,
  advance_date  text        not null default '',
  request_date  text        not null default '',
  paid_date     text        not null default '',
  notes         text        not null default '',
  imported_at   timestamptz not null default now()
);

-- Índices para performance
create index if not exists idx_service_month    on service_records(month);
create index if not exists idx_service_company  on service_records(company);
create index if not exists idx_receivable_month on receivable_records(month);
create index if not exists idx_reimburse_month  on reimbursement_records(month);

-- Ativar real-time para todas as tabelas
-- (Execute cada linha separadamente se alguma falhar)
alter publication supabase_realtime add table service_records;
alter publication supabase_realtime add table receivable_records;
alter publication supabase_realtime add table portfolio_records;
alter publication supabase_realtime add table reimbursement_records;
