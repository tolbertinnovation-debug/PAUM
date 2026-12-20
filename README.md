# PAUM — Pan-African Unification Movement website

Static website for PAUM and its African Marketplace (PAUM AfriBiz Connect).
Plain HTML, CSS and JavaScript — no build step. It can be hosted on any static host
(GitHub Pages, Netlify, Cloudflare Pages) or used as the design reference for Strikingly.

## Pages

| Page | File | Notes |
|---|---|---|
| Home | `index.html` | CEO formal portrait + intro (certification photo kept on the About page), mission/vision/goal, leadership, projects, partner logos, marketplace, upcoming activities |
| About PAUM | `about.html` | Mission, vision, goal, 6 core objectives, values, org goals, 2024 incorporation milestone. **Full history held back until approved.** |
| Leadership | `leadership.html` | President Agnes W. Rue (PAUM Liberia); Founder & CEO Ezekiel Tolbert (Ezekiel Khepera Rakhuten) and Co-Founder & Officer Shai Kwei-Armah, each with full biography and photo (in `assets/img/leaders/`); Executive Committee pending |
| Projects | `projects.html` | Active programs vs. developing initiatives, clearly labelled. No paid positions advertised. |
| Ancestral Page | `ancestral.html` | Weheme Mesu artwork, Eye of Heru, Ma'at, William R. Tolbert Jr. heritage (reburial scroll, coins, O.A.U. '79), Words of Wisdom gallery, teachings + remembrance |
| News & Events | `news.html` | PAUM announcements (incl. PAUM × ASL collaboration, Day of Reburial), events calendar, external African news sources |
| Join & Contact | `join.html` | Membership **inquiry** (not registration), volunteer grant writer, partner logos (Tolbert Innovation Hub, The African School of Linguistics) and partnership requirements, contact |
| African Marketplace | `marketplace/index.html` + `marketplace/store.js` | **Live store run from the Store Manager (`/admin`)** — products, photos, cart, orders, mobile-money payment references, order tracking and the Grandpa Rakhuten shopping guide. While the store is switched **closed** in the Store Manager (the default) visitors see the Pilot Phase page with the expression-of-interest form. On GitHub Pages (no server) the pilot page always shows. |


## Grandpa Rakhuten chatbot and Vercel hosting

The "Talk to the Ancestors" chat (Grandpa Rakhuten) appears on every page when the site runs on Vercel.
The browser part is in `js/site.js` (`CHATBOT`), the styles are under "Grandpa Rakhuten chat" in `css/style.css`,
and the server part is `api/chat.js`, a Vercel serverless function. The AI key is kept on Vercel and is
never placed in the website code, so visitors chat without ever seeing it.

**Put the site on Vercel (one time)**
1. Sign in at vercel.com with GitHub and choose **Add New → Project**.
2. Import `tolbertinnovation-debug/PAUM`. Framework preset: **Other**. Leave the build command and output directory empty.
3. Under **Environment Variables**, add:
   - `GRANDPA_AI_API_KEY`: the Grandpa AI API key (secret)
   - `GRANDPA_AI_API_URL` (optional): defaults to `https://libgrandpaai.com/v1/chat/completions`
   - `GRANDPA_AI_MODEL` (optional): defaults to `grandpa-ai`

   Grandpa AI's API docs: https://libgrandpaai.com/developers.html. One key allows 20 requests a minute,
   shared by all visitors.
4. Click **Deploy**. Vercel publishes the default branch and redeploys on every merge.
5. Optional: add the domain `paum54.africa` under **Settings → Domains**.

To change the key later, edit it in Vercel (Settings → Environment Variables) and redeploy.
The chatbot's personality and the PAUM facts it may share are in `SYSTEM_PROMPT` in `api/chat.js`.
Each visitor is limited to 20 messages per 10 minutes.

On GitHub Pages there is no server, so the chat is hidden there. To show it on GitHub Pages too, set
`CHATBOT.remoteEndpoint` in `js/site.js` to `https://<your-vercel-address>/api/chat`, then add
`https://tolbertinnovation-debug.github.io` to an `ALLOWED_ORIGINS` variable on Vercel.

## African Marketplace store and Store Manager (`/admin`)

Products, photos, orders and payments are managed in the browser at **`https://<your-vercel-address>/admin/`**,
with no coding. Everything is saved in a Redis database connected to the Vercel project (Vercel's **Redis**
database, which gives `REDIS_URL`, or **Upstash for Redis**, which gives `KV_REST_API_URL`/`KV_REST_API_TOKEN`; both work).

