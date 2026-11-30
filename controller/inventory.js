// Retired Excel storage setup.
// const path = require('path');
// const ExcelHandler = require('../utils/excelHandeler');
//
// const handler = new ExcelHandler(path.join(__dirname, '../files/inventory.xlsx'), 'Inventory');
// const supplierhandler = new ExcelHandler(path.join(__dirname, '../files/inventory.xlsx'), 'supplier');

// Use SQL Server repositories for these API routes.
const SqlRepository = require("../db/repository");
const handler = new SqlRepository("Inventory");
const supplierhandler = new SqlRepository("Suppliers");
const REQUIRED_FIELDS = [
  'hsn_number',
  'batch_number',
  'item_name',
  'item_description',
  'quantity',
  'mfg_date',
  'expiry_date',
  'purchage_date',
  'location',
  'supplier_name',
  'supplier_details',
  'price',
];

function validateFields(body) {
  const missing = REQUIRED_FIELDS.filter(
    (field) => body[field] === undefined || body[field] === null || body[field] === ''
  );
  return missing;
}

// POST /api/v1/inventory
// Await SQL Server operations before returning the HTTP response.
exports.createInventory = async (req, res) => {
  const missing = validateFields(req.body);
  if (missing.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: 'All fields are mandatory.',
      missing_fields: missing,
    });
  }

  const record = {};
  REQUIRED_FIELDS.forEach((field) => {
    record[field] = req.body[field];
  });

  try {
    // Read or persist this record in SQL Server.
    await handler.create(record);
    return res.status(201).json({ status: 'success', message: 'Record created.', data: record });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

// GET /api/v1/inventory
// Await SQL Server operations before returning the HTTP response.
exports.getAllInventory = async (req, res) => {
  try {
    // Read or persist this record in SQL Server.
    const data = await handler.read();
    return res.status(200).json({ status: 'success', count: data.length, data });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

// GET /api/v1/inventory/:index
// Await SQL Server operations before returning the HTTP response.
exports.getInventoryByIndex = async (req, res) => {
  const index = parseInt(req.params.index, 10);
  if (isNaN(index)) {
    return res.status(400).json({ status: 'error', message: 'Index must be a number.' });
  }

  try {
    // Read or persist this record in SQL Server.
    const record = await handler.readByIndex(index);
    if (record === null) {
      return res.status(404).json({ status: 'error', message: `No record found at index ${index}.` });
    }
    return res.status(200).json({ status: 'success', data: record });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

// PUT /api/v1/inventory/:index
// Await SQL Server operations before returning the HTTP response.
exports.updateInventory = async (req, res) => {
  const index = parseInt(req.params.index, 10);
  if (isNaN(index)) {
    return res.status(400).json({ status: 'error', message: 'Index must be a number.' });
  }

  const missing = validateFields(req.body);
  if (missing.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: 'All fields are mandatory.',
      missing_fields: missing,
    });
  }

  const updates = {};
  REQUIRED_FIELDS.forEach((field) => {
    updates[field] = req.body[field];
  });

  try {
    // Read or persist this record in SQL Server.
    await handler.update(index, updates);
    return res.status(200).json({ status: 'success', message: 'Record updated.', data: updates });
  } catch (err) {
    if (err instanceof RangeError) {
      return res.status(404).json({ status: 'error', message: err.message });
    }
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

// DELETE /api/v1/inventory/:index
// Await SQL Server operations before returning the HTTP response.
exports.deleteInventory = async (req, res) => {
  const index = parseInt(req.params.index, 10);
  if (isNaN(index)) {
    return res.status(400).json({ status: 'error', message: 'Index must be a number.' });
  }

  try {
    // Read or persist this record in SQL Server.
    await handler.delete(index);
    return res.status(200).json({ status: 'success', message: `Record at index ${index} deleted.` });
  } catch (err) {
    if (err instanceof RangeError) {
      return res.status(404).json({ status: 'error', message: err.message });
    }
    return res.status(500).json({ status: 'error', message: err.message });
  }
};

// Load supplier options from SQL Server and return the existing grouped response.
exports.grouped = async (req, res) => {
  try {
    const suppliers = await supplierhandler.read();
    if (!suppliers.length) return res.status(200).json({ status: 'success', count: 0, data: [] });
    const supplierData = suppliers.map(({ supplierId, supplierName }) => ({
      option: supplierId,
      value: supplierName,
    }));
    return res.status(200).json({ status: 'success', count: supplierData.length, supplierData });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
};
