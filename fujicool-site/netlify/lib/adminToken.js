import crypto from "node:crypto";

// Small stateless session token: no database needed to track logins.
// The token is a signed, expiring claim — anyone holding ADMIN_PASSWORD
// could forge one anyway, so signing with that same password as the key
// adds no real weakness and keeps setup to a single environment variable.

const TOKEN_LIFETIME_MS = 12 * 60 * 60 * 1000; // 12 hours

function sign(payload, secret) {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

export function issueToken(secret) {
  const payload = JSON.stringify({ exp: Date.now() + TOKEN_LIFETIME_MS });
  const encodedPayload = Buffer.from(payload).toString("base64url");
  const signature = sign(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

export function verifyToken(token, secret) {
  if (!token || typeof token !== "string" || !token.includes(".")) return false;
  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return false;

  const expected = sign(encodedPayload, secret);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString());
    return typeof payload.exp === "number" && payload.exp > Date.now();
  } catch {
    return false;
  }
}
