// Shared code for the PAUM African Marketplace API (store.js, admin.js, chat.js).
// Files in api/_lib are not served as endpoints; Vercel only bundles them.
//
// Storage: a Redis database connected to the Vercel project. Either kind works:
//   Vercel "Redis" database        → REDIS_URL  (redis:// or rediss://)
//   Upstash for Redis (REST API)   → KV_REST_API_URL + KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL + _TOKEN)
// Admin sign-in:
//   ADMIN_PASSWORD        (required for /admin) the store manager's password
//   ADMIN_SESSION_SECRET  (optional) signs sign-in cookies; changing the password also signs everyone out
"use strict";

const crypto = require("crypto");
const redisTcp = require("./redis-tcp");

const K = {
  products: "paum:products",
  orders: "paum:orders",
  settings: "paum:settings",
  log: "paum:log",
  img: (id) => "paum:img:" + id,
  rl: (kind, who) => "paum:rl:" + kind + ":" + who,
};

const CATEGORIES = [
  { id: "textiles", label: "Textiles & Fashion", glyph: "🧵" },
  { id: "art", label: "Art & Carvings", glyph: "🎨" },
  { id: "jewelry", label: "Jewelry & Beads", glyph: "📿" },
  { id: "food", label: "Food & Spices", glyph: "🌶️" },
  { id: "beauty", label: "Natural Beauty", glyph: "🌿" },
  { id: "books", label: "Books & Education", glyph: "📚" },
  { id: "home", label: "Home & Décor", glyph: "🏺" },
  { id: "other", label: "Other", glyph: "✦" },
];
const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

