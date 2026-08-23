// Drop-in replacement for the Claude-artifact-only `window.storage` API.
// Same method names/shapes (get/set/delete/list), so most of the app didn't
// need to change — only the transport did. Backed by a Netlify Function
// (netlify/functions/kv.js) that uses Netlify Blobs.
//
// The old `shared` boolean (personal vs shared data) from the artifact
// version has no meaning here — there are no per-visitor accounts, so
// everything is one shared store. That argument slot is now used for an
// optional admin session token instead, sent only by the handful of calls
// that need it (see AdminPanel in App.jsx). Existing call sites that still
// pass the old `true` literal are harmless: it's simply not a valid token,
// which only matters for the few endpoints that actually check one.

const BASE = "/api/kv";

function headers(token) {
  const h = { "Content-Type": "application/json" };
  if (typeof token === "string" && token) h["x-admin-token"] = token;
  return h;
}

export const storage = {
  async get(key, token) {
    const res = await fetch(`${BASE}?key=${encodeURIComponent(key)}`, { headers: headers(token) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`storage.get failed: ${res.status}`);
    return res.json(); // { key, value }
  },

  async set(key, value, token) {
    const res = await fetch(BASE, {
      method: "POST",
      headers: headers(token),
      body: JSON.stringify({ key, value }),
    });
    if (!res.ok) throw new Error(`storage.set failed: ${res.status}`);
    return res.json(); // { key, value }
  },

  async delete(key, token) {
    const res = await fetch(`${BASE}?key=${encodeURIComponent(key)}`, {
      method: "DELETE",
      headers: headers(token),
    });
    if (!res.ok) throw new Error(`storage.delete failed: ${res.status}`);
    return res.json(); // { key, deleted }
  },

  async list(prefix, token) {
    const res = await fetch(`${BASE}?prefix=${encodeURIComponent(prefix || "")}`, { headers: headers(token) });
    if (!res.ok) throw new Error(`storage.list failed: ${res.status}`);
    return res.json(); // { keys: [...] }
  },
};
