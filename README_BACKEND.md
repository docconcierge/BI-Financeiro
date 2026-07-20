## Backend Pulse BI

### 1. Instalar dependências
`npm install`

### 2. Configurar ambiente
Copie `.env.example` para `.env` e ajuste os dados do PostgreSQL.

### 3. Criar tabela e carga inicial
Execute o conteúdo de `database.sql` no banco configurado.

### 4. Subir a API
`npm run dev`

### Endpoints
- `GET /api/health`
- `GET /api/finance/records`
- `POST /api/finance/records`
- `POST /api/finance/records/bulk`
