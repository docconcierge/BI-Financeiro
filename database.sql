create table if not exists finance_records (
  id bigserial primary key,
  reference_month date not null,
  company varchar(120) not null,
  client varchar(180) not null,
  service varchar(180) not null,
  revenue_type varchar(40) not null,
  revenue numeric(14,2) not null default 0,
  cost numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_finance_records_month on finance_records(reference_month);
create index if not exists idx_finance_records_company on finance_records(company);
create index if not exists idx_finance_records_client on finance_records(client);

insert into finance_records (reference_month, company, client, service, revenue_type, revenue, cost) values
('2026-01-01', 'Nova Conta', 'Grupo Solaris', 'Retainer BI', 'Recorrente', 42000, 18800),
('2026-01-01', 'Atlas', 'Vitta Pharma', 'Planejamento Comercial', 'Pontual', 28000, 16400),
('2026-01-01', 'Orbe', 'Casa Norte', 'Performance de mídia', 'Recorrente', 21500, 9400),
('2026-02-01', 'Nova Conta', 'Grupo Solaris', 'Retainer BI', 'Recorrente', 44500, 19100),
('2026-02-01', 'Nova Conta', 'Brava Foods', 'CRM e automação', 'Recorrente', 26000, 12300),
('2026-03-01', 'Atlas', 'Mira Saúde', 'Data room executivo', 'Parceria', 18800, 8300),
('2026-04-01', 'Orbe', 'Vector Log', 'SEO e conteúdo', 'Recorrente', 17200, 7400),
('2026-05-01', 'Nova Conta', 'Grupo Solaris', 'Retainer BI', 'Recorrente', 48900, 20900),
('2026-06-01', 'Nova Conta', 'Aurora Mobility', 'Growth analytics', 'Recorrente', 36600, 15600),
('2026-06-01', 'Atlas', 'Lago Azul', 'Revenue sprint', 'Pontual', 21400, 10600);
