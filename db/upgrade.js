// Create or upgrade app tables using the Excel headers defined in columns.js.
const fs = require("node:fs");
const path = require("node:path");
const { columns, quote, jsonFields, sqlValue } = require("./columns");

async function applySchema(transaction) {
  await transaction.request().batch(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
  for (const [name, fields] of Object.entries(columns)) {
    const table = `[cphrma].${quote(name)}`;
    const definitions = Object.entries(fields).map(([field, type]) => `${quote(field)} ${type} NULL`);
    const scope = name === "Configuration"
      ? ["config_key nvarchar(128) COLLATE Latin1_General_100_BIN2 NOT NULL"] : [];

    await transaction.request().batch(`
      IF OBJECT_ID(N'cphrma.${name}', N'U') IS NULL
        CREATE TABLE ${table} (row_id bigint IDENTITY(1,1) PRIMARY KEY, ${[...scope, ...definitions].join(", ")});
      ELSE IF COL_LENGTH(N'cphrma.${name}', N'payload') IS NOT NULL
        ALTER TABLE ${table} ADD ${definitions.join(", ")};
    `);
    const { recordset } = await transaction.request().query(
      `SELECT COL_LENGTH(N'cphrma.${name}', N'payload') AS legacy`,
    );
    if (recordset[0].legacy !== null) await upgradePayload(transaction, name, table, fields);

    if (name === "Configuration") {
      await transaction.request().batch(`
        IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'cphrma.Configuration')
                       AND name = N'IX_Configuration_Key')
          CREATE INDEX IX_Configuration_Key ON ${table} (config_key, row_id);
      `);
    }
    if (name === "Medicines") {
      await transaction.request().batch(`
        IF COL_LENGTH(N'cphrma.Medicines', N'search_name') IS NULL
          ALTER TABLE ${table} ADD search_name AS (LOWER([name]) COLLATE Latin1_General_100_BIN2) PERSISTED;
      `);
      await transaction.request().batch(`
        IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'cphrma.Medicines')
                       AND name = N'IX_Medicines_Name')
          CREATE INDEX IX_Medicines_Name ON ${table} (search_name, row_id);
      `);
    }
  }
}

// Backfill existing rows in place and abort if the old data has unmapped or nested fields.
async function upgradePayload(transaction, name, table, fields) {
  const known = Object.keys(fields).map((field) => `N'${field.replace(/'/g, "''")}'`);
  const assignments = Object.entries(fields).map(([field, type]) => (
    `${quote(field)} = ${sqlValue(type, `cell.${quote(field)}`)}`
  ));
  await transaction.request().batch(`
    IF EXISTS (
      SELECT 1 FROM ${table} AS source CROSS APPLY OPENJSON(source.payload) AS cell
      WHERE cell.[key] COLLATE Latin1_General_100_BIN2 NOT IN (${known.join(", ")}) OR cell.[type] IN (4, 5)
    )
      THROW 51001, 'Unexpected Excel fields or nested values in ${name}. Upgrade rolled back.', 1;

    UPDATE source SET ${assignments.join(", ")}
    FROM ${table} AS source CROSS APPLY OPENJSON(source.payload) WITH (${jsonFields(fields)}) AS cell;
  `);
  if (name === "Medicines") {
    await transaction.request().batch(`
      DROP INDEX IF EXISTS IX_Medicines_Name ON ${table};
      ALTER TABLE ${table} DROP COLUMN search_name;
    `);
  }

  // Remove the old JSON check and column only after every row has been backfilled.
  await transaction.request().batch(`
    DECLARE @check sysname = (
      SELECT name FROM sys.check_constraints
      WHERE parent_object_id = OBJECT_ID(N'cphrma.${name}')
        AND parent_column_id = COLUMNPROPERTY(parent_object_id, N'payload', 'ColumnId')
    );
    IF @check IS NOT NULL
    BEGIN
      DECLARE @statement nvarchar(max) = N'ALTER TABLE ${table} DROP CONSTRAINT ' + QUOTENAME(@check);
      EXEC sys.sp_executesql @statement;
    END;
    ALTER TABLE ${table} DROP COLUMN payload;
  `);
}

module.exports = applySchema;
