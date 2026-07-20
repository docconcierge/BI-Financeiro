# BI Financeiro

Dashboard financeiro da Doc Concierge para acompanhamento de receita, contratos, clientes, contas a receber e reembolsos.

A aplicação combina um frontend React com uma API Express. A API tenta consultar o Supabase e, quando ele não está disponível, processa automaticamente a planilha Excel local.

## Tecnologias

- React 19 e Vite
- Express
- Supabase
- SheetJS (`xlsx`)
- Recharts

## Requisitos

- Node.js 20 ou superior
- npm
- Uma planilha compatível na raiz do projeto ou um projeto Supabase configurado

## Instalação

```bash
git clone https://github.com/docconcierge/BI-Financeiro.git
cd BI-Financeiro
npm install
```

Copie o arquivo de exemplo e preencha somente as integrações que serão usadas:

```bash
cp .env.example .env
```

No Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

As principais variáveis são:

| Variável | Uso |
| --- | --- |
| `PORT` | Porta da API; padrão `3001` no ambiente de desenvolvimento |
| `SUPABASE_URL` | URL usada pela API e pelo migrador |
| `SUPABASE_SERVICE_KEY` | Chave privada usada somente no backend |
| `VITE_SUPABASE_URL` | URL pública usada pelos recursos administrativos do frontend |
| `VITE_SUPABASE_ANON_KEY` | Chave pública do frontend |

Nunca publique o arquivo `.env` ou a `SUPABASE_SERVICE_KEY`.

## Executando localmente

```bash
npm run dev
```

Serviços disponíveis:

- Dashboard: <http://localhost:5173>
- API: <http://localhost:3001>
- Health check: <http://localhost:3001/api/health>

O Vite encaminha requisições `/api` para a API Express durante o desenvolvimento.

## Fonte de dados

A API procura as planilhas suportadas na raiz do projeto e usa a primeira disponível. Os nomes atualmente reconhecidos pelo fluxo de migração incluem:

1. `Base DASH.xlsx`
2. `indicadores_financeiro_2026_unlocked.xlsx`
3. `base_financeira.xlsx`

Arquivos `.xlsx` são ignorados pelo Git para evitar a publicação acidental de dados financeiros. Cada ambiente deve fornecer sua própria planilha com acesso controlado.

Quando o Supabase está configurado e acessível, a API o utiliza como fonte principal. Se a consulta falhar, o backend usa a planilha local sem interromper o dashboard.

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia frontend e API em modo de desenvolvimento |
| `npm run client` | Inicia somente o Vite |
| `npm run server` | Inicia somente a API |
| `npm run build` | Gera o frontend de produção em `dist/` |
| `npm start` | Inicia a API e serve o build existente |
| `npm run migrate` | Importa a planilha para o Supabase |
| `npm run migrate:clean` | Limpa as tabelas antes da importação; use com cuidado |

## API

| Método | Endpoint | Descrição |
| --- | --- | --- |
| `GET` | `/api/health` | Verifica a API e informa a planilha encontrada |
| `GET` | `/api/finance/dashboard` | Retorna o payload consolidado do dashboard |
| `GET` | `/api/finance/records` | Retorna os registros financeiros normalizados |

## Produção

Gere o frontend e inicie o servidor:

```bash
npm run build
npm start
```

O Express serve os arquivos de `dist/` quando o diretório existe. Em produção, mantenha frontend e API no mesmo domínio ou configure um proxy para `/api`.

## Estrutura do projeto

```text
src/                         Interface React
public/                      Arquivos públicos
scripts/                     Migração e preparação dos dados
server.js                    API e processamento das planilhas
vite.config.js               Configuração do frontend e proxy local
scripts/supabase-schema.sql  Estrutura do banco no Supabase
```

## Solução de problemas

- **Dashboard sem dados:** confirme que uma planilha suportada existe na raiz do projeto.
- **Erro de conexão com o Supabase:** revise a URL e as chaves no `.env`. A leitura local continuará funcionando se houver uma planilha válida.
- **Porta ocupada:** altere `PORT` no `.env`; o proxy do Vite acompanha esse valor.
- **Build desatualizado:** execute novamente `npm run build` antes de `npm start`.
