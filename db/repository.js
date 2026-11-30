// Use fixed table names and bind all values supplied by callers.
const { sql, getPool, transact } = require("./connection");

const { columns, quote, jsonFields, sqlValue } = require("./columns");

class SqlRepository {
  constructor(table, configKey) {
    if (!Object.hasOwn(columns, table)) throw new Error("Unknown SQL repository.");
    if (table === "Configuration" && (
      typeof configKey !== "string" || !configKey.trim() || configKey.length > 128
    )) {
      throw new TypeError("Provide a configuration key of 1 to 128 characters.");
    }
    this.table = `[cphrma].[${table}]`;
    this.configKey = configKey;
    this.fields = columns[table];
    this.projection = Object.keys(this.fields).map(quote).join(", ");
  }

  // Scope configuration queries to the requested workbook key.
  scope(request) {
    if (this.configKey === undefined) return "1 = 1";
    request.input("configKey", sql.NVarChar(128), this.configKey);
    return "config_key = @configKey AND DATALENGTH(config_key) = DATALENGTH(@configKey)";
  }

  // Return blank cells in the same format as the Excel-backed API.
  toRecord(row) {
    return Object.fromEntries(Object.keys(this.fields).map((name) => [name, row[name] ?? ""]));
  }

  // Validate input keys against the fixed workbook headers.
  entries(record) {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new TypeError("Each record must be an object.");
    }
    const entries = Object.entries(record);
    for (const [name, value] of entries) {
      if (!Object.hasOwn(this.fields, name)) throw new TypeError(`Unknown Excel column: ${name}.`);
      if (value != null && !["string", "number", "boolean"].includes(typeof value)) {
        throw new TypeError(`Excel column ${name} requires a scalar value.`);
      }
    }
    return entries;
  }

  // Preserve workbook row order for existing zero-based API routes.
  async read() {
    const request = (await getPool()).request();
    const scope = this.scope(request);
    const { recordset } = await request.query(
      `SELECT ${this.projection} FROM ${this.table} WHERE ${scope} ORDER BY row_id`,
    );
    return recordset.map((row) => this.toRecord(row));
  }

  // Count rows on the server without loading their payloads.
  async count() {
    const request = (await getPool()).request();
    const scope = this.scope(request);
    const { recordset } = await request.query(
      `SELECT COUNT(*) AS total FROM ${this.table} WHERE ${scope}`,
    );
    return recordset[0].total;
  }

  // Lock the selected position until any associated write has committed.
  async atIndex(request, index, lock = false) {
    if (!Number.isSafeInteger(index) || index < 0) return null;
    const scope = this.scope(request);
    request.input("position", sql.BigInt, index);
    const { recordset } = await request.query(`
      SELECT row_id, ${this.projection} FROM ${this.table} ${lock ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
      WHERE ${scope} ORDER BY row_id OFFSET @position ROWS FETCH NEXT 1 ROWS ONLY
    `);
    return recordset[0] ?? null;
  }

  // Resolve an existing positional route to the stored record.
  async readByIndex(index) {
    const row = await this.atIndex((await getPool()).request(), index);
    return row ? this.toRecord(row) : null;
  }

  // Insert a batch atomically in the same order as its input rows.
  async create(data, connection) {
    const rows = Array.isArray(data) ? data : [data];
    for (const row of rows) this.entries(row);
    const request = (connection || await getPool()).request();
    const scoped = this.configKey !== undefined;
    this.scope(request);
    request.input("rows", sql.NVarChar(sql.MAX), JSON.stringify(rows));
    const values = Object.entries(this.fields).map(([name, type]) => (
      sqlValue(type, `cell.${quote(name)}`)
    ));
    await request.query(`
      INSERT INTO ${this.table} (${this.projection}${scoped ? ", config_key" : ""})
      SELECT TOP (2147483647) ${values.join(", ")}${scoped ? ", @configKey" : ""}
      FROM OPENJSON(@rows) AS items
      CROSS APPLY OPENJSON(items.[value]) WITH (${jsonFields(this.fields)}) AS cell
      ORDER BY CONVERT(int, items.[key])
    `);
  }

  // Update just the supplied columns or delete rows matching the bound predicate.
  async write(request, predicate, changes) {
    if (changes === undefined) {
      await request.query(`DELETE FROM ${this.table} WHERE ${predicate}`);
      return;
    }
    const assignments = this.entries(changes).map(([name, value], index) => {
      const param = "change" + index;
      request.input(param, sql.NVarChar(sql.MAX), value == null ? null : String(value));
      return `${quote(name)} = ${sqlValue(this.fields[name], "@" + param)}`;
    });
    if (assignments.length) {
      await request.query(`UPDATE ${this.table} SET ${assignments.join(", ")} WHERE ${predicate}`);
    }
  }

  // Read and change an API row position in one transaction.
  async changeAtIndex(index, changes) {
    return transact(await getPool(), async (transaction) => {
      const row = await this.atIndex(transaction.request(), index, true);
      if (!row) throw new RangeError(`No record found at index ${index}.`);
      const request = transaction.request().input("id", sql.BigInt, row.row_id);
      await this.write(request, "row_id = @id", changes);
    });
  }

  update(index, changes) {
    return this.changeAtIndex(index, changes);
  }

  delete(index) {
    return this.changeAtIndex(index);
  }

  // Match case-sensitive supplier and customer IDs directly in SQL Server.
  async changeWhere(filter, changes) {
    const request = (await getPool()).request();
    const predicates = [this.scope(request)];
    this.entries(filter).forEach(([name, value], index) => {
      const param = "filter" + index;
      const column = quote(name);
      request.input(param, sql.NVarChar(sql.MAX), String(value));
      predicates.push(`${column} COLLATE Latin1_General_100_BIN2 = @${param}
        AND DATALENGTH(${column}) = DATALENGTH(@${param})`);
    });
    await this.write(request, predicates.join(" AND "), changes);
  }

  updateWhere(filter, changes) {
    return this.changeWhere(filter, changes);
  }

  deleteWhere(filter) {
    return this.changeWhere(filter);
  }

  // Escape LIKE wildcards so the medicine endpoint performs a literal prefix search.
  async searchByName(search) {
    const keyword = search?.trim().toLowerCase();
    if (!keyword || keyword.length > 450) return [];
    const pattern = keyword.replace(/[~%_\[]/g, "~$&") + "%";
    const request = (await getPool()).request().input("pattern", sql.NVarChar(901), pattern);
    const { recordset } = await request.query(`
      SELECT ${this.projection} FROM ${this.table} WHERE search_name LIKE @pattern ESCAPE N'~'
      ORDER BY search_name, row_id
    `);
    return recordset.map((row) => this.toRecord(row));
  }
}

module.exports = SqlRepository;