const ORDER_STATUSES = ["awaiting_payment", "payment_submitted", "paid", "completed", "cancelled"];
const STATUS_LABELS = {
  awaiting_payment: "Awaiting payment",
  payment_submitted: "Payment sent — being verified",
  paid: "Payment confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

const DEFAULT_SETTINGS = {
  open: false,
  currency: "USD",
  notice: "",
  delivery: "Delivery cost and time are confirmed with you on WhatsApp after you order.",
  whatsapp: "231776873650",
  paymentMethods: [],
};

/* ---------------- Redis (Upstash REST) ---------------- */
// Vercel may add a custom prefix to the database variables (e.g. STORAGE_KV_REST_API_URL), so accept any
// variable ending in KV_REST_API_URL / REDIS_REST_URL together with its matching token.
function redisConfig() {
  const env = process.env;
  const pairs = [["KV_REST_API_URL", "KV_REST_API_TOKEN"], ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"], ["REDIS_REST_URL", "REDIS_REST_TOKEN"]];
  for (const [u, t] of pairs) if (env[u] && env[t]) return { url: env[u].replace(/\/+$/, ""), token: env[t] };
  for (const name of Object.keys(env)) {
    for (const [u, t] of pairs) {
      if (name.endsWith(u) && env[name]) {
        const token = env[name.slice(0, -u.length) + t];
        if (token && /^https:\/\//.test(env[name])) return { url: env[name].replace(/\/+$/, ""), token };
      }
    }
  }
  return null;
}
// Names (never values) of database-like variables, to help diagnose setup.
function storeVarNames() {
  return Object.keys(process.env).filter((n) => /KV_|REDIS|UPSTASH/i.test(n)).sort();
}
function redisUrl() {
  const env = process.env;
  if (/^rediss?:\/\//.test(env.REDIS_URL || "")) return env.REDIS_URL;
  if (/^rediss?:\/\//.test(env.KV_URL || "")) return env.KV_URL;
  const name = Object.keys(env).find((n) => /(^|_)(REDIS_URL|KV_URL)$/.test(n) && /^rediss?:\/\//.test(env[n] || ""));
  return name ? env[name] : "";
}
function storeReady() { return !!(redisConfig() || redisUrl()); }

async function redis(cmd) {
  const c = redisConfig();
  if (!c) {
    const url = redisUrl();
    if (!url) throw httpError(503, "The store database is not connected yet.");
    try { return await redisTcp.command(url, cmd); } catch (e) {
      console.error("Redis error", e && e.message);
      throw httpError(502, "The store database did not answer. Please try again.");
    }
  }
  const r = await fetch(c.url, {
    method: "POST",
    headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
    signal: AbortSignal.timeout(10000),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data || data.error) {
    console.error("Redis error", r.status, data && data.error);
    throw httpError(502, "The store database did not answer. Please try again.");
  }
  return data.result;
}

const parse = (s, fallback) => { try { return s == null ? fallback : JSON.parse(s); } catch (e) { return fallback; } };

async function getSettings() {
  const s = parse(await redis(["GET", K.settings]), {});
  return Object.assign({}, DEFAULT_SETTINGS, s || {});
}
async function saveSettings(s) { await redis(["SET", K.settings, JSON.stringify(s)]); return s; }

async function allProducts() {
  const flat = (await redis(["HGETALL", K.products])) || [];
  const out = [];
  for (let i = 1; i < flat.length; i += 2) { const p = parse(flat[i], null); if (p) out.push(p); }
  out.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0));
  return out;
}
async function getProduct(id) { return parse(await redis(["HGET", K.products, String(id)]), null); }
async function putProduct(p) { await redis(["HSET", K.products, p.id, JSON.stringify(p)]); return p; }

async function allOrders() {
  const flat = (await redis(["HGETALL", K.orders])) || [];
  const out = [];
  for (let i = 1; i < flat.length; i += 2) { const o = parse(flat[i], null); if (o) out.push(o); }
  out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return out;
}
async function getOrder(id) { return parse(await redis(["HGET", K.orders, String(id).toUpperCase()]), null); }
async function putOrder(o) { await redis(["HSET", K.orders, o.id, JSON.stringify(o)]); return o; }

async function logActivity(text) {
  try {
    await redis(["LPUSH", K.log, JSON.stringify({ at: Date.now(), text: String(text).slice(0, 300) })]);
    await redis(["LTRIM", K.log, "0", "199"]);
  } catch (e) { /* the log is a convenience; never block the real action */ }
}

// Fixed-window limiter in Redis, so it holds across serverless instances.
async function limited(kind, who, max, windowSec) {
  const key = K.rl(kind, who);
  const n = await redis(["INCR", key]);
  if (n === 1) await redis(["EXPIRE", key, String(windowSec)]);
  return n > max;
}

/* ---------------- Helpers ---------------- */
function httpError(status, message) { const e = new Error(message); e.status = status; return e; }
function newId(prefix, len) {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I/L, easy to read on the phone
  const bytes = crypto.randomBytes(len);
  let s = "";
  for (let i = 0; i < len; i++) s += abc[bytes[i] % abc.length];
  return prefix + s;
}
const str = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
const digits = (v) => String(v || "").replace(/\D/g, "");
const round2 = (n) => Math.round(Number(n) * 100) / 100;
function money(n, currency) { return (currency === "LRD" ? "L$" : "$") + Number(n || 0).toFixed(2); }
function clientIp(req) { return String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown"; }
function query(req) { return new URL(req.url, "http://local").searchParams; }
function readBody(req) {
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = null; } }
  return b && typeof b === "object" ? b : {};
}
function samePhone(a, b) {
  const x = digits(a), y = digits(b);
  if (x.length < 6 || y.length < 6) return false;
  const n = Math.min(7, x.length, y.length);
  return x.slice(-n) === y.slice(-n);
}

// Validate a product from the admin (new or update). Returns a clean object or throws 400.
function cleanProduct(input, existing) {
  const p = Object.assign({}, existing || {});
  const has = (k) => Object.prototype.hasOwnProperty.call(input, k);
  if (has("name") || !existing) p.name = str(input.name, 120);
  if (!p.name) throw httpError(400, "Every product needs a name.");
  if (has("price") || !existing) {
    const raw = String(input.price == null ? "" : input.price).replace(/[^0-9.]/g, "");
    const price = round2(raw);
    if (!/\d/.test(raw) || !isFinite(price) || price <= 0 || price > 1000000) throw httpError(400, "Please give a price, for example 25 or 12.50.");
    p.price = price;
  }
  if (has("category") || !existing) p.category = CATEGORY_IDS.includes(input.category) ? input.category : "other";
  if (has("description") || !existing) p.description = str(input.description, 2000);
  if (has("business") || !existing) p.business = str(input.business, 120);
  if (has("country") || !existing) p.country = str(input.country, 60);
  if (has("stock") || !existing) {
    const s = input.stock;
    p.stock = s === null || s === "" || s === undefined ? null : Math.max(0, Math.min(1000000, parseInt(s, 10) || 0));
  }
  if (has("active") || !existing) p.active = input.active === undefined ? true : !!input.active;
  if (has("featured") || !existing) p.featured = !!input.featured;
  if (has("images") || !existing) {
    p.images = (Array.isArray(input.images) ? input.images : [])
      .map((x) => str(x, 40)).filter((x) => /^img_[A-Z0-9]+$/.test(x)).slice(0, 6);
  }
  return p;
}

// What shoppers may see of a product.
function publicProduct(p) {
  return {
    id: p.id, name: p.name, price: p.price, category: p.category, description: p.description,
    business: p.business, country: p.country, images: p.images || [], featured: !!p.featured,
    stock: p.stock, inStock: p.stock === null || p.stock === undefined || p.stock > 0,
  };
}
function publicSettings(s) {
  return {
    open: !!s.open, currency: s.currency, notice: s.notice, delivery: s.delivery, whatsapp: s.whatsapp,
    paymentMethods: (s.paymentMethods || []).filter((m) => m && m.name),
  };
}
// What a customer may see of their own order (no address).
function publicOrder(o) {
  return {
    id: o.id, status: o.status, statusLabel: STATUS_LABELS[o.status] || o.status,
    items: o.items, total: o.total, currency: o.currency, createdAt: o.createdAt,
    payment: o.payment ? { method: o.payment.method, reference: o.payment.reference, submittedAt: o.payment.submittedAt } : null,
    customerName: o.customer && o.customer.name,
  };
}

/* ---------------- Admin sessions ---------------- */
const COOKIE = "paum_admin";
const SESSION_DAYS = 7;
function sessionSecret() {
  const pw = process.env.ADMIN_PASSWORD || "";
  return crypto.createHash("sha256")
    .update((process.env.ADMIN_SESSION_SECRET || "") + "|" + pw + "|" + ((redisConfig() || {}).token || redisUrl()))
    .digest();
}
function sign(payload) { return crypto.createHmac("sha256", sessionSecret()).update(payload).digest("base64url"); }
function makeSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + SESSION_DAYS * 864e5, n: crypto.randomBytes(8).toString("hex") })).toString("base64url");
  return payload + "." + sign(payload);
}
function readCookie(req, name) {
  const m = String(req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(name + "="));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : "";
}
function isAdmin(req) {
  if (!process.env.ADMIN_PASSWORD) return false;
  const tok = readCookie(req, COOKIE);
  const i = tok.lastIndexOf(".");
  if (i < 1) return false;
  const payload = tok.slice(0, i), sig = Buffer.from(tok.slice(i + 1));
  const good = Buffer.from(sign(payload));
  if (sig.length !== good.length || !crypto.timingSafeEqual(sig, good)) return false;
  const data = parse(Buffer.from(payload, "base64url").toString(), null);
  return !!(data && data.exp > Date.now());
}
function sessionCookie(value, maxAgeSec) {
  const secure = process.env.VERCEL || process.env.NODE_ENV === "production" ? "; Secure" : "";
  return COOKIE + "=" + value + "; Path=/api; HttpOnly; SameSite=Strict; Max-Age=" + maxAgeSec + secure;
}
function passwordMatches(given) {
  const want = process.env.ADMIN_PASSWORD || "";
  if (!want) return false;
  const a = crypto.createHash("sha256").update(String(given || "")).digest();
  const b = crypto.createHash("sha256").update(want).digest();
  return crypto.timingSafeEqual(a, b);
}

