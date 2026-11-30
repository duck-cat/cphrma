// Apply the SQL schema and optionally import the workbooks used by the app.
const path = require("node:path");
const { sql, getPool, transact, closePool } = require("./connection");
const SqlRepository = require("./repository");
const { columns } = require("./columns");
const applySchema = require("./upgrade");

const importId = "active-workbooks-v1";

// Import all sheets in a transaction so a failed run can safely be retried.
async function importWorkbooks(pool) {
  const xlsx = require("xlsx");
  await transact(pool, async (transaction) => {
    const marker = () => transaction.request().input("importId", sql.NVarChar(128), importId);
    const existing = await marker().query(
      "SELECT import_id FROM cphrma.WorkbookImports WITH (UPDLOCK, HOLDLOCK) WHERE import_id = @importId",
    );
    if (existing.recordset.length) {
      console.log("The active workbooks were already imported.");
      return;
    }

    const sources = [
      ["inventory.xlsx", [
        ["Inventory", "Inventory"], ["supplier", "Suppliers"], ["Customer", "Customers"],
        ["Approvals", "Approvals"], ["Billing", "Billing"],
      ]],
      ["config.xlsx"],
      ["medi.xlsx", [["medicins", "Medicines"]]],
    ];

    const counts = [];
    for (const [filename, mapping] of sources) {
      const workbook = xlsx.readFile(path.join(__dirname, "../files", filename));
      const sheets = mapping || workbook.SheetNames.map((name) => [name, "Configuration", name]);
      for (const [sheet, table, key] of sheets) {
        if (!workbook.Sheets[sheet]) throw new Error(`Missing sheet ${sheet} in ${filename}.`);
        // Check the actual first row before importing any cells for this sheet.
        const worksheet = workbook.Sheets[sheet];
        const range = xlsx.utils.decode_range(worksheet["!ref"]);
        range.e.r = range.s.r;
        const [headers] = xlsx.utils.sheet_to_json(worksheet, { header: 1, range });
        if (JSON.stringify(headers) !== JSON.stringify(Object.keys(columns[table]))) {
          throw new Error(`Excel headers do not match SQL columns for ${filename} / ${sheet}.`);
        }
        const rows = xlsx.utils.sheet_to_json(worksheet, { defval: "" });
        const repository = new SqlRepository(table, key);
        for (let offset = 0; offset < rows.length; offset += 1000) {
          await repository.create(rows.slice(offset, offset + 1000), transaction);
        }
        counts.push(`${filename} / ${sheet}: ${rows.length} rows`);
      }
    }
    await marker().query("INSERT INTO cphrma.WorkbookImports (import_id) VALUES (@importId)");
    return counts;
  }).then((counts) => counts?.forEach((count) => console.log(count)));
}

// Keep setup failures visible to npm and release the pool on exit.
async function main() {
  try {
    // Allow large workbooks enough time to backfill and rebuild indexes.
    const pool = await getPool({ requestTimeout: 300000 });
    await transact(pool, applySchema);
    if (process.argv.includes("--import-excel")) await importWorkbooks(pool);
    console.log("SQL Server setup complete.");
  } finally {
    await closePool();
  }
}

main().catch((error) => {
  console.error("SQL Server setup failed:", error.message);
  process.exitCode = 1;
});
