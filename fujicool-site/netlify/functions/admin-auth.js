import crypto from "node:crypto";
import { issueToken } from "../lib/adminToken.js";

// Set ADMIN_PASSWORD in Netlify's site environment variables (same place
// as ANTHROPIC_API_KEY). Pick something you and your team can remember —
// this isn't meant to be bank-grade, just a real barrier instead of none.

export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) {
    console.error("ADMIN_PASSWORD is not set in this site's environment variables.");
    return new Response("Server not configured", { status: 500 });
  }

  try {
    const { password } = await req.json();
    const given = Buffer.from(password || "", "utf8");
    const expected = Buffer.from(secret, "utf8");
    const matches = given.length === expected.length && crypto.timingSafeEqual(given, expected);

    if (!matches) {
      return new Response("Incorrect password", { status: 401 });
    }

    return Response.json({ token: issueToken(secret) });
  } catch (err) {
    console.error("admin-auth function error:", err);
    return new Response("Internal error", { status: 500 });
  }
};

export const config = { path: "/api/admin-auth" };