**Set up (one time, in Vercel)**
1. Vercel → project **paum** → **Storage** → **Create Database** → **Redis** (or Upstash for Redis), free plan →
   connect it to the **paum** project (all environments). This adds the database address automatically.
2. Vercel → **Settings → Environment Variables** → add `ADMIN_PASSWORD`: a long password only the store managers know.
   (Changing it later signs everyone out.)
3. `GRANDPA_AI_API_KEY` (already set for the chatbot) also powers the store assistant.
4. **Deployments → ⋯ → Redeploy**, then open `/admin/` and sign in.

**What the Store Manager does**
- **Products:** add, edit, hide/show, delete; up to 6 photos each (resized automatically); price, stock (blank =
  unlimited), category, business/maker, country, featured. "✨ Write with AI" drafts a description from the photo.
- **Orders:** every order gets a number like `PAUM-7K3QX`. Filter by status, see the customer, items and the payment
  reference they sent, then **Confirm payment** (only after checking the money arrived), **Mark completed** or
  **Cancel** (stock goes back). One-tap WhatsApp message to the customer for each status.
- **✨ Assistant:** chat with Grandpa AI to manage the store ("Add a kente stole, $45, 5 in stock", "the shea butter
  is back, 20 in stock", "hide the bag", "which orders need checking?"). Attach a photo with 📷 and it writes the
  listing. It proposes each change as a card; **nothing changes until you press Apply**.
- **Settings:** open/close the store, currency (US$ or L$), payment methods and instructions (e.g. Orange Money,
  MTN Mobile Money with the number and account name), delivery information, a notice above the products, and the
  WhatsApp number. While the store is closed, a signed-in manager can still preview it and place test orders
  (marked "Test").

**How customers buy**
1. Add products to the cart (or ask Grandpa Rakhuten on the marketplace page to help them choose and order).
2. Place the order with name, phone and delivery address → they get the order number and payment instructions.
3. Pay by mobile money/bank using the order number as reference, then send the transaction ID (cart, the "Track
   an order" section, or the chat). The order shows "Payment sent — being verified".
4. A store manager checks the money arrived and presses **Confirm payment**; the customer sees "Payment confirmed"
   when they check their order (by order number + phone, on the page or in the chat).

Payments are confirmed by people, not automatically: there is no mobile-money API connected, and neither the
chatbot nor the customer can mark a payment as confirmed. Prices, totals and stock are always worked out on the
server. Limits: 8 orders per hour per connection, 8 sign-in attempts per 15 minutes.

Server code: `api/store.js` (public store), `api/admin.js` (Store Manager), `api/chat.js` (chatbot, including the
shopping guide), shared code in `api/_lib/store.js` and `api/_lib/redis-tcp.js` (Redis connection, no extra packages). The dashboard is `admin/`.

## Editing guide (for Steve Biko / PAUM media team)

- **Navigation, phone number, email, footer:** `js/site.js` (top of file). Edit once, every page updates.
  Official email (`paum54.africa@gmail.com`) and website (`www.paum54.africa`) are set in `CONTACT`.
- **Colors and fonts:** `css/style.css` → `:root` variables. Text always sits on gold panels.
- **Marketplace products, photos, prices and payment methods:** in the Store Manager at `/admin/` (see above), not in code.
- **Leader photos:** put photos in `assets/img/leaders/` and replace the initials block in `leadership.html` with an `<img>` (see the CEO card for an example).
- **Images:** `assets/img/`.
- **After changing CSS or JavaScript:** raise the version number in every page's links (e.g. `style.css?v=2` → `?v=3`)
  so visitors' browsers load the new file instead of a cached copy.

## Forms and orders

The membership inquiry, partnership and seller application forms open **WhatsApp** with the message
pre-filled for PAUM at +231 776 873 650. Marketplace orders are saved in the Store Manager (see above).

## Content rules honored (from PAUM leadership)

- No partner (including PROSA) is shown as official; marketplace partners are placeholders marked "Pending approval".
- Detailed history/foundation is not published — marked "coming soon".
- No employment, salaries or stipends advertised; opportunities are marked volunteer.
- Membership is an inquiry only; forms remain with President Agnes W. Rue.
- Back to Timbuktu emblem excluded from branding.

## Open questions for the next discussion

- Strikingly: which store features does the current plan include (product count, online payments,
  shipping rules)? Is an upgrade needed, or should the marketplace run on this code with a payment provider?
- Who holds the paum54.africa domain/registrar accounts (should be PAUM).
- Payment methods to accept; shipping regions; final return policy.
- Executive Committee bios/photos, approved partner details, ancestral content.

## Run locally

```
python3 -m http.server 8000
# open http://localhost:8000
```
