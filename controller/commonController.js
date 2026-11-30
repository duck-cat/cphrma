// Retired Excel storage setup.
// const path = require("path");
// const ExcelHandler = require("../utils/excelHandeler");
//
// const handler = new ExcelHandler(
//   path.join(__dirname, "../files/medi.xlsx"),
//   "medicins",
// );
// const supplierExcel = new ExcelHandler(
//   path.join(__dirname, "../files/inventory.xlsx"),
//   "supplier",
// );

// Use SQL Server repositories for these API routes.
const SqlRepository = require("../db/repository");
const handler = new SqlRepository("Medicines");
const supplierRepository = new SqlRepository("Suppliers");
// GET /api/v1/medicins
// Await SQL Server operations before returning the HTTP response.
exports.getAllMedicine = async (req, res) => {
  try {
    const name = req.params.index;
    // Read or persist this record in SQL Server.
    const data = await handler.searchByName(name);
    return res
      .status(200)
      .json({ status: "success", count: data.length, data });
  } catch (err) {
    return res.status(500).json({ status: "error", message: err.message });
  }
};

// Await SQL Server operations before returning the HTTP response.
exports.getSupplierInfo = async (req, res) => {
  try {
    const supplierinfo = (await supplierRepository.read()).map((res) => {
      return { option: res["supplierId"], value: res["supplierName"] };
    });
    return res
      .status(200)
      .json({ status: "success", count: supplierinfo.length, supplierinfo });
  } catch (e) {
    // Return a response when SQL Server lookup fails.
    return res.status(500).json({ status: "error", message: e.message });
  }
};