/* ---------------- Grandpa AI ---------------- */
const GRANDPA_URL = "https://libgrandpaai.com/v1/chat/completions";
function grandpaUrl() {
  let u = String(process.env.GRANDPA_AI_API_URL || "").trim().replace(/\/+$/, "");
  if (!u) return GRANDPA_URL;
  if (!/\/chat\/completions$/.test(u)) u += "/chat/completions";
  return u;
}
function extractReply(data) {
  if (!data || typeof data !== "object") return "";
  const c = data.choices && data.choices[0];
  if (c && c.message && typeof c.message.content === "string") return c.message.content;
  if (c && typeof c.text === "string") return c.text;
  return "";
}
// Calls Grandpa AI. Returns { reply } or throws an error with .status and a friendly message.
async function askGrandpa(messages, opts) {
  const key = process.env.GRANDPA_AI_API_KEY;
  if (!key) throw httpError(503, "The assistant is not configured yet (GRANDPA_AI_API_KEY).");
  const o = opts || {};
  const payload = {
    model: (process.env.GRANDPA_AI_MODEL || process.env.GRANDPA_MODEL || "grandpa-ai").trim(),
    messages, max_tokens: 1500, temperature: o.temperature == null ? 0.7 : o.temperature,
    grandpa: { persona: o.persona || "culture" },
  };
  // Grandpa AI uses part of max_tokens before writing; retry once if the answer comes back empty.
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch(grandpaUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(o.timeout || 25000),
    });
    const data = await r.json().catch(() => null);
    if (!r.ok) {
      const code = data && data.error && (data.error.code || data.error.type);
      console.error("Grandpa AI error", r.status, JSON.stringify(data).slice(0, 400));
      const e = httpError(r.status === 429 ? 429 : 502, r.status === 429
        ? "The assistant is busy. Please wait a minute and try again." + (code ? " (" + code + ")" : "")
        : "The assistant could not be reached just now. (Grandpa AI replied with code " + r.status + (code ? ": " + code : "") + ")");
      e.code = code;
      throw e;
    }
    const reply = extractReply(data).trim();
    if (reply) return { reply };
  }
  throw httpError(502, "The assistant gave an empty answer. Please try again.");
}

