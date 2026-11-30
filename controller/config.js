// Keep the previous Excel controller below and route configuration through SQL Server.
const SqlRepository = require("../db/repository");

// Use body keys on writes and allow a query parameter for GET and DELETE.
function getHandler(req) {
  return new SqlRepository("Configuration", req.body?.key ?? req.query.key);
}

// Map validation and missing rows to the configuration API's HTTP responses.
function sendError(res, error) {
  const status = error instanceof TypeError ? 400 : error instanceof RangeError ? 404 : 500;
  return res.status(status).json({ status: "error", message: error.message });
}

// Store configuration records under their original sheet key.
exports.createConfig = async (req, res) => {
  try {
    const data = req.body?.data;
    await getHandler(req).create(data);
    return res.status(201).json({ status: "success", data });
  } catch (error) {
    return sendError(res, error);
  }
};

// Return the requested configuration rows as an array.
exports.getAllConfig = async (req, res) => {
  try {
    return res.json(await getHandler(req).read());
  } catch (error) {
    return sendError(res, error);
  }
};

// Validate the row position before updating or deleting a record.
function getIndex(req) {
  const index = Number(req.params.index);
  if (!Number.isSafeInteger(index) || index < 0) throw new TypeError("Index must be a nonnegative integer.");
  return index;
}

// Merge configuration fields into the selected record.
exports.updateConfig = async (req, res) => {
  try {
    const data = req.body?.data;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new TypeError("Configuration data must be an object.");
    }
    await getHandler(req).update(getIndex(req), data);
    return res.json({ status: "success", message: "Record updated.", data });
  } catch (error) {
    return sendError(res, error);
  }
};

// Delete the selected configuration record.
exports.deleteConfig = async (req, res) => {
  try {
    const index = getIndex(req);
    await getHandler(req).delete(index);
    return res.json({ status: "success", message: `Record at index ${index} deleted.` });
  } catch (error) {
    return sendError(res, error);
  }
};

// Retired Excel configuration controller.
// const path = require("path");
// const ExcelHandler = require("../utils/excelHandeler");
//
// exports.createConfig = (req, res) => {
//   let { key, data } = req.body;
//   const handler = getHandler(key);
//   //return handler.read();
//   handler.create(data);
// };
//
// exports.getAllConfig = (req, res) => {
//   let { key } = req.body;
//   const handler = getHandler(key);
//   return handler.read();
// };
//
// exports.updateConfig = (req, res) => {
//   try {
//     let { key, data } = req.body;
//     const handler = getHandler(key);
//     const index = parseInt(req.params.index, 10);
//     if (isNaN(index)) {
//       return res
//         .status(400)
//         .json({ status: "error", message: "Index must be a number." });
//     }
//     // let updates = req.body;
//     handler.update(index, data);
//     return res
//       .status(200)
//       .json({ status: "success", message: "Record updated.", data: updates });
//   } catch (err) {
//     if (err instanceof RangeError) {
//       return res.status(404).json({ status: "error", message: err.message });
//     }
//     return res.status(500).json({ status: "error", message: err.message });
//   }
// };
//
// exports.deleteConfig = (req, res) => {
//   let { key } = req.body;
//   const handler = getHandler(key);
//   const index = parseInt(req.params.index, 10);
//   if (isNaN(index)) {
//     return res
//       .status(400)
//       .json({ status: "error", message: "Index must be a number." });
//   }
//   try {
//     handler.delete(index);
//     return res.status(200).json({
//       status: "success",
//       message: `Record at index ${index} deleted.`,
//     });
//   } catch (err) {
//     if (err instanceof RangeError) {
//       return res.status(404).json({ status: "error", message: err.message });
//     }
//     return res.status(500).json({ status: "error", message: err.message });
//   }
// };
//
// function getHandler(key) {
//   return new ExcelHandler(path.join(__dirname, "../files/config.xlsx"), key);
// }
