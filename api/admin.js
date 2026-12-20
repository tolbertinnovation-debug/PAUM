// PAUM African Marketplace: the store manager's API, used by /admin.
// Every action except "me" and "login" needs the signed-in admin cookie.
//   GET  ?action=me | data
//   POST ?action=login | logout | product | product-delete | image | order-status | order-delete | settings | assistant | describe
"use strict";

const S = require("./_lib/store");

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;

function requireAdmin(req) { if (!S.isAdmin(req)) throw S.httpError(401, "Please sign in again."); }

// Requests that change things must come from this site as JSON (stops other sites posting forms).
function checkSameSite(req) {
  if (!/application\/json/i.test(req.headers["content-type"] || "")) throw S.httpError(415, "Send JSON.");
  const origin = req.headers.origin;
  if (origin) {
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "");
    if (origin.replace(/^https?:\/\//, "") !== host) throw S.httpError(403, "Request refused.");
  }
}

async function me(req, res) {
  res.status(200).json({
    admin: S.isAdmin(req),
    configured: { password: !!process.env.ADMIN_PASSWORD, store: S.storeReady(), ai: !!process.env.GRANDPA_AI_API_KEY },
    // Only before the store works: which database-like setting names this deployment can see (no values).
    storeVars: S.storeReady() ? undefined : S.storeVarNames(),
  });
}

async function login(req, res) {
  if (!process.env.ADMIN_PASSWORD) throw S.httpError(503, "Set ADMIN_PASSWORD in Vercel first (see the README).");
  if (!S.storeReady()) throw S.httpError(503, "Connect the Upstash Redis database in Vercel first (see the README).");
  const ip = S.clientIp(req);
  if (await S.limited("login", ip, 8, 900)) throw S.httpError(429, "Too many attempts. Please wait 15 minutes.");
  const body = S.readBody(req);
  if (!S.passwordMatches(body.password)) throw S.httpError(401, "That password is not correct.");
  res.setHeader("Set-Cookie", S.sessionCookie(S.makeSession(), S.SESSION_DAYS * 86400));
  await S.logActivity("Signed in");
  res.status(200).json({ ok: true });
}

async function logout(req, res) {
  res.setHeader("Set-Cookie", S.sessionCookie("", 0));
  res.status(200).json({ ok: true });
}

async function data(req, res) {
  const [settings, products, orders, log] = await Promise.all([
    S.getSettings(), S.allProducts(), S.allOrders(), S.redis(["LRANGE", S.K.log, "0", "59"]),
  ]);
  res.status(200).json({
    settings, products, orders: orders.slice(0, 500), categories: S.CATEGORIES,
    statuses: S.ORDER_STATUSES.map((s) => ({ id: s, label: S.STATUS_LABELS[s] })),
    log: (log || []).map((l) => S.parse(l, null)).filter(Boolean),
    ai: !!process.env.GRANDPA_AI_API_KEY,
  });
}

async function saveProduct(req, res) {
  const input = (S.readBody(req).product) || {};
  const existing = input.id ? await S.getProduct(S.str(input.id, 40)) : null;
  if (input.id && !existing) throw S.httpError(404, "That product no longer exists.");
  const p = S.cleanProduct(input, existing);
  const now = Date.now();
  if (!existing) { p.id = S.newId("p_", 8); p.createdAt = now; }
  p.updatedAt = now;
  await S.putProduct(p);
  await S.logActivity((existing ? "Updated product: " : "Added product: ") + p.name);
  res.status(200).json({ product: p });
}

async function deleteProduct(req, res) {
  const id = S.str(S.readBody(req).id, 40);
  const p = await S.getProduct(id);
  if (!p) throw S.httpError(404, "That product no longer exists.");
  await S.redis(["HDEL", S.K.products, id]);
  // Remove its photos unless another product uses them too.
  const others = await S.allProducts();
  for (const img of p.images || []) {
    if (!others.some((o) => (o.images || []).includes(img))) await S.redis(["DEL", S.K.img(img)]);
  }
  await S.logActivity("Deleted product: " + p.name);
  res.status(200).json({ ok: true });
}

async function uploadImage(req, res) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(S.readBody(req).data || ""));
  if (!m) throw S.httpError(400, "Please choose a JPEG, PNG or WebP photo.");
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > MAX_IMAGE_BYTES) throw S.httpError(413, "That photo is too large. Please use one under 1.5 MB.");
  const id = S.newId("img_", 12);
  await S.redis(["SET", S.K.img(id), JSON.stringify({ t: m[1], d: m[2] })]);
  res.status(200).json({ id, url: "/api/store?action=image&id=" + id });
}

