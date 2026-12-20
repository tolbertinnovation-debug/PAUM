/* PAUM African Marketplace — the live store.
   Products, prices, stock and orders come from /api/store (managed in /admin, no coding needed).
   If the store is closed, or this copy of the site has no API (GitHub Pages), the pilot page stays. */
(function () {
  "use strict";

  var onPages = /github\.io$/.test(location.hostname) || location.protocol === "file:";
  var API = "/api/store";
  window.PAUM_STORE = { open: false };
  if (onPages) return;

  var CART_KEY = "paum-cart-v2";
  var ORDERS_KEY = "paum-my-orders";
  var data = null;            // catalog from the API
  var byId = {};
  var state = { cat: "all", q: "", sort: "featured" };
  var $ = function (id) { return document.getElementById(id); };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) { return (data && data.settings.currency === "LRD" ? "L$" : "$") + Number(n || 0).toFixed(2); }
  function imgUrl(id) { return API + "?action=image&id=" + encodeURIComponent(id); }
  function catOf(id) { return (data.categories || []).filter(function (c) { return c.id === id; })[0] || { label: "", glyph: "✦" }; }
  function wa(text) { return "https://wa.me/" + (data.settings.whatsapp || "231776873650") + "?text=" + encodeURIComponent(text); }

  function api(action, body) {
    return fetch(API + "?action=" + action, body ? {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    } : { credentials: "same-origin" }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || "Something went wrong. Please try again.");
        return d;
      });
    });
  }

  /* ---------- Saved orders (this browser only) ---------- */
  function myOrders() { try { return JSON.parse(localStorage.getItem(ORDERS_KEY)) || []; } catch (e) { return []; } }
  function rememberOrder(id, phone) {
    var list = myOrders().filter(function (o) { return o.id !== id; });
    list.unshift({ id: id, phone: phone });
    try { localStorage.setItem(ORDERS_KEY, JSON.stringify(list.slice(0, 10))); } catch (e) {}
    renderMyOrders();
  }
  function phoneFor(id) { var o = myOrders().filter(function (x) { return x.id === id; })[0]; return o ? o.phone : ""; }
  function renderMyOrders() {
    var list = myOrders();
    $("my-orders").innerHTML = list.length
      ? '<p class="small mb-0"><b>Your recent orders on this device:</b></p><div class="my-orders">' + list.map(function (o) {
        return '<button type="button" class="chip-btn" data-my-order="' + esc(o.id) + '">' + esc(o.id) + "</button>";
      }).join("") + "</div>"
      : "";
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-my-order]");
    if (!b) return;
    var id = b.getAttribute("data-my-order");
    $("t-order").value = id; $("t-phone").value = phoneFor(id);
    $("track-form").requestSubmit();
  });

  /* ---------- Order view: number, status, how to pay, send payment reference ---------- */
  var STEPS = ["awaiting_payment", "payment_submitted", "paid", "completed"];
  function orderView(box, order, methods, phone) {
    var step = STEPS.indexOf(order.status);
    var canPay = order.status === "awaiting_payment" || order.status === "payment_submitted";
    methods = methods || (data && data.settings.paymentMethods) || [];
    box.innerHTML =
      '<div class="order-view">' +
        '<div class="order-view__head"><span>Order number</span><b>' + esc(order.id) + "</b>" +
          '<span class="order-status order-status--' + esc(order.status) + '">' + esc(order.statusLabel) + "</span></div>" +
        (order.status === "cancelled" ? "" : '<ol class="order-steps">' + ["Ordered", "Payment sent", "Confirmed", "Completed"].map(function (s, i) {
          return '<li class="' + (i <= Math.max(step, 0) ? "is-done" : "") + '">' + s + "</li>";
        }).join("") + "</ol>") +
        '<ul class="order-items">' + order.items.map(function (it) {
          return "<li><span>" + it.qty + " × " + esc(it.name) + "</span><b>" + money(it.price * it.qty) + "</b></li>";
        }).join("") + '<li class="order-items__total"><span>Total</span><b>' + money(order.total) + "</b></li></ul>" +
        (canPay && order.status === "awaiting_payment" ? (
          '<div class="pay-box"><h4>How to pay</h4>' +
          (methods.length ? '<ul class="pay-list">' + methods.map(function (m) {
            return "<li><b>" + esc(m.name) + "</b>" + (m.details ? "<span>" + esc(m.details) + "</span>" : "") + "</li>";
          }).join("") + "</ul>" : '<p class="small">PAUM will send you payment details on WhatsApp.</p>') +
          '<p class="small">Use <b>' + esc(order.id) + "</b> as the payment reference. Never share your PIN.</p></div>"
        ) : "") +
        (order.payment ? '<p class="small">Payment reference sent: <b>' + esc(order.payment.method ? order.payment.method + " · " : "") + esc(order.payment.reference) + "</b>" +
          (order.status === "payment_submitted" ? " — PAUM is checking it." : "") + "</p>" : "") +
        (canPay ? (
          '<form class="form pay-form">' +
            '<h4 class="mb-0">' + (order.payment ? "Send a different reference" : "Already paid? Send us the transaction ID") + "</h4>" +
            (methods.length > 1 ? '<div><label>Paid with</label><select name="method">' + methods.map(function (m) { return "<option>" + esc(m.name) + "</option>"; }).join("") + "</select></div>" : "") +
            '<div><label>Transaction ID / reference</label><input name="reference" required minlength="3" maxlength="80" placeholder="From your payment SMS"></div>' +
            '<button class="btn btn--green btn--sm" type="submit">Send payment reference</button>' +
            '<p class="form-error" hidden></p>' +
          "</form>"
        ) : "") +
        '<a class="btn btn--outline btn--sm" target="_blank" rel="noopener" href="' + esc(wa("Hello PAUM, about my marketplace order " + order.id + ".")) + '">Message PAUM on WhatsApp</a>' +
      "</div>";
    var f = box.querySelector(".pay-form");
    if (f) f.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = f.querySelector(".form-error"), btn = f.querySelector("button");
      err.hidden = true; btn.disabled = true;
      api("pay", {
        order: order.id, phone: phone,
        method: f.elements.method ? f.elements.method.value : (methods[0] && methods[0].name) || "",
        reference: f.elements.reference.value,
      }).then(function (d) { orderView(box, d.order, methods, phone); })
        .catch(function (x) { err.textContent = x.message; err.hidden = false; btn.disabled = false; });
    });
  }

  /* ---------- Products ---------- */
  function renderChips() {
    var used = {};
    data.products.forEach(function (p) { used[p.category] = true; });
    var cats = [{ id: "all", label: "All products", glyph: "✦" }].concat(data.categories.filter(function (c) { return used[c.id]; }));
    $("cat-chips").innerHTML = cats.map(function (c) {
      return '<button class="cat-chip" type="button" data-cat="' + c.id + '" aria-pressed="' + (state.cat === c.id) + '">' + c.glyph + " " + esc(c.label) + "</button>";
    }).join("");
  }
  function productImage(p) {
    var cat = catOf(p.category);
    return p.images && p.images.length
      ? '<img src="' + imgUrl(p.images[0]) + '" alt="' + esc(p.name) + '" loading="lazy" style="width:100%;height:100%;object-fit:cover">'
      : '<div><span class="glyph" aria-hidden="true">' + cat.glyph + "</span>" + esc(cat.label) + "</div>";
  }
  function renderProducts() {
    var q = state.q;
    var list = data.products.filter(function (p) {
      if (state.cat !== "all" && p.category !== state.cat) return false;
      if (q && (p.name + " " + (p.description || "") + " " + (p.business || "") + " " + (p.country || "")).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    if (state.sort === "low") list.sort(function (a, b) { return a.price - b.price; });
    if (state.sort === "high") list.sort(function (a, b) { return b.price - a.price; });
    if (state.sort === "name") list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    $("result-count").textContent = list.length + (list.length === 1 ? " product" : " products");
    if (!data.products.length) {
      $("products").innerHTML = '<div class="empty"><h3>Products are coming soon</h3><p class="mb-0">Our first African businesses are preparing their listings. Please check back shortly.</p></div>';
      return;
    }
    if (!list.length) {
      $("products").innerHTML = '<div class="empty"><h3>No products match</h3><p class="mb-0">Try another category or search word.</p></div>';
      return;
    }
    $("products").innerHTML = list.map(function (p) {
      return '<article class="product' + (p.inStock ? "" : " is-soldout") + '">' +
        '<button class="product__img bg-cat-' + esc(p.category) + '" type="button" data-view="' + p.id + '" aria-label="View ' + esc(p.name) + '">' +
          (p.inStock ? (p.featured ? '<span class="badge tag">Featured</span>' : "") : '<span class="badge badge--pending tag">Sold out</span>') + productImage(p) +
        "</button>" +
        '<div class="product__body">' +
          '<h3><button type="button" class="linklike" data-view="' + p.id + '">' + esc(p.name) + "</button></h3>" +
          (p.business || p.country ? '<div class="product__meta"><span>' + esc([p.business, p.country].filter(Boolean).join(" · ")) + "</span></div>" : "") +
          '<p class="product__desc">' + esc(p.description || "") + "</p>" +
          '<div class="product__foot"><span class="price">' + money(p.price) + "</span>" +
            (p.inStock ? '<button class="btn btn--green btn--sm" type="button" data-add="' + p.id + '" aria-label="Add ' + esc(p.name) + ' to cart">Add to cart</button>'
              : '<button class="btn btn--outline btn--sm" type="button" disabled>Sold out</button>') +
          "</div>" +
        "</div></article>";
    }).join("");
  }

  /* ---------- Product details ---------- */
  var pdProduct = null, pdQty = 1;
  function openProduct(id) {
    var p = byId[id]; if (!p) return;
    pdProduct = p; pdQty = 1;
    var imgs = p.images || [];
    var main = $("pd-img"), media = main.parentNode, cat = catOf(p.category);
    main.hidden = !imgs.length;
    if (imgs.length) { main.src = imgUrl(imgs[0]); main.alt = p.name; }
    media.className = "pd__media";
    var tile = media.querySelector(".pd__tile");
    if (tile) tile.remove();
    if (!imgs.length) media.insertAdjacentHTML("afterbegin", '<div class="pd__tile bg-cat-' + esc(p.category) + '"><span class="glyph" aria-hidden="true">' + cat.glyph + "</span>" + esc(cat.label) + "</div>");
    $("pd-thumbs").innerHTML = imgs.length > 1 ? imgs.map(function (im, i) {
      return '<button type="button" data-thumb="' + esc(im) + '" aria-label="Photo ' + (i + 1) + '"><img src="' + imgUrl(im) + '" alt=""></button>';
    }).join("") : "";
    $("pd-cat").textContent = catOf(p.category).label;
    $("pd-title").textContent = p.name;
    $("pd-by").textContent = [p.business, p.country].filter(Boolean).join(" · ");
    $("pd-price").textContent = money(p.price);
    $("pd-desc").textContent = p.description || "";
    $("pd-stock").textContent = !p.inStock ? "Sold out" : p.stock === null || p.stock === undefined ? "In stock" : p.stock + " in stock";
    $("pd-qty").textContent = "1";
    $("pd-add").disabled = !p.inStock;
    $("pd").hidden = false;
    document.documentElement.classList.add("menu-open");
    $("pd").querySelector(".pd__close").focus();
  }
  function closeProduct() { $("pd").hidden = true; document.documentElement.classList.remove("menu-open"); }
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-close-pd]")) return closeProduct();
    var t = e.target.closest("[data-thumb]");
    if (t) $("pd-img").src = imgUrl(t.getAttribute("data-thumb"));
  });

  /* ---------- Cart ---------- */
  var cart = {};
  try { cart = JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch (e) { cart = {}; }
  function saveCart() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} }
  function maxQty(p) { return p.stock === null || p.stock === undefined ? 50 : Math.min(50, p.stock); }
  function addToCart(id, qty) {
    var p = byId[id]; if (!p || !p.inStock) return false;
    cart[id] = Math.min(maxQty(p), (cart[id] || 0) + (qty || 1));
    saveCart(); renderCart(); return true;
  }
  function cartItems() {
    return Object.keys(cart).filter(function (id) { return byId[id] && byId[id].inStock && cart[id] > 0; })
      .map(function (id) { return { p: byId[id], qty: Math.min(cart[id], maxQty(byId[id])) }; });
  }
  var drawer, backdrop;
  function openCart() {
    if (drawer.getAttribute("data-mode") === "done") resetCheckout();
    drawer.classList.add("is-open"); backdrop.classList.add("is-open"); drawer.setAttribute("aria-hidden", "false");
    drawer.querySelector(".drawer__close").focus();
  }
  function closeCart() { drawer.classList.remove("is-open"); backdrop.classList.remove("is-open"); drawer.setAttribute("aria-hidden", "true"); }
  function renderCart() {
    var items = cartItems(), count = 0, total = 0;
    items.forEach(function (it) { count += it.qty; total += it.qty * it.p.price; });
    document.querySelectorAll("[data-cart-count]").forEach(function (el) { el.textContent = count; });
    document.querySelector(".cart-btn--float").hidden = !count;
    if (drawer.getAttribute("data-mode") === "done") return;
    $("cart-total").textContent = money(total);
    $("cart-foot").hidden = !items.length;
    $("cart-lines").innerHTML = items.length ? items.map(function (it) {
      return '<div class="cart-line"><div><b>' + esc(it.p.name) + '</b><span class="small muted">' + money(it.p.price) + " each</span></div>" +
        "<div><b>" + money(it.p.price * it.qty) + "</b></div>" +
        '<div class="qty"><button type="button" data-dec="' + it.p.id + '" aria-label="Fewer">−</button><span>' + it.qty +
        '</span><button type="button" data-inc="' + it.p.id + '" aria-label="More">+</button></div>' +
        '<div><button type="button" class="btn btn--outline btn--sm" data-rm="' + it.p.id + '">Remove</button></div></div>';
    }).join("") : '<div class="empty"><p>Your cart is empty.</p><a class="btn btn--green btn--sm" href="#shop" data-close-cart>Browse products</a></div>';
  }
  function resetCheckout() {
    drawer.removeAttribute("data-mode");
    $("cart-title").textContent = "Your Cart";
    renderCart();
  }

  function placeOrder(items, customer, source) {
    return api("order", { items: items, customer: customer, source: source }).then(function (d) {
      rememberOrder(d.order.id, customer.phone);
      return d;
    });
  }

  /* ---------- Chat cards (Grandpa Rakhuten on this page) ---------- */
  function el(html) { var d = document.createElement("div"); d.innerHTML = html; return d; }
  function chatCard(kind, json) {
    json = json || {};
    if (kind === "order") {
      var lines = (json.items || []).map(function (it) { return { p: byId[it.id], qty: Math.max(1, Math.min(50, parseInt(it.qty, 10) || 1)) }; })
        .filter(function (x) { return x.p && x.p.inStock; });
      if (!lines.length) return el('<p class="small">That product is not available. Please choose from the products on this page.</p>');
      var total = lines.reduce(function (s, x) { return s + x.p.price * x.qty; }, 0);
      var box = el(
        '<h4>Your order</h4><ul class="order-items">' + lines.map(function (x) {
          return "<li><span>" + x.qty + " × " + esc(x.p.name) + "</span><b>" + money(x.p.price * x.qty) + "</b></li>";
        }).join("") + '<li class="order-items__total"><span>Total</span><b>' + money(total) + "</b></li></ul>" +
        '<form class="form">' +
          '<input name="name" required maxlength="80" placeholder="Your name" autocomplete="name" aria-label="Your name">' +
          '<input name="phone" type="tel" required maxlength="30" placeholder="Phone / WhatsApp" autocomplete="tel" aria-label="Phone or WhatsApp">' +
          '<input name="address" required maxlength="300" placeholder="Delivery address or pickup place" aria-label="Delivery address">' +
          '<button class="btn btn--green btn--sm" type="submit">Place order</button>' +
          '<button class="btn btn--outline btn--sm" type="button" data-to-cart>Add to cart instead</button>' +
          '<p class="form-error" hidden></p>' +
        "</form>");
      var f = box.querySelector("form");
      box.querySelector("[data-to-cart]").addEventListener("click", function () {
        lines.forEach(function (x) { addToCart(x.p.id, x.qty); });
        box.innerHTML = '<p class="small mb-0">Added to your cart. <button type="button" class="linklike" data-open-cart>Open cart</button></p>';
      });
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var err = f.querySelector(".form-error"), btn = f.querySelector("[type=submit]");
        err.hidden = true; btn.disabled = true;
        var customer = { name: f.elements.name.value, phone: f.elements.phone.value, address: f.elements.address.value };
        placeOrder(lines.map(function (x) { return { id: x.p.id, qty: x.qty }; }), customer, "chat")
          .then(function (d) { orderView(box, d.order, d.paymentMethods, customer.phone); refresh(); })
          .catch(function (x) { err.textContent = x.message; err.hidden = false; btn.disabled = false; });
      });
      return box;
    }
    if (kind === "status" || kind === "payment") {
      var id = String(json.order || "").toUpperCase();
      var box2 = el(
        '<h4>' + (kind === "payment" ? "Send payment reference" : "Check order") + "</h4>" +
        '<form class="form">' +
          '<input name="order" required placeholder="Order number (PAUM-XXXXX)" value="' + esc(id) + '" aria-label="Order number">' +
          (kind === "payment" ? '<input name="reference" required minlength="3" maxlength="80" placeholder="Transaction ID / reference" value="' + esc(json.reference || "") + '" aria-label="Transaction reference">' : "") +
          '<input name="phone" type="tel" required placeholder="Phone number used for the order" value="' + esc(phoneFor(id)) + '" aria-label="Phone number used for the order">' +
          '<button class="btn btn--green btn--sm" type="submit">' + (kind === "payment" ? "Send reference" : "Check status") + "</button>" +
          '<p class="form-error" hidden></p>' +
        "</form>");
      var f2 = box2.querySelector("form");
      f2.addEventListener("submit", function (e) {
        e.preventDefault();
        var err = f2.querySelector(".form-error"), btn = f2.querySelector("button");
        err.hidden = true; btn.disabled = true;
        var phone = f2.elements.phone.value, order = f2.elements.order.value;
        var call = kind === "payment"
          ? api("pay", { order: order, phone: phone, method: json.method || "", reference: f2.elements.reference.value })
          : api("status", { order: order, phone: phone });
        call.then(function (d) { rememberOrder(d.order.id, phone); orderView(box2, d.order, d.paymentMethods, phone); })
          .catch(function (x) { err.textContent = x.message; err.hidden = false; btn.disabled = false; });
      });
      return box2;
    }
    return null;
  }

  /* ---------- Wire up ---------- */
  function refresh() {
    return api("catalog").then(function (d) {
      data = d; byId = {};
      d.products.forEach(function (p) { byId[p.id] = p; });
      renderChips(); renderProducts(); renderCart();
    }).catch(function () {});
  }

  function start(d) {
    data = d;
    d.products.forEach(function (p) { byId[p.id] = p; });
    $("mk-pilot").hidden = true;
    $("mk-store").hidden = false;
    $("mk-preview").hidden = !d.preview;
    var s = d.settings;
    if (s.notice) { $("mk-notice").textContent = s.notice; $("mk-notice").hidden = false; }
    $("delivery-text").textContent = s.delivery || "";
    $("pay-methods").innerHTML = s.paymentMethods.length
      ? '<ul class="pay-list">' + s.paymentMethods.map(function (m) { return "<li><b>" + esc(m.name) + "</b>" + (m.details ? "<span>" + esc(m.details) + "</span>" : "") + "</li>"; }).join("") + "</ul>"
      : "<p>Payment details are sent to you on WhatsApp after you order.</p>";

    drawer = $("cart"); backdrop = $("cart-backdrop");
    window.PAUM_STORE = { open: true, chatCard: chatCard, addToCart: addToCart };
    if (window.PAUM_CHAT) window.PAUM_CHAT.rerender();

    renderChips(); renderProducts(); renderCart(); renderMyOrders();

    $("cat-chips").addEventListener("click", function (e) {
      var b = e.target.closest("[data-cat]"); if (!b) return;
      state.cat = b.getAttribute("data-cat"); renderChips(); renderProducts();
    });
    $("f-search").addEventListener("input", function (e) { state.q = e.target.value.toLowerCase().trim(); renderProducts(); });
    $("f-sort").addEventListener("change", function (e) { state.sort = e.target.value; renderProducts(); });

    document.addEventListener("click", function (e) {
      var v = e.target.closest("[data-view]"); if (v) return openProduct(v.getAttribute("data-view"));
      var a = e.target.closest("[data-add]");
      if (a) {
        if (addToCart(a.getAttribute("data-add"), 1)) { a.textContent = "Added ✓"; setTimeout(function () { a.textContent = "Add to cart"; }, 1200); }
        return;
      }
      if (e.target.closest("[data-open-cart]")) return openCart();
      if (e.target.closest("[data-close-cart]")) return closeCart();
      if (e.target.closest("[data-ask-guide]") && window.PAUM_CHAT) return window.PAUM_CHAT.open();
    });
    $("pd").addEventListener("click", function (e) {
      if (e.target.closest("[data-pd-inc]")) pdQty = Math.min(maxQty(pdProduct), pdQty + 1);
      else if (e.target.closest("[data-pd-dec]")) pdQty = Math.max(1, pdQty - 1);
      else return;
      $("pd-qty").textContent = pdQty;
    });
    $("pd-add").addEventListener("click", function () {
      if (addToCart(pdProduct.id, pdQty)) { closeProduct(); openCart(); }
    });
    $("pd-ask").addEventListener("click", function () {
      var name = pdProduct.name; closeProduct();
      if (window.PAUM_CHAT) window.PAUM_CHAT.ask("Tell me about the " + name + ".");
    });
    drawer.querySelector(".drawer__close").addEventListener("click", closeCart);
    backdrop.addEventListener("click", closeCart);
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (!$("pd").hidden) closeProduct(); else closeCart();
    });
    $("cart-lines").addEventListener("click", function (e) {
      var t = e.target, id = t.getAttribute("data-inc") || t.getAttribute("data-dec") || t.getAttribute("data-rm");
      if (!id) return;
      if (t.hasAttribute("data-inc")) cart[id] = Math.min(maxQty(byId[id]), cart[id] + 1);
      if (t.hasAttribute("data-dec")) cart[id]--;
      if (t.hasAttribute("data-rm") || cart[id] <= 0) delete cart[id];
      saveCart(); renderCart();
    });

    $("checkout").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, err = $("checkout-error"), btn = f.querySelector("button");
      var items = cartItems();
      if (!items.length) return;
      err.hidden = true; btn.disabled = true; btn.textContent = "Placing order…";
      var customer = { name: f.elements.name.value, phone: f.elements.phone.value, address: f.elements.address.value, note: f.elements.note.value };
      placeOrder(items.map(function (it) { return { id: it.p.id, qty: it.qty }; }), customer, "web")
        .then(function (d) {
          cart = {}; saveCart();
          drawer.setAttribute("data-mode", "done");
          $("cart-title").textContent = "Thank you — order placed";
          $("cart-foot").hidden = true;
          orderView($("cart-lines"), d.order, d.paymentMethods, customer.phone);
          renderCart(); refresh();
        })
        .catch(function (x) { err.textContent = x.message; err.hidden = false; })
        .then(function () { btn.disabled = false; btn.textContent = "Place order"; });
    });

    $("track-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, out = $("track-result"), btn = f.querySelector("button");
      btn.disabled = true; out.innerHTML = "";
      var phone = f.elements.phone.value;
      api("status", { order: f.elements.order.value, phone: phone })
        .then(function (d) { rememberOrder(d.order.id, phone); orderView(out, d.order, d.paymentMethods, phone); })
        .catch(function (x) { out.innerHTML = '<p class="form-error">' + esc(x.message) + "</p>"; })
        .then(function () { btn.disabled = false; });
    });
  }

  api("catalog").then(function (d) {
    if (d.ready && (d.settings.open || d.preview)) start(d);
  }).catch(function () { /* no API here: the pilot page stays */ });
})();
