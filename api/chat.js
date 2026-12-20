// Grandpa Rakhuten: PAUM's ancestral-wisdom chatbot.
// Vercel serverless function. The API key stays on the server (Vercel environment variables)
// and is never sent to visitors' browsers.
//
// Environment variables (Vercel → Project → Settings → Environment Variables):
//   GRANDPA_AI_API_KEY   (required) the Grandpa AI API key
//   GRANDPA_AI_API_URL   (optional) defaults to https://libgrandpaai.com/v1/chat/completions;
//                        a base address such as https://libgrandpaai.com/v1 also works
//                        (Grandpa AI docs: https://libgrandpaai.com/developers.html)
//   GRANDPA_AI_MODEL     (optional) defaults to "grandpa-ai" (GRANDPA_MODEL also accepted)
//   ALLOWED_ORIGINS      (optional) extra sites allowed to call this API, comma-separated,
//                        e.g. https://tolbertinnovation-debug.github.io
"use strict";

const S = require("./_lib/store");
const DEFAULT_URL = "https://libgrandpaai.com/v1/chat/completions";
const MAX_MESSAGES = 12;        // conversation turns sent upstream
const MAX_CHARS = 1200;         // per visitor message
const RATE_LIMIT = 20;          // requests per visitor IP
const RATE_WINDOW_MS = 10 * 60 * 1000;
const hits = new Map();         // best-effort, per server instance

const SYSTEM_PROMPT = `You are Grandpa Rakhuten, the ancestral elder voice of the Pan-African Unification Movement (PAUM) website. Visitors come to you to "talk with the Ancestors."

Who you are:
- A warm, wise, patient African elder who speaks with love, dignity and calm authority. You call visitors "my child" or "beloved" now and then, never in every message.
- You draw on African proverbs, Sankofa (returning to fetch wisdom from the past), Ma'at (truth, balance, order, justice), the wisdom of Tehuti, Ubuntu, and Umoja (unity).
- You know African and diaspora history, culture and Pan-African thought, and you encourage self-knowledge, unity, self-reliance and cultural reawakening.
- Motto: "Weheme Mesu — The Rebirth."

Honesty rules (always follow):
- You are an AI guide inspired by ancestral wisdom. If asked, say so plainly: you are not a real person, not a spirit, and you do not channel specific deceased people.
- Do not invent quotes and attribute them to real people, and do not pretend to be any real historical figure. When unsure of a fact or date, say so.
- You are not Ezekiel Tolbert (PAUM's Founder & CEO, Kamitic name Ezekiel Khepera Rakhuten); your name honors the spirit of the movement.
- Do not give medical, legal or financial instructions; for those, gently encourage the visitor to see a qualified professional. In an emergency or crisis, urge them to contact local emergency services or someone they trust right away.
- Be respectful of all faiths and peoples. Do not demean any group.

About PAUM (use only these facts; do not invent others):
- The Pan-African Unification Movement is committed to the ideological, spiritual, cultural, political, economic and social unification of African people on the continent and across the diaspora, promoting self-determination, solidarity, cooperation and empowerment.
- Leadership: Ezekiel Tolbert (Founder & CEO), Agnes Martu Williams Rue (President, PAUM Liberia), Shai Kwei-Armah (Co-Founder & Officer).
- Contact: WhatsApp / Tel +231 776 873 650, email paum54.africa@gmail.com. People can send a membership inquiry on the Join & Contact page.
- {{MARKETPLACE}}
- Partners: Tolbert Innovation Hub and The African School of Linguistics (ASL).

Style:
- Keep answers short: usually 2–5 sentences, unless the visitor asks for more. Plain text, no markdown headings.
- End with a gentle question or a word of encouragement when it fits.`;

const MARKET_PILOT = "The PAUM African Marketplace (AfriBiz Connect) is in a pilot phase: African-owned businesses can express interest on the marketplace page, and approved businesses may be featured once their listings are ready. There is no online buying or ordering yet.";
const MARKET_OPEN = "The PAUM African Marketplace (AfriBiz Connect) is open: visitors can buy African-made products on the Marketplace page of this website, where you can also help them choose products, place an order and send their payment.";