async function setOrderStatus(req, res) {
  const body = S.readBody(req);
  const order = await S.getOrder(S.str(body.order, 20));
  if (!order) throw S.httpError(404, "That order was not found.");
  const status = S.str(body.status, 30);
  if (!S.ORDER_STATUSES.includes(status)) throw S.httpError(400, "Unknown order status.");
  if (status === order.status) return res.status(200).json({ order });
  // Cancelling puts reserved stock back; reopening a cancelled order reserves it again.
  const restock = status === "cancelled" ? 1 : order.status === "cancelled" ? -1 : 0;
  if (restock) {
    for (const it of order.items) {
      const p = await S.getProduct(it.id);
      if (p && p.stock !== null && p.stock !== undefined) { p.stock = Math.max(0, p.stock + restock * it.qty); await S.putProduct(p); }
    }
  }
  const now = Date.now();
  order.status = status;
  order.updatedAt = now;
  order.history = (order.history || []).concat({ at: now, status, by: "admin" });
  await S.putOrder(order);
  await S.logActivity("Order " + order.id + ": " + S.STATUS_LABELS[status]);
  res.status(200).json({ order });
}

async function deleteOrder(req, res) {
  const order = await S.getOrder(S.str(S.readBody(req).order, 20));
  if (!order) throw S.httpError(404, "That order was not found.");
  if (order.status !== "cancelled" && order.status !== "completed") throw S.httpError(409, "Cancel or complete an order before deleting it.");
  await S.redis(["HDEL", S.K.orders, order.id]);
  await S.logActivity("Deleted order " + order.id);
  res.status(200).json({ ok: true });
}

async function saveSettings(req, res) {
  const input = S.readBody(req).settings || {};
  const s = await S.getSettings();
  const has = (k) => Object.prototype.hasOwnProperty.call(input, k);
  const wasOpen = s.open;
  if (has("open")) s.open = !!input.open;
  if (has("currency")) s.currency = input.currency === "LRD" ? "LRD" : "USD";
  if (has("notice")) s.notice = S.str(input.notice, 300);
  if (has("delivery")) s.delivery = S.str(input.delivery, 600);
  if (has("whatsapp")) s.whatsapp = S.digits(input.whatsapp).slice(0, 15) || S.DEFAULT_SETTINGS.whatsapp;
  if (has("paymentMethods")) {
    s.paymentMethods = (Array.isArray(input.paymentMethods) ? input.paymentMethods : []).slice(0, 8)
      .map((m) => ({ name: S.str(m && m.name, 60), details: S.str(m && m.details, 400) }))
      .filter((m) => m.name);
  }
  await S.saveSettings(s);
  await S.logActivity(wasOpen !== s.open ? (s.open ? "Opened the store to the public" : "Closed the store (pilot page shown)") : "Updated store settings");
  res.status(200).json({ settings: s });
}

/* ---------------- Store manager assistant ---------------- */
function assistantPrompt(settings, products, orders) {
  const fmtDate = (t) => new Date(t).toISOString().slice(0, 10);
  return `You are the store manager assistant inside the admin panel of the PAUM African Marketplace (PAUM AfriBiz Connect), the online store of the Pan-African Unification Movement. You talk only with the store administrator, who is signed in.

You help the administrator add, change, hide and remove products, follow orders and payments, and change store settings. Be brief, clear and practical. Plain text; short lists are fine.

When the administrator asks you to change something, reply with ONE short sentence describing what will happen, then the actions in a fenced block exactly like this:
\`\`\`actions
[{"type":"add_product","name":"…","price":25,"category":"jewelry","description":"…","stock":6}]
\`\`\`
The administrator reviews each action and presses Apply. Nothing changes until then, so never say a change is already done.

Action types (use only these):
- add_product {name, price, category, description, stock, business, country, featured}  — stock is a whole number, or null for unlimited
- update_product {id, and only the fields to change: name, price, category, description, stock, business, country, featured, active}  — active:false hides a product from shoppers, active:true shows it
- delete_product {id}  — permanent; suggest hiding (active:false) if they may want it back
- set_store_open {open: true|false}  — true opens the store to the public; false shows the pilot page
- set_order_status {order, status}  — status: awaiting_payment, payment_submitted, paid (payment confirmed), completed (delivered), cancelled (puts stock back)
- update_settings {notice, delivery, currency ("USD" or "LRD"), paymentMethods: [{name, details}]}  — paymentMethods replaces the whole list

Rules:
- Use only product ids and order numbers from the data below. Never invent them. If a name matches several products, ask which one.
- If something needed is missing (for example a price), ask for it instead of guessing. You may write product descriptions yourself when asked; keep them honest, 2–3 sentences, and never invent facts such as materials or origin that you were not told or cannot see.
- If the administrator attached a photo, look at it: you can describe the product from it. Photos the administrator attaches are added to the product automatically when they apply an add_product or update_product action.
- Before confirming a payment (status paid), remind the administrator to check that the money actually arrived in the mobile money or bank account with the reference shown.
- Questions that change nothing are answered in plain text with no actions block.
- Categories: ${S.CATEGORIES.map((c) => c.id + " (" + c.label + ")").join(", ")}.

Store settings: ${JSON.stringify({ open: settings.open, currency: settings.currency, notice: settings.notice, delivery: settings.delivery, paymentMethods: settings.paymentMethods }).slice(0, 1500)}
Today's date: ${fmtDate(Date.now())}. There are ${products.length} products and ${orders.length} orders in total; they follow in the next messages.`;
}
function assistantContext(settings, products, orders) {
  const prod = products.map((p) => ({
    id: p.id, name: p.name, price: p.price, category: p.category, stock: p.stock === null || p.stock === undefined ? "unlimited" : p.stock,
    visible: !!p.active, featured: !!p.featured || undefined, business: p.business || undefined, photos: (p.images || []).length,
  }));
  const ord = orders.slice(0, 40).map((o) => ({
    order: o.id, date: new Date(o.createdAt).toISOString().slice(0, 10), status: o.status, total: o.total, customer: o.customer && o.customer.name,
    items: o.items.map((i) => i.qty + "x " + i.name).join(", ").slice(0, 200),
    payment: o.payment ? ((o.payment.method || "") + " ref " + o.payment.reference).slice(0, 120) : undefined,
  }));
  return [{ role: "system", content: assistantPrompt(settings, products, orders) }]
    .concat(S.jsonChunks("Products", prod, 9000))
    .concat(S.jsonChunks("Recent orders, newest first", ord, 5000));
}

