// Retired Excel code. SQL Server setup and workbook import are in db/migrate.js.
//
// const XLSX = require("xlsx");
// const sql = require("mssql");
//
// const config = {
//     user: "sa",
//     password: "YOUR_PASSWORD",
//     server: "localhost",
//     database: "YOUR_DATABASE",
//     options: {
//         encrypt: false,
//         trustServerCertificate: true
//     }
// };
//
// const tableMapping = {
//     items: "items",
//     Customer: "Customer",
//     billing: "billing",
//     supplier: "supplier",
//     approval: "approval"
// };
//
// async function importExcel() {
//     let pool;
//
//     try {
//         const workbook = XLSX.readFile("./DatabaseData.xlsx");
//         pool = await sql.connect(config);
//
//         for (const [sheetName, tableName] of Object.entries(tableMapping)) {
//
//             const sheet = workbook.Sheets[sheetName];
//
//             if (!sheet) {
//                 console.log(`Sheet not found: ${sheetName}`);
//                 continue;
//             }
//
//             const records = XLSX.utils.sheet_to_json(sheet, {
//                 defval: null
//             });
//
//             if (!records.length) {
//                 console.log(`${sheetName}: No records found`);
//                 continue;
//             }
//
//             let columns = Object.keys(records[0])
//                 .filter(column => column !== "id");
//
//             for (const record of records) {
//                 const request = pool.request();
//
//                 columns.forEach((column, index) => {
//                     request.input(`p${index}`, record[column]);
//                 });
//
//                 const columnNames = columns
//                     .map(column => `[${column}]`)
//                     .join(", ");
//
//                 const values = columns
//                     .map((_, index) => `@p${index}`)
//                     .join(", ");
//
//                 await request.query(`
//                     INSERT INTO [${tableName}]
//                     (${columnNames})
//                     VALUES (${values})
//                 `);
//             }
//
//             console.log(
//                 `${tableName}: ${records.length} records imported`
//             );
//         }
//
//         console.log("Import completed successfully!");
//
//     } catch (error) {
//         console.error(error);
//     } finally {
//         if (pool) await pool.close();
//     }
// }
//
// importExcel();
