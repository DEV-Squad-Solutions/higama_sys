/* Bars interactivity: ripple, header/tab bar auto-hide on scroll, scroll progress, save-bar state. */
(function () {
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* ripple on tap */
  document.addEventListener("pointerdown", function (e) {
    if (RM) return;
    var t = e.target.closest(".btn,.atabs a,.ni,.tabbar a,.hdr .nav a,.back-btn,.menu-btn,.pin-row,.nav-mode .seg button");
    if (!t) return;
    t.classList.add("rip");
    var r = t.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2, d = document.createElement("span");
    d.className = "ripple"; d.style.cssText = "width:" + s + "px;height:" + s + "px;left:" + (e.clientX - r.left - s / 2) + "px;top:" + (e.clientY - r.top - s / 2) + "px";
    t.appendChild(d); setTimeout(function () { d.remove(); }, 600);
  }, { passive: true });
  /* progress line */
  var prog = document.createElement("div"); prog.className = "scroll-prog"; document.body.appendChild(prog);
  var last = window.scrollY, ticking = false;
  function onScroll() {
    var y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = "scaleX(" + (h > 0 ? Math.min(1, y / h) : 0) + ")";
    var hdr = document.querySelector(".hdr"), tb = document.querySelector(".tabbar");
    var d = y - last;
    if (Math.abs(d) > 4) {
      var down = d > 0;
      if (hdr) hdr.classList.toggle("hide", down && y > 120);
      if (tb) tb.classList.toggle("hide", down && y > 160 && !document.documentElement.classList.contains("nav-open"));
      last = y;
    }
    if (hdr) hdr.classList.toggle("scrolled", y > 8);
    if (y <= 120 && hdr) hdr.classList.remove("hide");
    if (y <= 160 && tb) tb.classList.remove("hide");
    ticking = false; return;
    last = y; ticking = false;
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener("hashchange", function () { last = 0; setTimeout(onScroll, 50); });
  /* save bar: mark clean/dirty so it can slide */
  function syncSave() {
    var s = document.querySelector(".adm-save"); if (!s) return;
    var dirty = !!s.querySelector('[data-adm=save]:not([aria-disabled="true"])');
    s.classList.toggle("is-dirty", dirty); s.classList.toggle("is-clean", !dirty);
  }
  new MutationObserver(function () { syncSave(); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-disabled"] });
  syncSave(); onScroll();
})();
