// Map Excel headers in first-row order to SQL Server column types.
const text = "nvarchar(max)";
const amount = "decimal(19,6)";
const columns = {
  Inventory: {
    item_number: text, item_name: text, item_description: text, quantity: "int",
    mfg_date: text, expiry_date: text, entry_date: text, location: text,
    supplier_name: text, supplier_details: text, price: amount, hsn_number: text,
    batch_number: text, purchage_date: text,
  },
  Suppliers: {
    supplierId: text, supplierName: text, supplierType: text, mobileNumber: text,
    emailAddress: text, addressLine: text,
  },
  Customers: {
    member_id: text, name: text, gender: text, mobile: text, email: text,
    dob: text, category: text, d_name: text, address: text,
  },
  Approvals: {
    id: text, requestedBy: text, type: text, date: text, priority: text, status: text,
  },
  Billing: {
    billNumber: text, customerName: text, customerEmail: text, type: text,
    issueDate: text, dueDate: text, status: text, paymentMethod: text, description: text,
    quantity: "int", unitPrice: amount, taxRate: amount, subtotal: amount,
    taxAmount: amount, total: amount,
  },
  Configuration: { key: text, value: text },
  Medicines: {
    id: "int", name: "nvarchar(450)", "price(₹)": amount, Is_discontinued: text,
    manufacturer_name: text, type: text, pack_size_label: text,
    short_composition1: text, short_composition2: text,
  },
};

// Quote headers such as price(₹), key, and date for SQL Server.
const quote = (name) => `[${name.replace(/]/g, "]]")}]`;

// Read Excel cells as text before converting numeric columns; blank numbers become SQL NULL.
const jsonFields = (fields) => Object.keys(fields).map((name) => `${quote(name)} nvarchar(max)`).join(", ");
function sqlValue(type, expression) {
  return type.startsWith("nvarchar") ? expression : `CONVERT(${type}, NULLIF(${expression}, N''))`;
}

module.exports = { columns, quote, jsonFields, sqlValue };
