# cphrma

## SQL Server setup

Use Node.js 22 or later and an existing SQL Server database with compatibility level 130 or higher. Copy `.env.example` to `.env`. The example uses Windows Authentication on `localhost` with ODBC Driver 18 for SQL Server. The app connects as the Windows account that launches Node.js. Set `SQL_AUTH=sql`, `SQL_USER`, and `SQL_PASSWORD` to use a SQL Server login. Set `SQL_INSTANCE` for a named instance or `SQL_PORT` for a TCP port. Set `SQL_TRUST_SERVER_CERTIFICATE=false` when the server presents a certificate trusted by the client.

```powershell
npm.cmd ci
npm.cmd run db:import-excel
npm.cmd start
```

`db:import-excel` creates the `cphrma` schema and imports the active sheets in `files/inventory.xlsx`, all sheets in `files/config.xlsx`, and the medicine catalog in `files/medi.xlsx`. It imports all rows in one transaction and records completion so rerunning the command skips the import. Use `npm run db:setup` instead if you want empty tables. The setup login needs permission to create the schema and tables. The application login needs read and write access to the app tables.

The SQL schema uses separate tables for inventory, suppliers, customers, approvals, billing, configuration, and medicines. The first row of each active Excel sheet defines the column names in `db/columns.js`. Quantities, prices, tax rates, and medicine IDs use numeric types. Text IDs and dates retain their workbook formatting. SQL Server indexes configuration keys and medicine names. Existing positional endpoints use insertion order.

Run `npm.cmd run db:setup` to upgrade an existing app database from JSON payloads to individual columns. The upgrade copies values in place in one transaction and preserves the import marker, row IDs, and order.

For configuration reads, use `GET /api/v1/config?key=inventoryConfig`. Configuration writes can use the `key` field in the request body.
