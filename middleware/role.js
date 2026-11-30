// Check current SQL Server roles after the JWT middleware identifies the user.
const { getPool, sql } = require("../db/connection");

function requireRole(...roles) {
  const allowed = new Set(roles);
  return async function checkRole(req, res, next) {
    if (!req.user?.id) {
      return res.status(401).json({ status: "error", message: "Authentication required." });
    }

    try {
      const { recordset: [user] } = await (await getPool()).request()
        .input("id", sql.Int, req.user.id)
        .query("SELECT [role] FROM cphrma.Users WHERE user_id = @id");

      if (!user || !allowed.has(user.role)) {
        return res.status(403).json({ status: "error", message: "Access denied." });
      }

      req.user.role = user.role;
      return next();
    } catch (error) {
      console.error("Role lookup failed:", error.message);
      return res.status(500).json({ status: "error", message: "Could not check access." });
    }
  };
}

module.exports = { requireRole };