/* Grandpa AI accepts at most 8,000 characters per message and 24,000 per request.
   These helpers split long data over several system messages and trim old chat turns. */
const MSG_MAX = 7800, REQ_MAX = 23000;
function jsonChunks(label, arr, budget) {
  const out = [];
  let cur = [], size = 0, used = 0, dropped = 0;
  for (const item of arr) {
    const s = JSON.stringify(item);
    if (used + s.length > budget) { dropped++; continue; }
    if (size + s.length + label.length + 40 > MSG_MAX && cur.length) { out.push(cur); cur = []; size = 0; }
    cur.push(s); size += s.length + 1; used += s.length + 1;
  }
  if (cur.length) out.push(cur);
  return out.map((c, i) => ({
    role: "system",
    content: label + (out.length > 1 ? " (part " + (i + 1) + " of " + out.length + ")" : "") + ":\n[" + c.join(",") + "]" +
      (dropped && i === out.length - 1 ? "\n(" + dropped + " more not shown here.)" : ""),
  }));
}
function fitHistory(history, budget) {
  const out = [];
  let used = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const len = history[i].content.length;
    if (used + len > budget && out.length) break;
    out.unshift(history[i]); used += len;
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}
const msgChars = (msgs) => msgs.reduce((n, m) => n + (typeof m.content === "string" ? m.content.length : 0), 0);

function sendError(res, e) {
  const status = e && e.status ? e.status : 500;
  if (status >= 500 && !(e && e.status)) console.error(e);
  res.status(status).json({ error: (e && e.status && e.message) || "Something went wrong. Please try again." });
}

module.exports = {
  K, CATEGORIES, CATEGORY_IDS, ORDER_STATUSES, STATUS_LABELS, DEFAULT_SETTINGS,
  redis, storeReady, storeVarNames, parse, getSettings, saveSettings, allProducts, getProduct, putProduct,
  allOrders, getOrder, putOrder, logActivity, limited,
  httpError, newId, str, digits, round2, money, clientIp, query, readBody, samePhone,
  cleanProduct, publicProduct, publicSettings, publicOrder,
  isAdmin, makeSession, sessionCookie, passwordMatches, SESSION_DAYS,
  askGrandpa, sendError, jsonChunks, fitHistory, msgChars, MSG_MAX, REQ_MAX,
};