async function imageParts(ids) {
  const parts = [];
  for (const id of (Array.isArray(ids) ? ids : []).slice(0, 3)) {
    if (!/^img_[A-Z0-9]{6,20}$/.test(String(id))) continue;
    const rec = S.parse(await S.redis(["GET", S.K.img(id)]), null);
    if (rec && rec.d && rec.d.length < 1350000) parts.push({ type: "image_url", image_url: { url: "data:" + rec.t + ";base64," + rec.d } });
  }
  return parts;
}

async function askWithOptionalImages(messages, parts, opts) {
  if (!parts.length) return S.askGrandpa(messages, opts);
  const last = messages[messages.length - 1];
  const withImages = messages.slice(0, -1).concat({ role: "user", content: [{ type: "text", text: last.content }].concat(parts) });
  try { return await S.askGrandpa(withImages, opts); } catch (e) {
    if (e.code !== "attachments_unsupported" && e.status !== 400) throw e;
    const note = { role: "user", content: last.content + "\n\n(The photo could not be viewed just now.)" };
    return S.askGrandpa(messages.slice(0, -1).concat(note), opts);
  }
}

async function assistant(req, res) {
  const body = S.readBody(req);
  const history = [];
  for (const m of (Array.isArray(body.messages) ? body.messages : []).slice(-20)) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") continue;
    const content = m.content.trim().slice(0, 4000);
    if (content) history.push({ role: m.role, content });
  }
  if (!history.length || history[history.length - 1].role !== "user") throw S.httpError(400, "Please type a message.");
  const [settings, products, orders] = await Promise.all([S.getSettings(), S.allProducts(), S.allOrders()]);
  const context = assistantContext(settings, products, orders);
  const messages = context.concat(S.fitHistory(history, S.REQ_MAX - S.msgChars(context)));
  const out = await askWithOptionalImages(messages, await imageParts(body.images), { persona: "business", temperature: 0.2, timeout: 28000 });
  res.status(200).json({ reply: out.reply });
}

async function describe(req, res) {
  const body = S.readBody(req);
  const name = S.str(body.name, 120);
  if (!name && !body.imageId) throw S.httpError(400, "Add a product name or photo first.");
  const facts = [
    name && "Product name: " + name,
    body.category && "Category: " + S.str(body.category, 30),
    body.business && "Made or sold by: " + S.str(body.business, 120),
    body.country && "Country: " + S.str(body.country, 60),
    body.notes && "Notes from the store manager: " + S.str(body.notes, 800),
  ].filter(Boolean).join("\n");
  const messages = [
    { role: "system", content: "You write short product descriptions for the PAUM African Marketplace, an online store for African-made products. Write 2–3 warm, honest sentences for shoppers. Use only the facts given and what you can see in the photo; never invent materials, sizes, origin or claims. Reply with the description only: no title, no quotes, no markdown." },
    { role: "user", content: facts || "Describe the product in the photo." },
  ];
  const out = await askWithOptionalImages(messages, await imageParts(body.imageId ? [body.imageId] : []), { persona: "business", temperature: 0.6 });
  res.status(200).json({ description: out.reply.replace(/^["“]|["”]$/g, "").trim() });
}

const POST = {
  login, logout, product: saveProduct, "product-delete": deleteProduct, image: uploadImage,
  "order-status": setOrderStatus, "order-delete": deleteOrder, settings: saveSettings, assistant, describe,
};

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  const action = S.query(req).get("action") || "";
  try {
    if (req.method === "GET" && action === "me") return await me(req, res);
    if (req.method === "GET" && action === "data") { requireAdmin(req); return await data(req, res); }
    if (req.method === "POST" && POST[action]) {
      checkSameSite(req);
      if (action !== "login" && action !== "logout") requireAdmin(req);
      return await POST[action](req, res);
    }
    res.status(404).json({ error: "Unknown request." });
  } catch (e) { S.sendError(res, e); }
};
