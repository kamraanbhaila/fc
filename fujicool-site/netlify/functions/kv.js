import { getStore } from "@netlify/blobs";
import { verifyToken } from "../lib/adminToken.js";

// Backs src/lib/storage.js. One shared blob store for the whole site —
// leads and products both live here, namespaced by key prefix
// (e.g. "lead:...", "product:...") the same way they did in window.storage.
function store() {
  return getStore({ name: "fujicool-data", consistency: "strong" });
}

// Only two things need an admin token:
//  - listing ALL leads (browsing every customer's details)
//  - writing or deleting a product (editing the live catalog/prices)
// Reading a single lead by its own id stays open — that's the public quiz
// flow filling in its own just-created record as the customer progresses,
// not someone browsing other people's leads. Reading products stays open
// too — customers need to see the catalog to get a price.
function requiresAdmin(method, { key, prefix }) {
  if (method === "GET" && prefix != null && prefix.startsWith("lead")) return true;
  if ((method === "POST" || method === "DELETE") && key && key.startsWith("product:")) return true;
  return false;
}

function isAuthorized(req) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) return false;
  return verifyToken(req.headers.get("x-admin-token"), secret);
}

export default async (req) => {
  const url = new URL(req.url);

  try {
    if (req.method === "GET") {
      const prefix = url.searchParams.get("prefix");
      const key = url.searchParams.get("key");

      if (requiresAdmin("GET", { key, prefix }) && !isAuthorized(req)) {
        return new Response("Unauthorized", { status: 401 });
      }

      if (prefix !== null) {
        const { blobs } = await store().list({ prefix });
        return Response.json({ keys: blobs.map((b) => b.key) });
      }
      if (key) {
        const value = await store().get(key);
        if (value === null) return new Response("Not found", { status: 404 });
        return Response.json({ key, value });
      }
      return new Response("Provide ?key= or ?prefix=", { status: 400 });
    }

    if (req.method === "POST") {
      const body = await req.json();
      if (!body?.key) return new Response("Missing key", { status: 400 });
      if (requiresAdmin("POST", { key: body.key }) && !isAuthorized(req)) {
        return new Response("Unauthorized", { status: 401 });
      }
      await store().set(body.key, body.value);
      return Response.json({ key: body.key, value: body.value });
    }

    if (req.method === "DELETE") {
      const key = url.searchParams.get("key");
      if (!key) return new Response("Missing key", { status: 400 });
      if (requiresAdmin("DELETE", { key }) && !isAuthorized(req)) {
        return new Response("Unauthorized", { status: 401 });
      }
      await store().delete(key);
      return Response.json({ key, deleted: true });
    }

    return new Response("Method not allowed", { status: 405 });
  } catch (err) {
    console.error("kv function error:", err);
    return new Response("Internal error", { status: 500 });
  }
};

export const config = { path: "/api/kv" };
