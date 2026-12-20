// PAUM African Marketplace: the public store API used by marketplace/store.js and the chat.
//   GET  /api/store?action=catalog            settings, categories and visible products
//   GET  /api/store?action=image&id=img_…     a product photo
//   POST /api/store?action=order              place an order   {items:[{id,qty}], customer:{name,phone,address,note}, source}
//   POST /api/store?action=status             look up an order {order, phone}
//   POST /api/store?action=pay                send a payment reference {order, phone, method, reference}
// Prices, totals and stock are always worked out here, never taken from the browser or the chat.
"use strict";

const S = require("./_lib/store");

function allowedOrigin(origin) {
  if (!origin) return "";
  const extra = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (extra.includes(origin)) return origin;
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) return origin;
  if (/^https:\/\/(www\.)?paum54\.africa$/i.test(origin)) return origin;
  return "";
}

// Tiny, cacheable answer used by every page to switch the "Pilot" labels to the open-store wording.
async function storeStatus(req, res) {
  let open = false;
  if (S.storeReady()) { try { open = !!(await S.getSettings()).open; } catch (e) { open = false; } }
  res.setHeader("Cache-Control", "public, max-age=30, s-maxage=30, stale-while-revalidate=120");
  res.status(200).json({ open });
}

async function catalog(req, res) {
  const admin = S.isAdmin(req);
  if (!S.storeReady()) return res.status(200).json({ ready: false, settings: { open: false }, products: [], categories: S.CATEGORIES });
  const [settings, products] = await Promise.all([S.getSettings(), S.allProducts()]);
  const preview = admin && !settings.open;
  const visible = settings.open || preview ? products.filter((p) => p.active) : [];
  res.status(200).json({
    ready: true, preview, admin,
    settings: S.publicSettings(settings),
    categories: S.CATEGORIES,
    products: visible.map(S.publicProduct),
  });
}

async function image(req, res) {
  const id = S.query(req).get("id") || "";
  if (!/^img_[A-Z0-9]{6,20}$/.test(id)) return res.status(404).end();
  const rec = S.parse(await S.redis(["GET", S.K.img(id)]), null);
  if (!rec || !rec.d) return res.status(404).end();
  const buf = Buffer.from(rec.d, "base64");
  res.setHeader("Content-Type", /^image\/(jpeg|png|webp)$/.test(rec.t) ? rec.t : "image/jpeg");
  // Photo ids never change, so browsers and Vercel's CDN may keep them for a year.
  res.setHeader("Cache-Control", "public, max-age=31536000, s-maxage=31536000, immutable");
  res.setHeader("Content-Length", buf.length);
  res.status(200).end(buf);
}

async function placeOrder(req, res) {
  const body = S.readBody(req);
  const ip = S.clientIp(req);
  if (await S.limited("order", ip, 8, 3600)) throw S.httpError(429, "Too many orders from this connection. Please try again later or contact PAUM on WhatsApp.");
  const settings = await S.getSettings();
  const testOrder = !settings.open && S.isAdmin(req); // the admin can try the shop before it opens
  if (!settings.open && !testOrder) throw S.httpError(403, "The marketplace is not taking orders yet.");

  const c = body.customer || {};
  const customer = {
    name: S.str(c.name, 80), phone: S.str(c.phone, 30),
    address: S.str(c.address, 300), note: S.str(c.note, 500),
  };
  if (!customer.name) throw S.httpError(400, "Please enter your name.");
  if (S.digits(customer.phone).length < 7) throw S.httpError(400, "Please enter a phone or WhatsApp number we can reach you on.");
  if (!customer.address) throw S.httpError(400, "Please enter your delivery address or pickup location.");

  const wanted = new Map();
  for (const it of Array.isArray(body.items) ? body.items.slice(0, 30) : []) {
    const id = S.str(it && it.id, 40), qty = Math.floor(Number(it && it.qty));
    if (!id || !(qty > 0)) continue;
    wanted.set(id, Math.min(50, (wanted.get(id) || 0) + qty));
  }
  if (!wanted.size) throw S.httpError(400, "Your order has no products.");

  const items = [];
  const touched = [];
  for (const [id, qty] of wanted) {
    const p = await S.getProduct(id);
    if (!p || !p.active) throw S.httpError(400, "One of the products is no longer available. Please refresh the page.");
    if (p.stock !== null && p.stock !== undefined) {
      if (p.stock < qty) throw S.httpError(409, p.stock > 0 ? "Only " + p.stock + " left of " + p.name + "." : p.name + " is sold out.");
      p.stock -= qty; // reserved now; put back if the order is cancelled
      touched.push(p);
    }
    items.push({ id: p.id, name: p.name, price: p.price, qty, business: p.business || "" });
  }
  const total = S.round2(items.reduce((s, it) => s + it.price * it.qty, 0));

  let id;
  for (let i = 0; i < 5; i++) { id = S.newId("PAUM-", 5); if (!(await S.getOrder(id))) break; }
  const now = Date.now();
  const order = {
    id, items, total, currency: settings.currency, customer,
    status: "awaiting_payment", payment: null, source: body.source === "chat" ? "chat" : "web", test: testOrder || undefined,
    createdAt: now, updatedAt: now, history: [{ at: now, status: "awaiting_payment", by: "customer" }],
  };
  for (const p of touched) { p.updatedAt = now; await S.putProduct(p); }
  await S.putOrder(order);
  await S.logActivity((testOrder ? "Test order " : "New order ") + id + " from " + customer.name + " — " + S.money(total, order.currency));
  res.status(201).json({ order: S.publicOrder(order), paymentMethods: S.publicSettings(settings).paymentMethods, whatsapp: settings.whatsapp });
}

