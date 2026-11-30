/* Scroll-reveal for cards and rows. Content stays visible if IntersectionObserver is missing. */
(function () {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("mo");
  var SEL = ".card,.svc,.co-row,.pstat,.gal-i,.work,.faq-i,.stat,.slot";
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -6% 0px", threshold: .05 });
  var n = 0;
  function scan(root) {
    var els = (root || document).querySelectorAll(SEL + ":not(.rv)");
    var k = 0;
    els.forEach(function (el) {
      if (el.closest(".sheet,.toast,.modal,#overlay")) return;
      el.classList.add("rv"); el.style.setProperty("--i", Math.min(k++, 8)); io.observe(el);
    });
  }
  var t;
  new MutationObserver(function () { clearTimeout(t); t = setTimeout(scan, 30); }).observe(document.getElementById("shell") || document.body, { childList: true, subtree: true });
  scan();
  window.addEventListener("hashchange", function () { window.scrollTo({ top: 0 }); });
})();
