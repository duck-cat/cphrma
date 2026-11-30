// Store salted scrypt password hashes and authenticate users by normalized email.
const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { getPool, sql } = require("../db/connection");
const { getSecret, issueToken, expiresIn } = require("../middleware/auth");

const deriveKey = promisify(scrypt);
const scryptOptions = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const dummySalt = randomBytes(16).toString("hex");
const dummyHash = Buffer.alloc(64);

// Validate credentials without trimming or otherwise changing the password.
function readCredentials(body) {
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = body?.password;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" || !password || Buffer.byteLength(password, "utf8") > 128) {
    return null;
  }
  return { email, password };
}

// Keep internal database errors out of public API responses.
function failure(res, status, message) {
  return res.status(status).json({ status: "error", message });
}

// Register an account with an atomic check for duplicate email addresses.
exports.signup = async (req, res) => {
  const credentials = readCredentials(req.body);
  if (!credentials || credentials.password.length < 12) {
    return failure(res, 400, "Enter a valid email and a password of at least 12 characters and at most 128 bytes.");
  }

  try {
    const { email, password } = credentials;
    const salt = randomBytes(16).toString("hex");
    const hash = await deriveKey(password, salt, 64, scryptOptions);
    const { recordset } = await (await getPool()).request()
      .input("email", sql.NVarChar(254), email)
      .input("salt", sql.VarChar(32), salt)
      .input("hash", sql.VarChar(128), hash.toString("hex"))
      .query(`
        INSERT INTO cphrma.Users (email, password_salt, password_hash)
        OUTPUT INSERTED.user_id AS id, INSERTED.email
        SELECT @email, @salt, @hash
        WHERE NOT EXISTS (
          SELECT 1 FROM cphrma.Users WITH (UPDLOCK, HOLDLOCK) WHERE email = @email
        )
      `);

    if (!recordset.length) return failure(res, 409, "An account with that email already exists.");
    return res.status(201).json({ status: "success", data: recordset[0] });
  } catch (error) {
    console.error("Signup failed:", error.message);
    return failure(res, 500, "Could not create the account.");
  }
};

// Verify the password before issuing a one-hour access token.
exports.login = async (req, res) => {
  const credentials = readCredentials(req.body);
  if (!credentials) return failure(res, 400, "Enter a valid email and password.");
  const secret = getSecret();
  if (!secret) return failure(res, 503, "Authentication is unavailable.");

  try {
    const { email, password } = credentials;
    const { recordset: [user] } = await (await getPool()).request()
      .input("email", sql.NVarChar(254), email)
      .query("SELECT user_id, email, password_salt, password_hash FROM cphrma.Users WHERE email = @email");

    const computed = await deriveKey(password, user?.password_salt ?? dummySalt, 64, scryptOptions);
    const stored = user ? Buffer.from(user.password_hash, "hex") : dummyHash;
    if (!timingSafeEqual(computed, stored) || !user) {
      return failure(res, 401, "Invalid email or password.");
    }

    return res.json({
      status: "success",
      token: issueToken(user.user_id, secret),
      expiresIn,
      data: { id: user.user_id, email: user.email },
    });
  } catch (error) {
    console.error("Login failed:", error.message);
    return failure(res, 500, "Could not sign in.");
  }
};