async function findOwnOrder(req) {
  const body = S.readBody(req);
  const ip = S.clientIp(req);
  if (await S.limited("lookup", ip, 30, 3600)) throw S.httpError(429, "Too many lookups. Please try again later.");
  const id = S.str(body.order, 20).toUpperCase().replace(/^PAUM(?!-)/, "PAUM-");
  const order = /^PAUM-[A-Z0-9]{5}$/.test(id) ? await S.getOrder(id) : null;
  // Same answer for a wrong number and a wrong phone, so order numbers can't be guessed.
  if (!order || !S.samePhone(order.customer && order.customer.phone, body.phone)) {
    throw S.httpError(404, "We could not find that order. Check the order number and the phone number you used.");
  }
  return { order, body };
}

async function status(req, res) {
  const { order } = await findOwnOrder(req);
  const settings = await S.getSettings();
  res.status(200).json({ order: S.publicOrder(order), paymentMethods: S.publicSettings(settings).paymentMethods, whatsapp: settings.whatsapp });
}

async function pay(req, res) {
  const { order, body } = await findOwnOrder(req);
  if (order.status === "cancelled") throw S.httpError(409, "This order was cancelled. Please contact PAUM on WhatsApp.");
  if (order.status === "paid" || order.status === "completed") throw S.httpError(409, "This order's payment is already confirmed.");
  const reference = S.str(body.reference, 80);
  const method = S.str(body.method, 60);
  if (reference.length < 3) throw S.httpError(400, "Please enter the transaction ID or reference from your payment message.");
  const now = Date.now();
  order.payment = { method, reference, submittedAt: now };
  order.status = "payment_submitted";
  order.updatedAt = now;
  order.history = (order.history || []).concat({ at: now, status: "payment_submitted", by: "customer" });
  await S.putOrder(order);
  await S.logActivity("Payment reference sent for " + order.id + " (" + (method || "method not given") + ": " + reference + ")");
  const settings = await S.getSettings();
  res.status(200).json({ order: S.publicOrder(order), whatsapp: settings.whatsapp });
}

module.exports = async function handler(req, res) {
  const origin = allowedOrigin(req.headers.origin);
  if (origin) { res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin"); }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  const action = S.query(req).get("action") || "";
  if (action !== "image" && action !== "status") res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET" && action === "catalog") return await catalog(req, res);
    if (req.method === "GET" && action === "status") return await storeStatus(req, res);
    if (req.method === "GET" && action === "image") return await image(req, res);
    if (req.method === "POST" && !/application\/json/i.test(req.headers["content-type"] || "")) throw S.httpError(415, "Send JSON.");
    if (req.method === "POST" && action === "order") return await placeOrder(req, res);
    if (req.method === "POST" && action === "status") return await status(req, res);
    if (req.method === "POST" && action === "pay") return await pay(req, res);
    res.status(404).json({ error: "Unknown request." });
  } catch (e) { S.sendError(res, e); }
};
