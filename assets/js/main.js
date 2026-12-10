/* FEST-CREW — algemene interactie: header, menu, tabs, fotoreel, sticky knop, Umami. */
(function () {
  var cfg = window.FESTCREW || {};

  /* Umami: alleen laden als er een Website ID is ingevuld */
  if (cfg.UMAMI_WEBSITE_ID) {
    var s = document.createElement("script");
    s.defer = true;
    s.src = cfg.UMAMI_SCRIPT || "https://cloud.umami.is/script.js";
    s.setAttribute("data-website-id", cfg.UMAMI_WEBSITE_ID);
    document.head.appendChild(s);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var y = document.getElementById("year");
    if (y) y.textContent = new Date().getFullYear();

    /* header: transparant boven de donkere opening, effen zodra je scrolt */
    var header = document.querySelector(".site-header");
    var sticky = document.querySelector(".sticky-cta");
    var hero = document.querySelector(".hero, .page-hero");
    var stopper = document.querySelector(".final, .site-footer");
    var onScroll = function () {
      var y = window.scrollY;
      if (header) header.classList.toggle("solid", y > 40);
      if (sticky && hero) {
        var past = y > hero.offsetHeight - 120;
        var nearEnd = stopper && stopper.getBoundingClientRect().top < window.innerHeight;
        sticky.classList.toggle("show", past && !nearEnd);
        sticky.setAttribute("aria-hidden", past && !nearEnd ? "false" : "true");
        sticky.querySelectorAll("a").forEach(function (a) { a.tabIndex = past && !nearEnd ? 0 : -1; });
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    /* mobiel menu */
    var btn = document.querySelector(".menu-btn");
    var nav = document.getElementById("hoofdmenu");
    if (btn && nav) {
      var setOpen = function (open) {
        nav.classList.toggle("open", open);
        header.classList.toggle("menu-open", open);
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      };
      btn.addEventListener("click", function () { setOpen(!nav.classList.contains("open")); });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); btn.focus(); }
      });
      window.addEventListener("resize", function () { if (window.innerWidth > 1120) setOpen(false); });
    }

    /* tabs (toegankelijk: pijltjestoetsen, Home/End) */
    document.querySelectorAll('[role="tablist"]').forEach(function (list) {
      var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
      var select = function (t, focus) {
        tabs.forEach(function (x) {
          var on = x === t;
          x.setAttribute("aria-selected", on ? "true" : "false");
          x.tabIndex = on ? 0 : -1;
          document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
        });
        if (focus) t.focus();
      };
      tabs.forEach(function (t, i) {
        t.addEventListener("click", function () { select(t); });
        t.addEventListener("keydown", function (e) {
          var n = null;
          if (e.key === "ArrowRight") n = tabs[(i + 1) % tabs.length];
          if (e.key === "ArrowLeft") n = tabs[(i - 1 + tabs.length) % tabs.length];
          if (e.key === "Home") n = tabs[0];
          if (e.key === "End") n = tabs[tabs.length - 1];
          if (n) { e.preventDefault(); select(n, true); }
        });
      });
    });

    /* fotoreel: vorige/volgende */
    document.querySelectorAll("[data-reel]").forEach(function (wrap) {
      var reel = wrap.querySelector(".reel");
      var step = function (dir) {
        var f = reel.querySelector("figure");
        var w = f ? f.getBoundingClientRect().width + 16 : 300;
        reel.scrollBy({ left: dir * w, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      };
      var p = wrap.querySelector("[data-prev]"), n = wrap.querySelector("[data-next]");
      if (p) p.addEventListener("click", function () { step(-1); });
      if (n) n.addEventListener("click", function () { step(1); });
    });
  });
})();