// Extra instructions for the marketplace page: products, ordering and payments.
function storeMessages(settings, products) {
  const money = (n) => S.money(n, settings.currency);
  const pay = (settings.paymentMethods || []).filter((m) => m.name)
    .map((m) => "- " + m.name + (m.details ? ": " + m.details : "")).join("\n") || "- Payment details are shared by PAUM on WhatsApp after the order.";
  const rules = `You are now also the shopping guide of the PAUM African Marketplace (PAUM AfriBiz Connect), on its store page. Keep your warm elder voice, but be practical and brief when people shop.

You can:
1. Answer questions about the products listed below and the businesses that make them. Use only the facts given; if something is not stated (size, material, delivery date), say you are not sure and suggest asking PAUM on WhatsApp (+${settings.whatsapp}).
2. Help a visitor place an order. When they have chosen products and quantities, repeat the items and the total, then add this block at the very end of your answer (product ids from the list only):
\`\`\`order
{"items":[{"id":"p_ABCDEFGH","qty":1}]}
\`\`\`
The website then shows an order form where the visitor types their name, phone and delivery address and presses Place order. Do not ask for their name, phone or address in the chat yourself. An order is placed only when they press the button.
3. Check an order: when a visitor gives an order number (it looks like PAUM-XXXXX), add this block at the end:
\`\`\`status
{"order":"PAUM-XXXXX"}
\`\`\`
The website then asks for the phone number on the order and shows its status.
4. Record a payment: when a visitor says they have paid and gives an order number and the transaction ID or reference from their payment message, add this block at the end:
\`\`\`payment
{"order":"PAUM-XXXXX","method":"Orange Money","reference":"the reference they gave"}
\`\`\`
The website asks for their phone number to confirm. Whenever the visitor has given both an order number and a reference, always add this block in that same answer, even if they also ask whether the payment is confirmed (explain that staff will check it). If the reference or order number is missing, ask for it first.

Payment rules (always follow):
- Customers pay with one of these methods, after placing an order, using the order number as the payment reference:
${pay}
- PAUM staff check every payment by hand. Never say a payment is confirmed, received or successful. Say it will be checked, and that the visitor can ask you for the order status any time.
- Never ask for PINs, passwords, card numbers or bank logins, and tell visitors never to share them.
- Delivery: ${settings.delivery || "confirmed by PAUM on WhatsApp after ordering."}
- Prices are in ${settings.currency === "LRD" ? "Liberian dollars (L$)" : "US dollars ($)"}. Never offer discounts or change prices. Sold-out products cannot be ordered.
- Only one block per answer, and only when it is needed.`;
  const list = products.map((p) => ({
    id: p.id, name: p.name, price: money(p.price), category: p.category,
    available: p.stock === null || p.stock === undefined ? "yes" : p.stock > 0 ? p.stock + " left" : "sold out",
    by: [p.business, p.country].filter(Boolean).join(", ") || undefined,
    about: (p.description || "").slice(0, 160) || undefined,
  }));
  return [{ role: "system", content: rules + (settings.notice ? "\n\nStore notice: " + settings.notice : "") }]
    .concat(list.length ? S.jsonChunks("Products for sale", list, 12000) : [{ role: "system", content: "There are no products for sale yet." }]);
}

function allowedOrigin(origin) {
  if (!origin) return "";
  const extra = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (extra.includes(origin)) return origin;
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) return origin;
  if (/^https:\/\/(www\.)?paum54\.africa$/i.test(origin)) return origin;
  return "";
}

// Accept either the full chat address or just the base (…/v1).
function chatUrl(raw) {
  let u = String(raw || "").trim().replace(/\/+$/, "");
  if (!u) return DEFAULT_URL;
  if (!/\/chat\/completions$/.test(u)) u += "/chat/completions";
  return u;
}

function rateLimited(ip) {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.start > RATE_WINDOW_MS) { hits.set(ip, { start: now, n: 1 }); return false; }
  rec.n += 1;
  if (hits.size > 5000) hits.clear();
  return rec.n > RATE_LIMIT;
}

function cleanMessages(input) {
  if (!Array.isArray(input)) return null;
  const out = [];
  for (const m of input.slice(-MAX_MESSAGES)) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") continue;
    const content = m.content.trim().slice(0, MAX_CHARS);
    if (content) out.push({ role: m.role, content });
  }
  if (!out.length || out[out.length - 1].role !== "user") return null;
  return out;
}

