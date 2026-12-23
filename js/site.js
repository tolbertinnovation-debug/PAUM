/* PAUM shared header + footer.
   Edit navigation, contact details, and footer links here once — every page picks them up.
   Each page sets <body data-page="..." data-base=""> (data-base="../" for pages in a subfolder). */
(function () {
  "use strict";

  var CONTACT = {
    phoneDisplay: "+231 776 873 650",
    phoneIntl: "231776873650",
    email: "paum54.africa@gmail.com",
    website: "https://www.paum54.africa",
  };
  window.PAUM_CONTACT = CONTACT;

  // Grandpa Rakhuten chatbot. On Vercel it talks to /api/chat on the same site.
  // To show it on GitHub Pages too, set remoteEndpoint to the Vercel address,
  // e.g. "https://paum.vercel.app/api/chat" (and add the GitHub Pages address to ALLOWED_ORIGINS on Vercel).
  var CHATBOT = {
    name: "Grandpa Rakhuten",
    remoteEndpoint: "",
  };

  var NAV = [
    { id: "home", label: "Home", href: "index.html" },
    { id: "about", label: "About PAUM", href: "about.html" },
    { id: "leadership", label: "Leadership", href: "leadership.html" },
    { id: "projects", label: "Projects", href: "projects.html" },
    { id: "partnerships", label: "Partnerships", href: "partnerships.html" },
    { id: "ancestral", label: "Ancestral Page", href: "ancestral.html" },
    { id: "news", label: "News & Events", href: "news.html" },
    { id: "marketplace", label: "African Marketplace <span class=\"nav-soon\" data-when=\"pilot\">Pilot</span><span class=\"nav-soon nav-soon--open\" data-when=\"open\">Shop</span>", href: "marketplace/index.html", cls: "nav-market" },
    { id: "join", label: "Join & Contact", href: "join.html" },
  ];

  var body = document.body;
  var page = body.getAttribute("data-page") || "";
  var base = body.getAttribute("data-base") || "";
  var wa = "https://wa.me/" + CONTACT.phoneIntl;

  function navHTML() {
    return NAV.map(function (n) {
      var current = n.id === page ? ' aria-current="page"' : "";
      var cls = n.cls ? ' class="' + n.cls + '"' : "";
      return '<li><a href="' + base + n.href + '"' + cls + current + ">" + n.label + "</a></li>";
    }).join("");
  }

  var header =
    '<a class="skip-link" href="#main">Skip to content</a>' +
    '<div class="topbar" role="region" aria-label="Motto and contact"><div class="container">' +
      '<span class="topbar__motto">WEHEME MESU — THE REBIRTH</span>' +
      '<span><a href="' + wa + '" target="_blank" rel="noopener">WhatsApp / Tel: ' + CONTACT.phoneDisplay + "</a></span>" +
    "</div></div>" +
    '<div class="stripe stripe--thin" aria-hidden="true"></div>' +
    '<header class="site-header">' +
      '<div class="container site-header__top">' +
        '<a class="brand" href="' + base + 'index.html" aria-label="Pan-African Unification Movement (PAUM) home">' +
          '<img src="' + base + 'assets/img/logo-240.jpg" alt="PAUM emblem" width="84" height="84">' +
          '<span class="brand__text"><span class="brand__name">Pan-African Unification Movement</span>' +
          '<span class="brand__sub">PAUM · Weheme Mesu — The Rebirth</span></span>' +
        "</a>" +
        '<a class="btn btn--gold header-cta" href="' + base + 'join.html#inquiry">Membership Inquiry</a>' +
        '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav"><span class="nav-toggle__bars" aria-hidden="true"></span>Menu</button>' +
      "</div>" +
      '<nav class="main-nav" id="main-nav" aria-label="Main"><div class="container">' +
        '<a class="nav-mini-brand" href="' + base + 'index.html" aria-label="PAUM home"><img src="' + base + 'assets/img/logo-240.jpg" alt="" width="40" height="40"></a>' +
        "<ul>" + navHTML() +
        '<li class="nav-cta-mobile"><a href="' + base + 'join.html#inquiry">Membership Inquiry</a></li>' +
        '<li class="nav-meta-mobile"><a href="' + wa + '" target="_blank" rel="noopener">WhatsApp / Tel: ' + CONTACT.phoneDisplay + '</a><span>Weheme Mesu — The Rebirth</span></li>' +
      "</ul></div></nav>" +
    "</header>" +
    '<div class="nav-backdrop" hidden></div>';

  var year = new Date().getFullYear();
  var footer =
    '<div class="stripe" aria-hidden="true"></div>' +
    '<footer class="site-footer"><div class="container">' +
      '<div class="footer-panel">' +
        "<div>" +
          '<div class="footer-brand"><img src="' + base + 'assets/img/logo-240.jpg" alt="" width="72" height="72" loading="lazy">' +
          "<div><b>Pan-African Unification Movement</b><span class=\"small muted\">PAUM</span></div></div>" +
          '<p class="small">Committed to the ideological, spiritual, cultural, political, economic, and social unification of African people globally.</p>' +
        "</div>" +
        "<div><h2 class='footer-heading'>Organization</h2><ul>" +
          '<li><a href="' + base + 'about.html">About PAUM</a></li>' +
          '<li><a href="' + base + 'leadership.html">Leadership</a></li>' +
          '<li><a href="' + base + 'projects.html">Projects</a></li>' +
          '<li><a href="' + base + 'partnerships.html">Partnerships</a></li>' +
          '<li><a href="' + base + 'ancestral.html">Ancestral Page</a></li>' +
          '<li><a href="' + base + 'news.html">News & Events</a></li>' +
        "</ul></div>" +
        "<div><h2 class='footer-heading'>Marketplace</h2><ul>" +
          '<li data-when="pilot"><a href="' + base + 'marketplace/index.html">African Marketplace (pilot)</a></li>' +
          '<li data-when="pilot"><a href="' + base + 'marketplace/index.html#main">Express business interest</a></li>' +
          '<li data-when="open"><a href="' + base + 'marketplace/index.html#shop">Shop the African Marketplace</a></li>' +
          '<li data-when="open"><a href="' + base + 'marketplace/index.html#track">Track an order</a></li>' +
          '<li data-when="open"><a href="' + base + 'marketplace/index.html#become-partner">Sell with PAUM</a></li>' +
        "</ul></div>" +
        "<div><h2 class='footer-heading'>Get Involved</h2><ul>" +
          '<li><a href="' + base + 'join.html#inquiry">Membership Inquiry</a></li>' +
          '<li><a href="' + base + 'join.html#opportunities">Volunteer Opportunities</a></li>' +
          '<li><a href="' + base + 'join.html#partnerships">Partnership Inquiry</a></li>' +
          '<li><a href="' + wa + '" target="_blank" rel="noopener">WhatsApp ' + CONTACT.phoneDisplay + "</a></li>" +
          (CONTACT.email ? '<li><a href="mailto:' + CONTACT.email + '">' + CONTACT.email + "</a></li>" : '<li class="small muted">Official email: coming soon</li>') +
        "</ul></div>" +
      "</div>" +
      '<div class="footer-bottom"><span class="motto">❤️🖤💚 WEHEME MESU — THE REBIRTH</span>' +
      "© " + year + " Pan-African Unification Movement (PAUM). All rights reserved." +
      '<a class="powered-by" href="https://www.tolbertinnovationhub.org/" target="_blank" rel="noopener">' +
        '<img src="' + base + 'assets/img/partners/tolbert-innovation-hub-64.png" alt="" width="28" height="28" loading="lazy">' +
        "<span>Website powered by <b>Tolbert Innovation Hub</b></span></a></div>" +
    "</div></footer>";

  var h = document.getElementById("site-header");
  var f = document.getElementById("site-footer");
  if (h) h.outerHTML = header;
  if (f) f.outerHTML = footer;

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("main-nav");
  var backdrop = document.querySelector(".nav-backdrop");
  function setMenu(open) {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.lastChild.nodeValue = open ? "Close" : "Menu";
    document.documentElement.classList.toggle("menu-open", open);
    document.documentElement.classList.toggle("nav-open", open);
    if (backdrop) backdrop.hidden = !open;
    if (open) { fitMenu(); var first = nav.querySelector("li a"); if (first) first.focus({ preventScroll: true }); }
    else nav.style.maxHeight = "";
  }
  // The phone menu scrolls inside whatever room is left below the header, so every item stays reachable.
  function fitMenu() {
    if (!nav.classList.contains("is-open")) return;
    nav.style.maxHeight = Math.max(200, window.innerHeight - nav.getBoundingClientRect().top - 8) + "px";
  }
  if (toggle && nav) {
    toggle.addEventListener("click", function () { setMenu(!nav.classList.contains("is-open")); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
      // Keep keyboard focus inside the open phone menu (toggle + menu links).
      if (e.key === "Tab" && nav.classList.contains("is-open")) {
        var items = [toggle].concat([].slice.call(nav.querySelectorAll("ul a")));
        var at = items.indexOf(document.activeElement);
        if (e.shiftKey && at <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && (at === items.length - 1 || at === -1)) { e.preventDefault(); items[0].focus(); }
      }
    });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    if (backdrop) backdrop.addEventListener("click", function () { setMenu(false); });
    // Leaving the phone layout (rotating, resizing) always closes the menu.
    window.addEventListener("resize", function () {
      if (window.innerWidth > 1080 && nav.classList.contains("is-open")) setMenu(false);
      else fitMenu();
    });
  }

  // Marketplace wording follows the store's real state (set in the Store Manager): "Pilot" until it opens.
  (function () {
    if (/github\.io$/.test(location.hostname) || location.protocol === "file:") return;
    var KEY = "paum-store-open";
    var apply = function (open) { document.documentElement.classList.toggle("store-open", !!open); };
    try { apply(sessionStorage.getItem(KEY) === "1"); } catch (e) {}
    fetch("/api/store?action=status").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;
      apply(d.open);
      try { sessionStorage.setItem(KEY, d.open ? "1" : "0"); } catch (e) {}
    }).catch(function () {});
  })();

  // ---------- Photo viewer ----------
  // Photos that link to an image file, and large photos inside figures, open in an in-page viewer
  // with their caption, previous/next within the same gallery, swipe on phones and keyboard keys.
  (function () {
    var items = [];
    var main = document.getElementById("main");
    if (!main) return;
    Array.prototype.forEach.call(main.querySelectorAll("img"), function (img) {
      var a = img.closest("a");
      var linked = a && /\.(jpe?g|png|webp)(\?|$)/i.test(a.getAttribute("href") || "");
      var big = !a && img.closest("figure") && (parseInt(img.getAttribute("width"), 10) || 0) >= 480 && !img.closest(".hero, .market-promo, .partner-logo, .brand");
      if (!linked && !big) return;
      var fig = img.closest("figure");
      var cap = fig && fig.querySelector("figcaption");
      var item = { img: img, src: linked ? a.getAttribute("href") : img.src, alt: img.alt || "",
        caption: cap ? cap.textContent.trim() : "", group: img.closest(".gallery, section") };
      items.push(item);
      var trigger = linked ? a : img;
      if (!linked) { img.setAttribute("tabindex", "0"); img.setAttribute("role", "button"); }
      trigger.setAttribute("aria-label", "View photo larger" + (item.alt ? ": " + item.alt : ""));
      trigger.classList.add("zoomable");
      var openIt = function (e) { if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); show(item); };
      trigger.addEventListener("click", openIt);
      if (!linked) img.addEventListener("keydown", openIt);
    });
    if (!items.length) return;

    var box = document.createElement("div");
    box.className = "viewer"; box.hidden = true;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Photo viewer");
    box.innerHTML =
      '<button class="viewer__close" type="button" aria-label="Close">×</button>' +
      '<button class="viewer__nav viewer__nav--prev" type="button" aria-label="Previous photo">‹</button>' +
      '<figure class="viewer__fig"><img alt=""><figcaption></figcaption><span class="viewer__count"></span></figure>' +
      '<button class="viewer__nav viewer__nav--next" type="button" aria-label="Next photo">›</button>';
    body.appendChild(box);
    var vImg = box.querySelector("img"), vCap = box.querySelector("figcaption"), vCount = box.querySelector(".viewer__count");
    var current = null, group = [], lastFocus = null;

    function show(item) {
      if (!current) lastFocus = document.activeElement;
      current = item;
      group = items.filter(function (x) { return x.group === item.group; });
      var i = group.indexOf(item);
      vImg.src = item.src; vImg.alt = item.alt;
      vCap.textContent = item.caption || item.alt;
      vCount.textContent = group.length > 1 ? (i + 1) + " / " + group.length : "";
      box.querySelectorAll(".viewer__nav").forEach(function (b) { b.hidden = group.length < 2; });
      box.hidden = false;
      document.documentElement.classList.add("menu-open");
      box.querySelector(".viewer__close").focus();
    }
    function step(d) {
      if (!current || group.length < 2) return;
      var i = (group.indexOf(current) + d + group.length) % group.length;
      show(group[i]);
    }
    function close() {
      box.hidden = true; current = null; vImg.removeAttribute("src");
      document.documentElement.classList.remove("menu-open");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    box.addEventListener("click", function (e) {
      if (e.target.closest(".viewer__close") || e.target === box) return close();
      if (e.target.closest(".viewer__nav--prev")) return step(-1);
      if (e.target.closest(".viewer__nav--next")) return step(1);
    });
    document.addEventListener("keydown", function (e) {
      if (box.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "Tab") { // keep focus inside the viewer
        var f = Array.prototype.filter.call(box.querySelectorAll("button"), function (b) { return !b.hidden; });
        var i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    var x0 = null;
    box.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    });
  })();

  // ---------- "On this page" shortcuts for long inner pages ----------
  (function () {
    var holder = document.querySelector(".page-banner .container > :first-child, .ancestral-hero__panel");
    if (!holder) return;
    var links = [];
    Array.prototype.forEach.call(document.querySelectorAll("main section[id]"), function (s) {
      if (s.hidden || s.closest("[hidden]")) return;
      var h = s.querySelector("h2");
      if (!h) return;
      var label = h.textContent.replace(/\s+/g, " ").trim();
      if (label.length > 34) label = label.slice(0, 32).replace(/\s+\S*$/, "") + "…";
      links.push('<a href="#' + s.id + '">' + label.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }) + "</a>");
    });
    if (links.length < 2) return;
    var nav = document.createElement("nav");
    nav.className = "on-page";
    nav.setAttribute("aria-label", "On this page");
    nav.innerHTML = '<span class="on-page__label">On this page</span>' + links.join("");
    holder.appendChild(nav);
  })();

  // Back-to-top button for long pages.
  var toTop = document.createElement("button");
  toTop.type = "button"; toTop.className = "to-top"; toTop.hidden = true;
  toTop.setAttribute("aria-label", "Back to top");
  toTop.innerHTML = '<span aria-hidden="true">↑</span>';
  toTop.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    var skip = document.querySelector(".brand"); if (skip) skip.focus({ preventScroll: true });
  });
  body.appendChild(toTop);

  // Gentle reveal of cards and panels as they scroll into view.
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion && "IntersectionObserver" in window) {
    var targets = document.querySelectorAll(
      "main .card, main .pillar, main .person, main .featured, main .partner-profile, main .gallery figure, main .market-promo, main .section-head, main .timeline > *"
    );
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    Array.prototype.forEach.call(targets, function (el) {
      // Anything already on screen stays put; only content below the fold animates.
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.classList.add("reveal"); io.observe(el);
    });
  }

  // Soft shadow under the sticky header once the page scrolls.
  var siteHeader = document.querySelector(".site-header");
  var mainNav = document.getElementById("main-nav");
  if (siteHeader) {
    var onScroll = function () {
      siteHeader.classList.toggle("is-scrolled", window.scrollY > 8);
      // Desktop: once only the menu bar is left on screen, show the small emblem in it.
      if (mainNav) siteHeader.classList.toggle("is-stuck", window.innerWidth > 1080 && mainNav.getBoundingClientRect().top < 1);
      toTop.hidden = window.scrollY < 900;
      body.classList.toggle("is-scrolled-far", window.scrollY > 140);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // Reading progress on long pages: a thin red-gold-green bar at the very top.
  if (/^(leadership|ancestral|news|about)$/.test(body.getAttribute("data-page") || "")) {
    var bar = document.createElement("div");
    bar.className = "read-progress"; bar.setAttribute("aria-hidden", "true");
    body.appendChild(bar);
    var ticking = false;
    var paint = function () {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ")";
    };
    var queue = function () { if (!ticking) { ticking = true; requestAnimationFrame(paint); } };
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    paint();
  }

  // Light, safe formatting for AI replies: text is escaped first, then **bold** becomes <b>.
  function richText(el, text) {
    var safe = String(text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
    el.innerHTML = safe.replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/^\s*[-*] /gm, "• ").replace(/^#{1,4} /gm, "");
  }

  // ---------- Grandpa Rakhuten chat ----------
  (function () {
    var host = location.hostname;
    var endpoint = /github\.io$/.test(host) ? CHATBOT.remoteEndpoint : "/api/chat";
    if (!endpoint || location.protocol === "file:") return;

    var KEY = "paum-chat-v1";
    var history = [];
    try { history = JSON.parse(sessionStorage.getItem(KEY) || "[]") || []; } catch (e) { history = []; }
    var busy = false;

    var root = document.createElement("div");
    root.className = "chat";
    root.innerHTML =
      '<button class="chat__fab" type="button" aria-expanded="false" aria-controls="chat-panel">' +
        '<img src="' + base + 'assets/img/grandpa-rakhuten.jpg" alt="" width="48" height="48">' +
        '<span><b>Talk to the Ancestors</b><small>' + CHATBOT.name + "</small></span>" +
      "</button>" +
      '<section class="chat__panel" id="chat-panel" role="dialog" aria-label="Chat with ' + CHATBOT.name + '" hidden>' +
        '<header class="chat__head">' +
          '<img src="' + base + 'assets/img/grandpa-rakhuten.jpg" alt="' + CHATBOT.name + '" width="48" height="48">' +
          "<div><b>" + CHATBOT.name + "</b><small>Ancestral wisdom guide · powered by Grandpa AI</small></div>" +
          '<button class="chat__close" type="button" aria-label="Close chat">×</button>' +
        "</header>" +
        '<p class="chat__note">An AI guide inspired by ancestral wisdom, not a real person or spirit. Please don’t share private information.</p>' +
        '<div class="chat__log" aria-live="polite"></div>' +
        '<div class="chat__starters"></div>' +
        '<form class="chat__form">' +
          '<label class="sr-only" for="chat-input">Your message</label>' +
          '<textarea id="chat-input" rows="1" maxlength="1200" placeholder="Speak, my child…" required></textarea>' +
          '<button class="chat__send" type="submit" aria-label="Send">➤</button>' +
        "</form>" +
      "</section>";
    document.body.appendChild(root);

    var fab = root.querySelector(".chat__fab");
    var panel = root.querySelector(".chat__panel");
    var log = root.querySelector(".chat__log");
    var form = root.querySelector(".chat__form");
    var input = root.querySelector("textarea");
    var starters = root.querySelector(".chat__starters");
    var sendBtn = root.querySelector(".chat__send");

    // On the marketplace page Grandpa is also the shopping guide (when the store is open).
    function storeMode() { return page === "marketplace" && !!(window.PAUM_STORE && window.PAUM_STORE.open); }
    // Replies can end with an action block (order / status / payment) that becomes a card.
    var BLOCK = /```\s*(order|status|payment)\s*\n?([\s\S]*?)```/i;
    function bubble(role, text, live) {
      var action = null;
      if (role === "assistant") {
        var m = BLOCK.exec(text);
        if (m) {
          try { action = { kind: m[1].toLowerCase(), data: JSON.parse(m[2]) }; } catch (e) { action = null; }
          text = text.replace(BLOCK, "").replace(/```[a-z]*\s*```/gi, "").trim();
        }
      }
      var d = document.createElement("div");
      d.className = "chat__msg chat__msg--" + role;
      if (role === "assistant") richText(d, text); else d.textContent = text;
      if (text) log.appendChild(d);
      if (live && action && window.PAUM_STORE && window.PAUM_STORE.chatCard) {
        var card = window.PAUM_STORE.chatCard(action.kind, action.data);
        if (card) { card.classList.add("chat__card"); log.appendChild(card); }
      }
      log.scrollTop = log.scrollHeight;
      return d;
    }
    // "Grandpa is thinking" indicator: avatar, bouncing dots, and a gently changing caption.
    var THINKING = [
      CHATBOT.name + " is thinking…",
      "Consulting the Ancestors…",
      "Gathering wisdom from the elders…",
      "Choosing his words with care…",
    ];
    function typing() {
      var d = document.createElement("div");
      d.className = "chat__typing";
      d.setAttribute("role", "status");
      d.innerHTML =
        '<img src="' + base + 'assets/img/grandpa-rakhuten.jpg" alt="" width="32" height="32">' +
        '<div><span class="chat__dots" aria-hidden="true"><i></i><i></i><i></i></span><small></small></div>';
      var label = d.querySelector("small");
      var i = 0;
      label.textContent = THINKING[0];
      log.appendChild(d);
      log.scrollTop = log.scrollHeight;
      var timer = setInterval(function () {
        i = (i + 1) % THINKING.length;
        label.textContent = THINKING[i];
      }, 3500);
      return { stop: function () { clearInterval(timer); d.remove(); } };
    }

    function render() {
      log.innerHTML = "";
      var shop = storeMode();
      root.querySelector(".chat__head small").textContent = shop ? "Marketplace guide · powered by Grandpa AI" : "Ancestral wisdom guide · powered by Grandpa AI";
      bubble("assistant", shop
        ? "Welcome to the African Marketplace, beloved. I am " + CHATBOT.name + ". I can tell you about our products and the businesses behind them, help you place an order, and record your payment. What are you looking for today?"
        : "Welcome, beloved. I am " + CHATBOT.name + ". Sit with me a while. What wisdom do you seek from the Ancestors today?");
      history.forEach(function (m) { bubble(m.role, m.content); });
      starters.innerHTML = "";
      (shop
        ? ["What products do you have?", "Help me place an order", "Check my order", "How do I pay?"]
        : ["What is Sankofa?", "Teach me about Ma’at", "How can I join PAUM?", "Share a proverb for today"]
      ).forEach(function (q) {
        var b = document.createElement("button");
        b.type = "button"; b.textContent = q;
        b.addEventListener("click", function () { send(q); });
        starters.appendChild(b);
      });
      starters.hidden = history.length > 0;
    }
    // Lets the store page open the chat with a question ready (e.g. "Ask about this product").
    window.PAUM_CHAT = {
      open: function () { setOpen(true); },
      ask: function (q) { setOpen(true); send(q); },
      rerender: function () { if (log.childElementCount) render(); },
    };

    function setOpen(open) {
      panel.hidden = !open;
      fab.setAttribute("aria-expanded", open ? "true" : "false");
      root.classList.toggle("is-open", open);
      if (open) { if (!log.childElementCount) render(); input.focus(); }
    }
    fab.addEventListener("click", function () { setOpen(panel.hidden); });
    root.querySelector(".chat__close").addEventListener("click", function () { setOpen(false); fab.focus(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { setOpen(false); fab.focus(); } });

    function send(text) {
      text = (text || "").trim();
      if (!text || busy) return;
      busy = true; sendBtn.disabled = true; starters.hidden = true;
      history.push({ role: "user", content: text });
      bubble("user", text);
      input.value = "";
      var wait = typing();
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-12), mode: storeMode() ? "store" : undefined }),
      })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (x) {
          wait.stop();
          if (x.ok && x.d.reply) {
            history.push({ role: "assistant", content: x.d.reply });
            bubble("assistant", x.d.reply, true);
          } else {
            history.pop();
            bubble("error", x.d.error || "The Ancestors could not be reached just now. Please try again shortly.");
          }
        })
        .catch(function () {
          wait.stop(); history.pop();
          bubble("error", "The Ancestors could not be reached just now. Please check your connection and try again.");
        })
        .then(function () {
          busy = false; sendBtn.disabled = false;
          try { sessionStorage.setItem(KEY, JSON.stringify(history.slice(-20))); } catch (e) {}
        });
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); send(input.value); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input.value); }
    });
  })();

  // WhatsApp-composed inquiry forms (no server needed). Any <form data-wa-form> is sent as a WhatsApp message.
  document.querySelectorAll("form[data-wa-form]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var title = form.getAttribute("data-wa-form");
      var lines = ["*" + title + "* — via PAUM website", ""];
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || el.type === "submit") return;
        if (el.type === "checkbox") { lines.push(el.name + ": " + (el.checked ? "Yes" : "No")); return; }
        if (el.value.trim()) lines.push(el.name + ": " + el.value.trim());
      });
      window.open(wa + "?text=" + encodeURIComponent(lines.join("\n")), "_blank", "noopener");
      var done = form.querySelector("[data-done]");
      if (done) done.hidden = false;
    });
  });
})();
