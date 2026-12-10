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
| African Marketplace | `marketplace/index.html` | **Locked — "Coming Soon" page.** The full shop (categories, filters, search, cart, partner profiles, application, policies) is kept in git history; to reopen it run `git checkout 0fec4ba -- marketplace/index.html`, raise the `?v=` number, and restore the marketplace links on the home page, Join page and footer (`js/site.js`). |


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

## Editing guide (for Steve Biko / PAUM media team)

- **Navigation, phone number, email, footer:** `js/site.js` (top of file). Edit once, every page updates.
  Official email (`paum54.africa@gmail.com`) and website (`www.paum54.africa`) are set in `CONTACT`.
- **Colors and fonts:** `css/style.css` → `:root` variables. Text always sits on gold panels.
- **Marketplace products, categories and partners:** `marketplace/products.js`. Every current entry is a
  **sample** (`sample: true`) for layout review — replace with approved partners and real products.
  Product photos go in `marketplace/img/` and are referenced as `image: "img/file.jpg"`.
- **Leader photos:** put photos in `assets/img/leaders/` and replace the initials block in `leadership.html` with an `<img>` (see the CEO card for an example).
- **Images:** `assets/img/`.
- **After changing CSS or JavaScript:** raise the version number in every page's links (e.g. `style.css?v=2` → `?v=3`)
  so visitors' browsers load the new file instead of a cached copy.

## Forms and orders

There is no server yet. The membership inquiry, partner application and marketplace checkout open
**WhatsApp** with the message pre-filled for PAUM at +231 776 873 650. When an online payment provider is
chosen (Strikingly Simple Store, Shopify, Stripe, PayPal, mobile money), the cart can be connected to it.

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