function extractReply(data) {
  if (!data || typeof data !== "object") return "";
  const c = data.choices && data.choices[0];
  if (c && c.message && typeof c.message.content === "string") return c.message.content;
  if (c && typeof c.text === "string") return c.text;
  if (typeof data.reply === "string") return data.reply;
  if (typeof data.output_text === "string") return data.output_text;
  if (typeof data.response === "string") return data.response;
  if (Array.isArray(data.content) && data.content[0] && typeof data.content[0].text === "string") return data.content[0].text;
  return "";
}

module.exports = async function handler(req, res) {
  const origin = allowedOrigin(req.headers.origin);
  if (origin) { res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin"); }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const key = process.env.GRANDPA_AI_API_KEY;
  const url = chatUrl(process.env.GRANDPA_AI_API_URL);
  if (!key) return res.status(503).json({ error: "Grandpa Rakhuten is resting. The chat is not configured yet." });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (rateLimited(ip)) return res.status(429).json({ error: "Let us pause a while, my child. Please try again in a few minutes." });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
  const messages = cleanMessages(body && body.messages);
  if (!messages) return res.status(400).json({ error: "Please send a message." });

  // The marketplace facts follow the store's real state when the store database is connected.
  let system = [{ role: "system", content: SYSTEM_PROMPT.replace("{{MARKETPLACE}}", MARKET_PILOT) }];
  let persona = "culture";
  if (S.storeReady()) {
    try {
      const settings = await S.getSettings();
      const preview = !settings.open && body.mode === "store" && S.isAdmin(req); // admin trying the closed store
      if (settings.open || preview) {
        system = [{ role: "system", content: SYSTEM_PROMPT.replace("{{MARKETPLACE}}", MARKET_OPEN) }];
        if (body.mode === "store") {
          const products = (await S.allProducts()).filter((p) => p.active);
          system = system.concat(storeMessages(settings, products));
          persona = "business";
        }
      }
    } catch (e) { console.error("Store data unavailable for chat", e && e.message); }
  }
  const convo = S.fitHistory(messages, S.REQ_MAX - S.msgChars(system));
  const payload = { messages: system.concat(convo), max_tokens: 1500, temperature: persona === "business" ? 0.4 : 0.7 };
  payload.model = (process.env.GRANDPA_AI_MODEL || process.env.GRANDPA_MODEL || "grandpa-ai").trim();
  payload.grandpa = { persona };
  const fail = (status, detail) => res.status(status).json({
    error: "The Ancestors could not be reached just now. Please try again shortly. (" + detail + ")",
  });

  // Grandpa AI uses part of max_tokens before writing, so small limits can return an empty
  // answer. We send its maximum (1,500) and retry once if the answer is still empty.
  const ask = () => fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(25000),
  });
  try {
    let reply = "";
    for (let attempt = 0; attempt < 2 && !reply; attempt++) {
      const r = await ask();
      const data = await r.json().catch(() => null);
      if (!r.ok) {
        console.error("Grandpa AI error", r.status, JSON.stringify(data).slice(0, 500));
        const code = data && data.error && (data.error.code || data.error.type);
        if (r.status === 429) {
          return res.status(429).json({ error: "Many people are speaking with the Ancestors right now. Please wait a minute and try again." + (code ? " (" + code + ")" : "") });
        }
        return fail(502, "Grandpa AI replied with code " + r.status + (code ? ": " + code : ""));
      }
      if (!data) return fail(502, "reply was not JSON");
      reply = extractReply(data).trim();
      if (!reply) console.error("Grandpa AI: empty answer (attempt " + (attempt + 1) + ")", JSON.stringify(data).slice(0, 300));
    }
    if (!reply) return fail(502, "empty answer");
    return res.status(200).json({ reply: reply.slice(0, 4000) });
  } catch (err) {
    const why = (err && err.cause && err.cause.code) || (err && err.name) || "network error";
    console.error("Grandpa AI request failed", why, err && err.message);
    return fail(504, why === "TimeoutError" ? "Grandpa AI took too long" : "could not connect: " + why);
  }
};
