// Load the project settings before selecting a driver, including IDE and direct launches.
const path = require("node:path");
const envFile = path.join(__dirname, "../.env");
try {
  process.loadEnvFile(envFile);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

// Use the native ODBC driver for the signed-in Windows account.
const windowsAuth = process.env.SQL_AUTH === "windows";
const sql = windowsAuth ? require("mssql/msnodesqlv8") : require("mssql");

// Escape ODBC option values, including database names containing braces.
function odbcValue(value) {
  return "{" + value.replace(/}/g, "}}") + "}";
}

let connection;
function getPool({ requestTimeout = 15000 } = {}) {
  if (connection) return connection;

  const { SQL_SERVER, SQL_DATABASE, SQL_USER, SQL_PASSWORD, SQL_PORT, SQL_INSTANCE } = process.env;
  // Both authentication modes need an existing SQL Server database.
  if (!SQL_SERVER || !SQL_DATABASE) {
    throw new Error("Set SQL_SERVER and SQL_DATABASE in the project .env file or the process environment.");
  }
  if (!windowsAuth && (!SQL_USER || !SQL_PASSWORD)) {
    throw new Error("Set SQL_AUTH=windows or provide SQL_USER and SQL_PASSWORD.");
  }

  // Match the Windows Authentication and certificate settings used in SSMS.
  const target = SQL_INSTANCE ? SQL_SERVER + "\\" + SQL_INSTANCE
    : SQL_PORT ? SQL_SERVER + "," + SQL_PORT : SQL_SERVER;
  const encrypt = process.env.SQL_ENCRYPT !== "false";
  const trustCertificate = process.env.SQL_TRUST_SERVER_CERTIFICATE === "true";
  const pool = new sql.ConnectionPool(windowsAuth ? {
    requestTimeout,
    connectionString: [
      "Driver={ODBC Driver 18 for SQL Server}",
      "Server=" + odbcValue(target),
      "Database=" + odbcValue(SQL_DATABASE),
      "Trusted_Connection=Yes",
      "Encrypt=" + (encrypt ? "Yes" : "No"),
      "TrustServerCertificate=" + (trustCertificate ? "Yes" : "No"),
    ].join(";"),
  } : {
    requestTimeout,
    server: SQL_SERVER,
    database: SQL_DATABASE,
    user: SQL_USER,
    password: SQL_PASSWORD,
    ...(SQL_PORT ? { port: Number(SQL_PORT) } : {}),
    options: {
      ...(SQL_INSTANCE ? { instanceName: SQL_INSTANCE } : {}),
      // Keep the computed medicine name index usable for inserts and searches.
      enableArithAbort: true,
      encrypt: process.env.SQL_ENCRYPT !== "false",
      trustServerCertificate: process.env.SQL_TRUST_SERVER_CERTIFICATE === "true",
    },
  });
  pool.on("error", (error) => console.error("SQL Server pool error:", error.message));
  connection = pool.connect().catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

// Use one SQL transaction for each operation that selects and changes rows.
async function transact(pool, operation) {
  const transaction = pool.transaction();
  await transaction.begin();
  try {
    const result = await operation(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    await transaction.rollback().catch(() => {});
    throw error;
  }
}

// Close the pool when a command-line database task finishes.
async function closePool() {
  const pending = connection;
  connection = undefined;
  if (pending) await (await pending).close();
}

module.exports = { sql, getPool, transact, closePool };
