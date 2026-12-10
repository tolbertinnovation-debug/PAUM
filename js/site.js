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

  var NAV = [
    { id: "home", label: "Home", href: "index.html" },
    { id: "about", label: "About PAUM", href: "about.html" },
    { id: "leadership", label: "Leadership", href: "leadership.html" },
    { id: "projects", label: "Projects", href: "projects.html" },
    { id: "ancestral", label: "Ancestral Page", href: "ancestral.html" },
    { id: "news", label: "News & Events", href: "news.html" },
    { id: "marketplace", label: "African Marketplace", href: "marketplace/index.html", cls: "nav-market" },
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
    '<div class="topbar"><div class="container">' +
      '<span class="topbar__motto">WEHEME MESU — THE REBIRTH</span>' +
      '<span><a href="' + wa + '" target="_blank" rel="noopener">WhatsApp / Tel: ' + CONTACT.phoneDisplay + "</a></span>" +
    "</div></div>" +
    '<div class="stripe stripe--thin" aria-hidden="true"></div>' +
    '<header class="site-header"><div class="container">' +
      '<a class="brand" href="' + base + 'index.html" aria-label="PAUM home">' +
        '<img src="' + base + 'assets/img/logo.jpg" alt="PAUM logo" width="58" height="58">' +
        '<span><span class="brand__name">PAUM</span><span class="brand__sub">Pan-African Unification Movement</span></span>' +
      "</a>" +
      '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav"><span class="nav-toggle__bars" aria-hidden="true"></span>Menu</button>' +
      '<nav class="main-nav" id="main-nav" aria-label="Main"><ul>' + navHTML() + "</ul></nav>" +
    "</div></header>";

  var year = new Date().getFullYear();
  var footer =
    '<div class="stripe" aria-hidden="true"></div>' +
    '<footer class="site-footer"><div class="container">' +
      '<div class="footer-panel">' +
        "<div>" +
          '<div class="footer-brand"><img src="' + base + 'assets/img/logo.jpg" alt="" width="72" height="72">' +
          "<div><b>Pan-African Unification Movement</b><span class=\"small muted\">PAUM</span></div></div>" +
          '<p class="small">Committed to the ideological, spiritual, cultural, political, economic, and social unification of African people globally.</p>' +
        "</div>" +
        "<div><h4>Organization</h4><ul>" +
          '<li><a href="' + base + 'about.html">About PAUM</a></li>' +
          '<li><a href="' + base + 'leadership.html">Leadership</a></li>' +
          '<li><a href="' + base + 'projects.html">Projects</a></li>' +
          '<li><a href="' + base + 'ancestral.html">Ancestral Page</a></li>' +
          '<li><a href="' + base + 'news.html">News & Events</a></li>' +
        "</ul></div>" +
        "<div><h4>Marketplace</h4><ul>" +
          '<li><a href="' + base + 'marketplace/index.html">Shop the Marketplace</a></li>' +
          '<li><a href="' + base + 'marketplace/index.html#partners">Partner Businesses</a></li>' +
          '<li><a href="' + base + 'marketplace/index.html#become-partner">Become a Partner</a></li>' +
          '<li><a href="' + base + 'marketplace/index.html#policies">Orders, Shipping & Returns</a></li>' +
        "</ul></div>" +
        "<div><h4>Get Involved</h4><ul>" +
          '<li><a href="' + base + 'join.html#inquiry">Membership Inquiry</a></li>' +
          '<li><a href="' + base + 'join.html#opportunities">Volunteer Opportunities</a></li>' +
          '<li><a href="' + base + 'join.html#partnerships">Partnership Inquiry</a></li>' +
          '<li><a href="' + wa + '" target="_blank" rel="noopener">WhatsApp ' + CONTACT.phoneDisplay + "</a></li>" +
          (CONTACT.email ? '<li><a href="mailto:' + CONTACT.email + '">' + CONTACT.email + "</a></li>" : '<li class="small muted">Official email: coming soon</li>') +
        "</ul></div>" +
      "</div>" +
      '<div class="footer-bottom"><span class="motto">❤️🖤💚 WEHEME MESU — THE REBIRTH</span>' +
      "© " + year + " Pan-African Unification Movement (PAUM). All rights reserved.</div>" +
    "</div></footer>";

  var h = document.getElementById("site-header");
  var f = document.getElementById("site-footer");
  if (h) h.outerHTML = header;
  if (f) f.outerHTML = footer;

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("main-nav");
  function setMenu(open) {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (toggle && nav) {
    toggle.addEventListener("click", function () { setMenu(!nav.classList.contains("is-open")); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
    });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  }

  // Soft shadow under the sticky header once the page scrolls.
  var siteHeader = document.querySelector(".site-header");
  if (siteHeader) {
    var onScroll = function () { siteHeader.classList.toggle("is-scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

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
