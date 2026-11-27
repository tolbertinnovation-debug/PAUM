/* PAUM African Marketplace — catalog, filters, and cart.
   Orders are sent to PAUM over WhatsApp until an online payment provider is chosen. */
(function () {
  "use strict";

  var CATS = window.PAUM_CATEGORIES || [];
  var PARTNERS = window.PAUM_PARTNERS || [];
  var PRODUCTS = window.PAUM_PRODUCTS || [];
  var PHONE = (window.PAUM_CONTACT && window.PAUM_CONTACT.phoneIntl) || "231776873650";
  var KEY = "paum-cart-v1";

  var partnerById = {};
  PARTNERS.forEach(function (p) { partnerById[p.id] = p; });
  var catById = {};
  CATS.forEach(function (c) { catById[c.id] = c; });
  var productById = {};
  PRODUCTS.forEach(function (p) { productById[p.id] = p; });

  var state = { cat: "all", country: "all", q: "", sort: "featured" };

  function money(n) { return "$" + n.toFixed(2); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- Cart storage (per browser) ---------- */
  function loadCart() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  var cart = loadCart();
  function saveCart() {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) { /* storage unavailable */ }
  }

  /* ---------- Category chips ---------- */
  var chipWrap = document.getElementById("cat-chips");
  function renderChips() {
    var all = [{ id: "all", label: "All products", glyph: "✦" }].concat(CATS);
    chipWrap.innerHTML = all.map(function (c) {
      return '<button class="cat-chip" type="button" data-cat="' + c.id + '" aria-pressed="' + (state.cat === c.id) + '">' +
        c.glyph + " " + esc(c.label) + "</button>";
    }).join("");
  }
  chipWrap.addEventListener("click", function (e) {
    var b = e.target.closest("[data-cat]");
    if (!b) return;
    state.cat = b.getAttribute("data-cat");
    renderChips(); renderProducts();
  });

  /* ---------- Country filter ---------- */
  var countrySel = document.getElementById("f-country");
  var countries = {};
  PARTNERS.forEach(function (p) { countries[p.country] = p.flag; });
  Object.keys(countries).sort().forEach(function (c) {
    var o = document.createElement("option");
    o.value = c; o.textContent = countries[c] + " " + c;
    countrySel.appendChild(o);
  });
  countrySel.addEventListener("change", function () { state.country = countrySel.value; renderProducts(); });
  document.getElementById("f-search").addEventListener("input", function (e) { state.q = e.target.value.toLowerCase(); renderProducts(); });
  document.getElementById("f-sort").addEventListener("change", function (e) { state.sort = e.target.value; renderProducts(); });

  /* ---------- Products ---------- */
  var grid = document.getElementById("products");
  var countEl = document.getElementById("result-count");
  function renderProducts() {
    var list = PRODUCTS.filter(function (p) {
      var partner = partnerById[p.partner] || {};
      if (state.cat !== "all" && p.category !== state.cat) return false;
      if (state.country !== "all" && partner.country !== state.country) return false;
      if (state.q && (p.name + " " + p.desc + " " + (partner.name || "")).toLowerCase().indexOf(state.q) === -1) return false;
      return true;
    });
    if (state.sort === "low") list.sort(function (a, b) { return a.price - b.price; });
    if (state.sort === "high") list.sort(function (a, b) { return b.price - a.price; });
    if (state.sort === "name") list.sort(function (a, b) { return a.name.localeCompare(b.name); });

    countEl.textContent = list.length + (list.length === 1 ? " product" : " products");

    if (!list.length) {
      grid.innerHTML = '<div class="empty"><h3>No products match</h3><p class="mb-0">Try another category or country.</p></div>';
      return;
    }
    grid.innerHTML = list.map(function (p) {
      var partner = partnerById[p.partner] || {};
      var cat = catById[p.category] || {};
      var img = p.image
        ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy" style="width:100%;height:100%;object-fit:cover">'
        : '<div><span class="glyph" aria-hidden="true">' + (cat.glyph || "✦") + "</span>" + esc(cat.label || "") + "</div>";
      return '<article class="product">' +
        '<div class="product__img bg-cat-' + p.category + '">' +
          (p.sample ? '<span class="badge badge--sample tag">Sample listing</span>' : "") + img +
        "</div>" +
        '<div class="product__body">' +
          "<h3>" + esc(p.name) + "</h3>" +
          '<div class="product__meta"><span class="flag" aria-hidden="true">' + (partner.flag || "") + "</span>" +
            "<span>" + esc(partner.country || "") + " · " + esc(partner.name || "") + "</span></div>" +
          '<p class="product__desc">' + esc(p.desc) + "</p>" +
          '<div class="product__foot"><span class="price">' + money(p.price) + "</span>" +
            '<button class="btn btn--green btn--sm" type="button" data-add="' + p.id + '" aria-label="Add ' + esc(p.name) + ' to cart">Add to cart</button></div>' +
        "</div></article>";
    }).join("");
  }
  grid.addEventListener("click", function (e) {
    var b = e.target.closest("[data-add]");
    if (!b) return;
    var id = b.getAttribute("data-add");
    cart[id] = (cart[id] || 0) + 1;
    saveCart(); renderCart();
    b.textContent = "Added ✓";
    setTimeout(function () { b.textContent = "Add to cart"; }, 1200);
  });

  /* ---------- Partners ---------- */
  var partnerGrid = document.getElementById("partner-grid");
  partnerGrid.innerHTML = PARTNERS.map(function (p) {
    return '<article class="card partner-card">' +
      '<div class="logo-slot">LOGO</div><div>' +
      (p.sample ? '<span class="badge badge--pending">Pending approval</span>' : "") +
      "<h3>" + esc(p.name) + "</h3>" +
      '<div class="product__meta"><span class="flag" aria-hidden="true">' + p.flag + "</span> " + esc(p.country) + "</div>" +
      '<p class="small mt-1 mb-0">' + esc(p.profile) + "</p></div></article>";
  }).join("");

  /* ---------- Cart drawer ---------- */
  var drawer = document.getElementById("cart");
  var backdrop = document.getElementById("cart-backdrop");
  var lines = document.getElementById("cart-lines");
  var totalEl = document.getElementById("cart-total");
  var countBadges = document.querySelectorAll("[data-cart-count]");

  function openCart() { drawer.classList.add("is-open"); backdrop.classList.add("is-open"); drawer.setAttribute("aria-hidden", "false"); drawer.querySelector(".drawer__close").focus(); }
  function closeCart() { drawer.classList.remove("is-open"); backdrop.classList.remove("is-open"); drawer.setAttribute("aria-hidden", "true"); }
  document.querySelectorAll("[data-open-cart]").forEach(function (b) { b.addEventListener("click", openCart); });
  drawer.querySelector(".drawer__close").addEventListener("click", closeCart);
  backdrop.addEventListener("click", closeCart);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeCart(); });

  function cartItems() {
    return Object.keys(cart).filter(function (id) { return productById[id] && cart[id] > 0; })
      .map(function (id) { return { p: productById[id], qty: cart[id] }; });
  }
  function renderCart() {
    var items = cartItems();
    var count = 0, total = 0;
    items.forEach(function (it) { count += it.qty; total += it.qty * it.p.price; });
    countBadges.forEach(function (el) { el.textContent = count; });
    totalEl.textContent = money(total);
    if (!items.length) {
      lines.innerHTML = '<p class="muted">Your cart is empty.</p>';
      return;
    }
    lines.innerHTML = items.map(function (it) {
      var partner = partnerById[it.p.partner] || {};
      return '<div class="cart-line"><div><b>' + esc(it.p.name) + '</b><span class="small muted">' + (partner.flag || "") + " " + esc(partner.name || "") + "</span></div>" +
        "<div><b>" + money(it.p.price * it.qty) + "</b></div>" +
        '<div class="qty"><button type="button" data-dec="' + it.p.id + '" aria-label="Decrease quantity">−</button><span>' + it.qty +
        '</span><button type="button" data-inc="' + it.p.id + '" aria-label="Increase quantity">+</button></div>' +
        '<div><button type="button" class="btn btn--outline btn--sm" data-rm="' + it.p.id + '">Remove</button></div></div>';
    }).join("");
  }
  lines.addEventListener("click", function (e) {
    var t = e.target;
    var id = t.getAttribute("data-inc") || t.getAttribute("data-dec") || t.getAttribute("data-rm");
    if (!id) return;
    if (t.hasAttribute("data-inc")) cart[id]++;
    if (t.hasAttribute("data-dec")) cart[id]--;
    if (t.hasAttribute("data-rm") || cart[id] <= 0) delete cart[id];
    saveCart(); renderCart();
  });

  document.getElementById("checkout").addEventListener("submit", function (e) {
    e.preventDefault();
    var items = cartItems();
    if (!items.length) { alert("Your cart is empty."); return; }
    var f = e.target;
    if (!f.reportValidity()) return;
    var total = 0;
    var msg = ["*PAUM African Marketplace — Order Request*", ""];
    items.forEach(function (it) {
      total += it.qty * it.p.price;
      msg.push("• " + it.qty + " × " + it.p.name + " (" + it.p.id + ") — " + money(it.qty * it.p.price));
    });
    msg.push("", "Subtotal: " + money(total) + " (shipping to be confirmed)", "");
    msg.push("Name: " + f.elements.name.value.trim());
    msg.push("Ship to: " + f.elements.address.value.trim());
    if (f.elements.notes.value.trim()) msg.push("Notes: " + f.elements.notes.value.trim());
    window.open("https://wa.me/" + PHONE + "?text=" + encodeURIComponent(msg.join("\n")), "_blank", "noopener");
  });

  renderChips(); renderProducts(); renderCart();
})();
