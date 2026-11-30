// Sign and verify short-lived JWTs for the API.
const jwt = require("jsonwebtoken");

const tokenOptions = { issuer: "cphrma", audience: "cphrma-api" };
const expiresIn = 3600;

function getSecret() {
  const secret = process.env.JWT_SECRET;
  return secret && Buffer.byteLength(secret, "utf8") >= 32 ? secret : null;
}

function issueToken(userId, secret) {
  return jwt.sign({}, secret, {
    ...tokenOptions, algorithm: "HS256", subject: String(userId), expiresIn,
  });
}

// Authenticate the Bearer token before any protected controller runs.
function requireAuth(req, res, next) {
  const secret = getSecret();
  if (!secret) return res.status(503).json({ status: "error", message: "Authentication is unavailable." });

  const match = /^Bearer ([\w.-]+)$/i.exec(req.get("Authorization") || "");
  if (match) {
    try {
      const claims = jwt.verify(match[1], secret, { ...tokenOptions, algorithms: ["HS256"] });
      if (/^[1-9]\d*$/.test(claims.sub) && Number.isInteger(claims.exp)) {
        req.user = { id: Number(claims.sub) };
        return next();
      }
    } catch (error) {
      if (!(error instanceof jwt.JsonWebTokenError)) throw error;
    }
  }

  return res.set("WWW-Authenticate", "Bearer").status(401).json({
    status: "error", message: "A valid Bearer token is required.",
  });
}

module.exports = { requireAuth, getSecret, issueToken, expiresIn };
