/* PAUM African Marketplace — Store Manager (admin dashboard).
   Talks to /api/admin. Everything is saved in the store database; no coding needed. */
(function () {
  "use strict";

  var API = "/api/admin";
  var IMG = "/api/store?action=image&id=";
  var $ = function (id) { return document.getElementById(id); };
  var D = null; // data from the server: settings, products, orders, categories, statuses, log

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) { return (D && D.settings.currency === "LRD" ? "L$" : "$") + Number(n || 0).toFixed(2); }
  function when(t) {
    var d = new Date(t);
    return d.toLocaleDateString(undefined, { day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }
  function toast(msg, bad) {
    var t = $("toast");
    t.textContent = msg; t.className = "adm-toast" + (bad ? " is-bad" : ""); t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(function () { t.hidden = true; }, bad ? 6000 : 3000);
  }
  function api(action, body) {
    return fetch(API + "?action=" + action, body !== undefined ? {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin",
    } : { credentials: "same-origin" }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.status === 401 && action !== "login") { showLogin(); }
        if (!r.ok) throw new Error(d.error || "Something went wrong (" + r.status + ").");
        return d;
      });
    });
  }
  function catLabel(id) { var c = (D.categories || []).filter(function (x) { return x.id === id; })[0]; return c ? c.glyph + " " + c.label : id; }
  function statusLabel(id) { var s = (D.statuses || []).filter(function (x) { return x.id === id; })[0]; return s ? s.label : id; }

  /* ---------- Start: setup, sign in, or dashboard ---------- */
  function show(id) { ["setup", "login", "app"].forEach(function (x) { $(x).hidden = x !== id; }); $("top-actions").hidden = id !== "app"; }
  function showLogin() { show("login"); setTimeout(function () { $("password").focus(); }, 50); }
  api("me").then(function (m) {
    if (!m.configured.password || !m.configured.store) {
      $("setup-list").innerHTML =
        '<li class="' + (m.configured.store ? "ok" : "") + '"><b>Store database</b> — in Vercel: Storage → Create Database → Redis (or Upstash for Redis), then connect it to the “paum” project and redeploy.</li>' +
        '<li class="' + (m.configured.password ? "ok" : "") + '"><b>Admin password</b> — in Vercel: Settings → Environment Variables → add <code>ADMIN_PASSWORD</code>.</li>' +
        '<li class="' + (m.configured.ai ? "ok" : "") + '"><b>Grandpa AI key</b> (for the assistant) — <code>GRANDPA_AI_API_KEY</code>, already used by the chatbot.</li>' +
        (!m.configured.store ? '<li class="info"><b>Database settings this deployment can see:</b> ' +
          (m.storeVars && m.storeVars.length ? m.storeVars.map(function (n) { return "<code>" + esc(n) + "</code>"; }).join(", ") : "none — connect the database to the project, then redeploy") + "</li>" : "");
      return show("setup");
    }
    if (!m.admin) return showLogin();
    load();
  }).catch(function () {
    $("setup-list").innerHTML = "<li>The store manager only works on the Vercel copy of the website (it needs the server).</li>";
    show("setup");
  });

  $("login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("login-error"); err.hidden = true;
    api("login", { password: $("password").value }).then(function () { $("password").value = ""; load(); })
      .catch(function (x) { err.textContent = x.message; err.hidden = false; });
  });
  $("signout").addEventListener("click", function () { api("logout", {}).then(showLogin); });

  function load() {
    return api("data").then(function (d) {
      D = d; show("app");
      renderAll();
    }).catch(function (x) { toast(x.message, true); });
  }
  function renderAll() { renderTop(); renderOverview(); renderProducts(); renderOrders(); renderSettings(); }

  /* ---------- Tabs ---------- */
  function setTab(name) {
    document.querySelectorAll("[data-tab]").forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-tab") === name ? "true" : "false"); });
    document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== name; });
    if (name === "assistant") { renderChat(); $("chat-input").focus(); }
    try { sessionStorage.setItem("paum-adm-tab", name); } catch (e) {}
  }
  document.querySelectorAll("[data-tab]").forEach(function (b) { b.addEventListener("click", function () { setTab(b.getAttribute("data-tab")); }); });
  try { if (sessionStorage.getItem("paum-adm-tab")) setTab(sessionStorage.getItem("paum-adm-tab")); } catch (e) {}
  document.addEventListener("click", function (e) { var g = e.target.closest("[data-goto]"); if (g) setTab(g.getAttribute("data-goto")); });

  /* ---------- Top bar: open / closed ---------- */
  function renderTop() {
    $("open-switch").checked = !!D.settings.open;
    $("open-label").textContent = D.settings.open ? "Store open" : "Store closed";
    var n = D.orders.filter(function (o) { return o.status === "payment_submitted"; }).length;
    $("orders-badge").textContent = n; $("orders-badge").hidden = !n;
  }
  $("open-switch").addEventListener("change", function (e) {
    var open = e.target.checked;
    if (open && !D.products.some(function (p) { return p.active; }) && !confirm("There are no visible products yet. Open the store anyway?")) { e.target.checked = false; return; }
    if (open && !D.settings.paymentMethods.length && !confirm("No payment methods are set yet (Settings). Open the store anyway?")) { e.target.checked = false; return; }
    saveSettings({ open: open }, open ? "The store is now open to the public." : "The store is closed. Visitors see the pilot page.");
  });
  function saveSettings(patch, msg) {
    return api("settings", { settings: patch }).then(function (d) { D.settings = d.settings; renderAll(); toast(msg || "Settings saved."); return load(); })
      .catch(function (x) { toast(x.message, true); renderTop(); });
  }

  /* ---------- Overview ---------- */
  function renderOverview() {
    var visible = D.products.filter(function (p) { return p.active; });
    var out = D.products.filter(function (p) { return p.stock === 0; });
    var real = D.orders.filter(function (o) { return !o.test; });
    var toVerify = D.orders.filter(function (o) { return o.status === "payment_submitted"; });
    var waiting = D.orders.filter(function (o) { return o.status === "awaiting_payment"; });
    var revenue = real.filter(function (o) { return o.status === "paid" || o.status === "completed"; }).reduce(function (s, o) { return s + o.total; }, 0);
    var stat = function (n, label, tab) { return '<button class="adm-stat" type="button" data-goto="' + tab + '"><b>' + n + "</b><span>" + label + "</span></button>"; };
    $("stats").innerHTML =
      stat(D.settings.open ? "Open" : "Closed", "Store", "settings") +
      stat(visible.length, "Visible products", "products") +
      stat(toVerify.length, "Payments to verify", "orders") +
      stat(waiting.length, "Awaiting payment", "orders") +
      stat(money(revenue), "Confirmed sales", "orders");
    var items = [];
    if (!D.settings.paymentMethods.length) items.push('Add your payment methods (Orange Money, MTN…) in <button class="linklike" data-goto="settings"><b>Settings</b></button>.');
    if (!D.products.length) items.push('Add your first product in <button class="linklike" data-goto="products"><b>Products</b></button>, or ask the <button class="linklike" data-goto="assistant"><b>✨ Assistant</b></button>.');
    toVerify.forEach(function (o) { items.push("<b>" + esc(o.id) + "</b> — " + esc(o.customer.name) + " sent payment reference <b>" + esc(o.payment && o.payment.reference) + '</b>. <button class="linklike" data-goto="orders"><b>Verify →</b></button>'); });
    out.forEach(function (p) { items.push("<b>" + esc(p.name) + '</b> is sold out. <button class="linklike" data-edit="' + p.id + '"><b>Restock →</b></button>'); });
    if (!D.settings.open) items.push("The store is closed: visitors see the pilot page. Switch it on at the top when you are ready.");
    $("attention").innerHTML = items.length ? '<ul class="adm-todo">' + items.map(function (i) { return "<li>" + i + "</li>"; }).join("") + "</ul>" : '<p class="muted">All clear. 🎉</p>';
    $("activity").innerHTML = (D.log || []).slice(0, 25).map(function (l) { return "<li><span>" + esc(when(l.at)) + "</span>" + esc(l.text) + "</li>"; }).join("") || '<li class="muted">Nothing yet.</li>';
  }

  /* ---------- Products ---------- */
  function renderProducts() {
    var q = ($("product-search").value || "").toLowerCase();
    var list = D.products.filter(function (p) { return !q || (p.name + " " + (p.business || "") + " " + p.category).toLowerCase().indexOf(q) !== -1; });
    $("product-list").innerHTML = list.length ? list.map(function (p) {
      var img = p.images && p.images[0] ? '<img src="' + IMG + esc(p.images[0]) + '" alt="">' : '<span aria-hidden="true">' + esc(catLabel(p.category).split(" ")[0]) + "</span>";
      var stock = p.stock === null || p.stock === undefined ? "Unlimited" : p.stock === 0 ? '<b class="adm-red">Sold out</b>' : p.stock + " in stock";
      return '<article class="adm-row' + (p.active ? "" : " is-hidden") + '">' +
        '<div class="adm-thumb">' + img + "</div>" +
        '<div class="adm-row__main"><b>' + esc(p.name) + "</b>" + (p.featured ? ' <span class="adm-pill">Featured</span>' : "") + (p.active ? "" : ' <span class="adm-pill adm-pill--grey">Hidden</span>') +
          '<span class="small muted">' + esc(catLabel(p.category)) + (p.business ? " · " + esc(p.business) : "") + "</span></div>" +
        '<div class="adm-row__num"><b>' + money(p.price) + '</b><span class="small">' + stock + "</span></div>" +
        '<div class="adm-row__actions">' +
          '<button class="btn btn--outline btn--sm" type="button" data-edit="' + p.id + '">Edit</button>' +
          '<button class="btn btn--outline btn--sm" type="button" data-toggle="' + p.id + '">' + (p.active ? "Hide" : "Show") + "</button>" +
          '<button class="btn btn--outline btn--sm adm-danger" type="button" data-delete="' + p.id + '">Delete</button>' +
        "</div></article>";
    }).join("") : '<div class="adm-empty"><p>' + (q ? "No products match." : "No products yet.") + '</p><button class="btn btn--green" type="button" data-new>+ Add your first product</button></div>';
  }
  $("product-search").addEventListener("input", renderProducts);
  function productById(id) { return D.products.filter(function (p) { return p.id === id; })[0]; }
  document.addEventListener("click", function (e) {
    var b;
    if ((b = e.target.closest("[data-edit]"))) { setTab("products"); return openEditor(productById(b.getAttribute("data-edit"))); }
    if (e.target.closest("[data-new]")) return openEditor(null);
    if ((b = e.target.closest("[data-toggle]"))) {
      var p = productById(b.getAttribute("data-toggle"));
      return api("product", { product: { id: p.id, active: !p.active } }).then(function () { toast(p.active ? "Hidden from the store." : "Now visible in the store."); load(); })
        .catch(function (x) { toast(x.message, true); });
    }
    if ((b = e.target.closest("[data-delete]"))) {
      var d = productById(b.getAttribute("data-delete"));
      if (!confirm("Delete “" + d.name + "” for good? (Hide keeps it for later.)")) return;
      return api("product-delete", { id: d.id }).then(function () { toast("Product deleted."); load(); }).catch(function (x) { toast(x.message, true); });
    }
  });
  $("add-product").addEventListener("click", function () { openEditor(null); });

  /* Photos: resized in the browser (max 1200px JPEG) before upload, so they load fast for shoppers. */
  function resizeImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 1200, w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, max / Math.max(w, h));
        var c = document.createElement("canvas");
        c.width = Math.round(w * s); c.height = Math.round(h * s);
        var ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var q = 0.85, data = c.toDataURL("image/jpeg", q);
        while (data.length > 1400000 && q > 0.4) { q -= 0.1; data = c.toDataURL("image/jpeg", q); }
        resolve(data);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("That file is not a photo this browser can read.")); };
      img.src = url;
    });
  }
  function uploadFiles(files) {
    return Array.prototype.reduce.call(files, function (chain, f) {
      return chain.then(function (ids) {
        return resizeImage(f).then(function (dataUrl) { return api("image", { data: dataUrl }); }).then(function (r) { return ids.concat(r.id); });
      });
    }, Promise.resolve([]));
  }

  var editing = null, editImages = [];
  function renderPhotos() {
    $("photos").innerHTML = editImages.map(function (id, i) {
      return '<div class="adm-photo"><img src="' + IMG + esc(id) + '" alt="Photo ' + (i + 1) + '">' +
        (i ? '<button type="button" data-photo-main="' + i + '" title="Make main photo">★</button>' : '<span class="adm-photo__main">Main</span>') +
        '<button type="button" data-photo-rm="' + i + '" aria-label="Remove photo">×</button></div>';
    }).join("") + (editImages.length < 6 ? '<label class="adm-photo adm-photo--add"><input type="file" accept="image/*" multiple hidden id="photo-input"><span>+ Add photos</span></label>' : "");
    var inp = $("photo-input");
    if (inp) inp.addEventListener("change", function () {
      var files = Array.prototype.slice.call(inp.files, 0, 6 - editImages.length);
      if (!files.length) return;
      inp.parentNode.querySelector("span").textContent = "Uploading…";
      uploadFiles(files).then(function (ids) { editImages = editImages.concat(ids); renderPhotos(); })
        .catch(function (x) { toast(x.message, true); renderPhotos(); });
    });
  }
  $("photos").addEventListener("click", function (e) {
    var b = e.target.closest("[data-photo-rm]"), m = e.target.closest("[data-photo-main]");
    if (b) { editImages.splice(+b.getAttribute("data-photo-rm"), 1); renderPhotos(); }
    if (m) { var i = +m.getAttribute("data-photo-main"); editImages.unshift(editImages.splice(i, 1)[0]); renderPhotos(); }
  });
  function openEditor(p) {
    editing = p || null;
    var f = $("product-form");
    f.reset();
    $("e-cat").innerHTML = D.categories.map(function (c) { return '<option value="' + c.id + '">' + esc(c.glyph + " " + c.label) + "</option>"; }).join("");
    $("editor-title").textContent = p ? "Edit product" : "Add product";
    editImages = p ? (p.images || []).slice() : [];
    if (p) {
      f.elements.name.value = p.name; f.elements.price.value = p.price;
      f.elements.stock.value = p.stock === null || p.stock === undefined ? "" : p.stock;
      f.elements.category.value = p.category; f.elements.country.value = p.country || "";
      f.elements.business.value = p.business || ""; f.elements.description.value = p.description || "";
      f.elements.active.checked = !!p.active; f.elements.featured.checked = !!p.featured;
    }
    $("editor-error").hidden = true;
    renderPhotos();
    $("editor").hidden = false;
    document.documentElement.classList.add("menu-open");
    f.elements.name.focus();
  }
  function closeEditor() { $("editor").hidden = true; document.documentElement.classList.remove("menu-open"); }
  document.addEventListener("click", function (e) { if (e.target.closest("[data-close-editor]")) closeEditor(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("editor").hidden) closeEditor(); });
  $("product-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, err = $("editor-error"), btn = f.querySelector("[type=submit]");
    err.hidden = true; btn.disabled = true;
    var product = {
      name: f.elements.name.value, price: f.elements.price.value, stock: f.elements.stock.value.trim() === "" ? null : f.elements.stock.value,
      category: f.elements.category.value, country: f.elements.country.value, business: f.elements.business.value,
      description: f.elements.description.value, active: f.elements.active.checked, featured: f.elements.featured.checked, images: editImages,
    };
    if (editing) product.id = editing.id;
    api("product", { product: product }).then(function () { closeEditor(); toast(editing ? "Product saved." : "Product added."); load(); })
      .catch(function (x) { err.textContent = x.message; err.hidden = false; })
      .then(function () { btn.disabled = false; });
  });
  $("write-desc").addEventListener("click", function () {
    var f = $("product-form"), b = $("write-desc");
    b.disabled = true; b.textContent = "✨ Writing…";
    api("describe", {
      name: f.elements.name.value, category: f.elements.category.value, business: f.elements.business.value,
      country: f.elements.country.value, notes: f.elements.description.value, imageId: editImages[0],
    }).then(function (d) { f.elements.description.value = d.description; })
      .catch(function (x) { toast(x.message, true); })
      .then(function () { b.disabled = false; b.textContent = "✨ Write with AI"; });
  });

  /* ---------- Orders ---------- */
  var orderFilter = "open";
  var FILTERS = [
    { id: "open", label: "Active", test: function (o) { return o.status !== "completed" && o.status !== "cancelled"; } },
    { id: "payment_submitted", label: "To verify" },
    { id: "awaiting_payment", label: "Awaiting payment" },
    { id: "paid", label: "Paid" },
    { id: "completed", label: "Completed" },
    { id: "cancelled", label: "Cancelled" },
    { id: "all", label: "All", test: function () { return true; } },
  ];
  function matches(f, o) { return f.test ? f.test(o) : o.status === f.id; }
  function waText(o) {
    var lines = {
      awaiting_payment: "Hello " + o.customer.name + ", thank you for your PAUM Marketplace order " + o.id + " (" + money(o.total) + "). Please pay using your order number as the reference and send us the transaction ID.",
      payment_submitted: "Hello " + o.customer.name + ", we received your payment reference for order " + o.id + " and are checking it now.",
      paid: "Hello " + o.customer.name + ", your payment for PAUM Marketplace order " + o.id + " is confirmed. Thank you! We will arrange delivery with you.",
      completed: "Hello " + o.customer.name + ", your PAUM Marketplace order " + o.id + " is complete. Thank you for buying African!",
      cancelled: "Hello " + o.customer.name + ", your PAUM Marketplace order " + o.id + " has been cancelled. Please contact us with any questions.",
    };
    var n = String(o.customer.phone || "").replace(/\D/g, "");
    if (n.length && n.length <= 9 && n.charAt(0) === "0") n = "231" + n.slice(1); // Liberian local number
    return "https://wa.me/" + n + "?text=" + encodeURIComponent(lines[o.status] || "Hello " + o.customer.name);
  }
  function renderOrders() {
    $("order-filters").innerHTML = FILTERS.map(function (f) {
      var n = D.orders.filter(function (o) { return matches(f, o); }).length;
      return '<button type="button" class="chip-btn" aria-pressed="' + (orderFilter === f.id) + '" data-filter="' + f.id + '">' + f.label + " (" + n + ")</button>";
    }).join("");
    var f = FILTERS.filter(function (x) { return x.id === orderFilter; })[0];
    var q = ($("order-search").value || "").toLowerCase();
    var list = D.orders.filter(function (o) {
      return matches(f, o) && (!q || (o.id + " " + o.customer.name + " " + o.customer.phone).toLowerCase().indexOf(q) !== -1);
    });
    $("order-list").innerHTML = list.length ? list.map(function (o) {
      var actions = [];
      if (o.status === "payment_submitted" || o.status === "awaiting_payment") actions.push('<button class="btn btn--green btn--sm" data-set="paid" data-order="' + o.id + '">Confirm payment</button>');
      if (o.status === "paid") actions.push('<button class="btn btn--green btn--sm" data-set="completed" data-order="' + o.id + '">Mark completed</button>');
      if (o.status !== "cancelled" && o.status !== "completed") actions.push('<button class="btn btn--outline btn--sm adm-danger" data-set="cancelled" data-order="' + o.id + '">Cancel</button>');
      if (o.status === "cancelled") actions.push('<button class="btn btn--outline btn--sm" data-set="awaiting_payment" data-order="' + o.id + '">Reopen</button>');
      if (o.status === "cancelled" || o.status === "completed") actions.push('<button class="btn btn--outline btn--sm adm-danger" data-del-order="' + o.id + '">Delete</button>');
      actions.push('<a class="btn btn--outline btn--sm" target="_blank" rel="noopener" href="' + esc(waText(o)) + '">WhatsApp customer</a>');
      return '<article class="adm-order">' +
        '<div class="adm-order__head"><b>' + esc(o.id) + "</b>" + (o.test ? ' <span class="adm-pill adm-pill--grey">Test</span>' : "") +
          (o.source === "chat" ? ' <span class="adm-pill">via chat</span>' : "") +
          '<span class="order-status order-status--' + esc(o.status) + '">' + esc(statusLabel(o.status)) + "</span>" +
          '<span class="small muted">' + esc(when(o.createdAt)) + "</span></div>" +
        '<div class="adm-order__grid">' +
          "<div><h4>Customer</h4><p><b>" + esc(o.customer.name) + '</b><br><a href="tel:' + esc(o.customer.phone) + '">' + esc(o.customer.phone) + "</a><br>" +
            esc(o.customer.address) + (o.customer.note ? '<br><span class="muted">Note: ' + esc(o.customer.note) + "</span>" : "") + "</p></div>" +
          '<div><h4>Items</h4><ul class="order-items">' + o.items.map(function (it) {
            return "<li><span>" + it.qty + " × " + esc(it.name) + "</span><b>" + money(it.price * it.qty) + "</b></li>";
          }).join("") + '<li class="order-items__total"><span>Total</span><b>' + money(o.total) + "</b></li></ul></div>" +
          "<div><h4>Payment</h4>" + (o.payment
            ? "<p>" + esc(o.payment.method || "Method not given") + '<br>Reference: <b class="adm-ref">' + esc(o.payment.reference) + '</b><br><span class="small muted">Sent ' + esc(when(o.payment.submittedAt)) + "</span></p>" +
              (o.status === "payment_submitted" ? '<p class="small adm-hint">Check your mobile money or bank account for this reference and amount before confirming.</p>' : "")
            : '<p class="muted">No payment reference yet.</p>') + "</div>" +
        "</div>" +
        '<div class="btn-row">' + actions.join("") + "</div></article>";
    }).join("") : '<div class="adm-empty"><p>No orders here.</p></div>';
  }
  $("order-search").addEventListener("input", renderOrders);
  $("order-filters").addEventListener("click", function (e) { var b = e.target.closest("[data-filter]"); if (b) { orderFilter = b.getAttribute("data-filter"); renderOrders(); } });
  $("order-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-set]"), d = e.target.closest("[data-del-order]");
    if (b) {
      var st = b.getAttribute("data-set"), id = b.getAttribute("data-order");
      if (st === "paid" && !confirm("Confirm payment for " + id + "? Only confirm after you have seen the money arrive.")) return;
      if (st === "cancelled" && !confirm("Cancel order " + id + "? Its products go back into stock.")) return;
      api("order-status", { order: id, status: st }).then(function () { toast(id + ": " + statusLabel(st)); load(); }).catch(function (x) { toast(x.message, true); });
    }
    if (d) {
      var oid = d.getAttribute("data-del-order");
      if (!confirm("Delete order " + oid + " for good?")) return;
      api("order-delete", { order: oid }).then(function () { toast("Order deleted."); load(); }).catch(function (x) { toast(x.message, true); });
    }
  });

  /* ---------- Settings ---------- */
  function payRow(m) {
    return '<div class="adm-payrow"><input name="pay-name" placeholder="Method name" value="' + esc(m.name) + '" aria-label="Payment method name">' +
      '<textarea name="pay-details" placeholder="Number, account name and instructions" aria-label="Payment instructions">' + esc(m.details) + "</textarea>" +
      '<button type="button" class="btn btn--outline btn--sm adm-danger" data-rm-pay>Remove</button></div>';
  }
  function renderSettings() {
    var f = $("settings-form"), s = D.settings;
    f.elements.open.checked = !!s.open; f.elements.currency.value = s.currency;
    f.elements.whatsapp.value = s.whatsapp || ""; f.elements.notice.value = s.notice || ""; f.elements.delivery.value = s.delivery || "";
    $("pay-rows").innerHTML = (s.paymentMethods || []).map(payRow).join("");
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-add-pay]");
    if (a) { $("pay-rows").insertAdjacentHTML("beforeend", payRow({ name: a.getAttribute("data-add-pay"), details: "" })); $("pay-rows").lastElementChild.querySelector("textarea").focus(); }
    var r = e.target.closest("[data-rm-pay]"); if (r) r.parentNode.remove();
  });
  $("settings-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target;
    var methods = Array.prototype.map.call($("pay-rows").children, function (row) {
      return { name: row.querySelector("[name=pay-name]").value, details: row.querySelector("[name=pay-details]").value };
    });
    saveSettings({
      open: f.elements.open.checked, currency: f.elements.currency.value, whatsapp: f.elements.whatsapp.value,
      notice: f.elements.notice.value, delivery: f.elements.delivery.value, paymentMethods: methods,
    });
  });

  /* ---------- Assistant ---------- */
  var CHAT_KEY = "paum-adm-chat";
  var chat = [];
  try { chat = JSON.parse(sessionStorage.getItem(CHAT_KEY)) || []; } catch (e) { chat = []; }
  var pending = []; // photo ids attached to the next message
  var chatBusy = false;
  function saveChat() { try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(chat.slice(-30))); } catch (e) {} }
  var ACTIONS = /```\s*actions\s*\n?([\s\S]*?)```/i;
  function parseActions(text) {
    var m = ACTIONS.exec(text);
    if (!m) return { text: text, actions: [] };
    var list = [];
    try { list = JSON.parse(m[1]); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [list];
    return { text: text.replace(ACTIONS, "").trim(), actions: list.filter(function (a) { return a && typeof a.type === "string"; }).slice(0, 15) };
  }
  function richText(el, text) {
    el.innerHTML = esc(text).replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/^\s*[-*] /gm, "• ").replace(/^#{1,4} /gm, "");
  }
  function describeAction(a) {
    var p = a.id ? productById(a.id) : null;
    var pname = p ? "“" + p.name + "”" : a.id ? "product " + a.id + " (not found)" : "";
    var fields = function (x) {
      var parts = [];
      if (x.name && a.type !== "add_product") parts.push("name → " + x.name);
      if (x.price !== undefined) parts.push(money(x.price));
      if (x.stock !== undefined) parts.push(x.stock === null ? "unlimited stock" : x.stock + " in stock");
      if (x.category) parts.push(catLabel(x.category));
      if (x.business) parts.push("by " + x.business);
      if (x.country) parts.push(x.country);
      if (x.active !== undefined) parts.push(x.active ? "visible" : "hidden");
      if (x.featured !== undefined) parts.push(x.featured ? "featured" : "not featured");
      if (x.description) parts.push("new description");
      return parts.join(" · ");
    };
    switch (a.type) {
      case "add_product": return { title: "Add product “" + (a.name || "?") + "”", detail: fields(a), body: a.description };
      case "update_product": return { title: "Update " + pname, detail: fields(a), body: a.description };
      case "delete_product": return { title: "Delete " + pname + " for good", danger: true };
      case "set_store_open": return { title: a.open ? "Open the store to the public" : "Close the store (show the pilot page)" };
      case "set_order_status": return { title: "Order " + a.order + " → " + statusLabel(a.status), danger: a.status === "cancelled",
        detail: a.status === "paid" ? "Only confirm after you have seen the money arrive." : "" };
      case "update_settings": return { title: "Update store settings", detail: Object.keys(a).filter(function (k) { return k !== "type"; }).join(", ") };
      default: return { title: "Unknown action (" + a.type + ")", bad: true };
    }
  }
  function markPhotosUsed() { chat.forEach(function (m) { if (m.role === "user" && m.images && m.images.length) m.used = true; }); }
  function runAction(a, images) {
    var pick = function (src, keys) { var o = {}; keys.forEach(function (k) { if (src[k] !== undefined) o[k] = src[k]; }); return o; };
    var PF = ["name", "price", "category", "description", "stock", "business", "country", "featured", "active"];
    switch (a.type) {
      case "add_product": {
        var np = pick(a, PF); np.images = images || [];
        if (np.images.length) markPhotosUsed();
        return api("product", { product: np });
      }
      case "update_product": {
        var p = productById(a.id);
        if (!p) return Promise.reject(new Error("That product was not found."));
        var up = pick(a, PF); up.id = a.id;
        if (images && images.length) { up.images = (p.images || []).concat(images.filter(function (x) { return (p.images || []).indexOf(x) === -1; })).slice(0, 6); markPhotosUsed(); }
        return api("product", { product: up });
      }
      case "delete_product": return api("product-delete", { id: a.id });
      case "set_store_open": return api("settings", { settings: { open: !!a.open } });
      case "set_order_status": return api("order-status", { order: a.order, status: a.status });
      case "update_settings": return api("settings", { settings: pick(a, ["notice", "delivery", "currency", "paymentMethods", "whatsapp"]) });
      default: return Promise.reject(new Error("Unknown action."));
    }
  }
  function actionCard(a, msg, idx) {
    var info = describeAction(a);
    var done = msg.done && msg.done[idx];
    var card = document.createElement("div");
    card.className = "adm-action" + (info.danger ? " is-danger" : "") + (done ? " is-done" : "");
    card.innerHTML = "<div><b>" + esc(info.title) + "</b>" + (info.detail ? '<span class="small">' + esc(info.detail) + "</span>" : "") +
      (info.body ? '<p class="small">' + esc(info.body) + "</p>" : "") + "</div>" +
      (done ? '<span class="adm-action__state">' + (done === "skip" ? "Skipped" : "✓ Applied") + "</span>"
        : info.bad ? "" : '<div class="adm-action__btns"><button class="btn btn--green btn--sm" type="button">Apply</button><button class="btn btn--outline btn--sm" type="button">Skip</button></div>');
    var btns = card.querySelectorAll("button");
    if (btns.length) {
      btns[0].addEventListener("click", function () {
        if (info.danger && !confirm(info.title + "?")) return;
        btns[0].disabled = true; btns[0].textContent = "Applying…";
        runAction(a, msg.images).then(function () {
          msg.done = msg.done || {}; msg.done[idx] = "ok"; saveChat(); toast("Done: " + info.title); load().then(renderChat);
        }).catch(function (x) { toast(x.message, true); btns[0].disabled = false; btns[0].textContent = "Apply"; });
      });
      btns[1].addEventListener("click", function () { msg.done = msg.done || {}; msg.done[idx] = "skip"; saveChat(); renderChat(); });
    }
    return card;
  }
  function renderChat() {
    var log = $("chat-log");
    log.innerHTML = "";
    var hello = document.createElement("div");
    hello.className = "adm-msg adm-msg--assistant";
    hello.textContent = "Hello! I manage the store with you. Tell me what to add, change or remove, ask about orders, or attach a product photo with 📷 and I will write the listing. Nothing changes until you press Apply.";
    log.appendChild(hello);
    chat.forEach(function (m) {
      var d = document.createElement("div");
      d.className = "adm-msg adm-msg--" + m.role;
      if (m.role === "assistant") {
        var parsed = parseActions(m.content);
        richText(d, parsed.text || (parsed.actions.length ? "Here is what I will do:" : ""));
        log.appendChild(d);
        if (parsed.actions.length) {
          var wrap = document.createElement("div");
          wrap.className = "adm-actions";
          parsed.actions.forEach(function (a, i) { wrap.appendChild(actionCard(a, m, i)); });
          var open = parsed.actions.filter(function (a, i) { return !(m.done && m.done[i]) && !describeAction(a).bad; });
          if (open.length > 1) {
            var all = document.createElement("button");
            all.className = "btn btn--green btn--sm"; all.type = "button"; all.textContent = "Apply all " + open.length;
            all.addEventListener("click", function () {
              if (!confirm("Apply all " + open.length + " changes?")) return;
              all.disabled = true;
              parsed.actions.reduce(function (p, a, i) {
                return p.then(function () {
                  if (m.done && m.done[i]) return;
                  return runAction(a, m.images).then(function () { m.done = m.done || {}; m.done[i] = "ok"; });
                });
              }, Promise.resolve()).then(function () { toast("All changes applied."); }).catch(function (x) { toast(x.message, true); })
                .then(function () { saveChat(); load().then(renderChat); });
            });
            wrap.appendChild(all);
          }
          log.appendChild(wrap);
        }
      } else {
        d.textContent = m.content;
        if (m.images && m.images.length) {
          var ph = document.createElement("div"); ph.className = "adm-msg__photos";
          ph.innerHTML = m.images.map(function (id) { return '<img src="' + IMG + esc(id) + '" alt="Attached photo">'; }).join("");
          d.appendChild(ph);
        }
        log.appendChild(d);
      }
    });
    $("chat-starters").hidden = chat.length > 0;
    log.scrollTop = log.scrollHeight;
  }
  ["What needs my attention today?", "Which products are sold out?", "Add a new product", "Show me orders waiting for payment"].forEach(function (q) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip-btn"; b.textContent = q;
    b.addEventListener("click", function () { $("chat-input").value = q; $("chat-form").requestSubmit(); });
    $("chat-starters").appendChild(b);
  });
  function renderAttach() {
    $("chat-attach").hidden = !pending.length;
    $("chat-attach").innerHTML = pending.map(function (id, i) {
      return '<span class="adm-photo adm-photo--sm"><img src="' + IMG + esc(id) + '" alt="Attached photo"><button type="button" data-unattach="' + i + '" aria-label="Remove">×</button></span>';
    }).join("") + '<span class="small muted">Attached to your next message</span>';
  }
  $("chat-attach").addEventListener("click", function (e) { var b = e.target.closest("[data-unattach]"); if (b) { pending.splice(+b.getAttribute("data-unattach"), 1); renderAttach(); } });
  $("chat-photo").addEventListener("change", function (e) {
    var files = Array.prototype.slice.call(e.target.files, 0, 3);
    e.target.value = "";
    if (!files.length) return;
    toast("Uploading photo…");
    uploadFiles(files).then(function (ids) { pending = pending.concat(ids).slice(0, 3); renderAttach(); toast("Photo attached."); })
      .catch(function (x) { toast(x.message, true); });
  });
  $("chat-clear").addEventListener("click", function () { chat = []; pending = []; saveChat(); renderAttach(); renderChat(); });
  $("chat-input").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("chat-form").requestSubmit(); } });
  $("chat-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var text = $("chat-input").value.trim();
    if (!text || chatBusy) return;
    if (!D.ai) return toast("Add GRANDPA_AI_API_KEY in Vercel to use the assistant.", true);
    chatBusy = true; $("chat-send").disabled = true;
    var images = pending.slice(); pending = []; renderAttach();
    // Photos attached earlier (e.g. before the assistant asked for a price) stay with the conversation until used.
    var carry = images;
    if (!carry.length) {
      for (var i = chat.length - 1; i >= 0; i--) { if (chat[i].role === "user" && chat[i].images && chat[i].images.length && !chat[i].used) { carry = chat[i].images; break; } }
    }
    chat.push({ role: "user", content: text, images: images });
    $("chat-input").value = "";
    renderChat();
    var wait = document.createElement("div");
    wait.className = "adm-msg adm-msg--assistant adm-msg--wait";
    wait.innerHTML = '<span class="chat__dots" aria-hidden="true"><i></i><i></i><i></i></span> Thinking…';
    $("chat-log").appendChild(wait); $("chat-log").scrollTop = 1e9;
    api("assistant", { messages: chat.map(function (m) { return { role: m.role, content: m.content }; }), images: images })
      .then(function (d) { chat.push({ role: "assistant", content: d.reply, images: carry }); })
      .catch(function (x) { chat.pop(); pending = images; renderAttach(); $("chat-input").value = text; toast(x.message, true); })
      .then(function () { chatBusy = false; $("chat-send").disabled = false; saveChat(); renderChat(); });
  });
})();
