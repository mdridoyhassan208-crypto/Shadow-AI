/* Shadow AI: অ্যাডমিনের ঠিক করা রং সব পাতায় বসায়। */
(function () {
  "use strict";
  var DEF = { cyan: "#2EE6FF", blue: "#3A7BFF", violet: "#9A4DFF", bg: "#050817" };
  var K = "sh_theme", HEX = /^#[0-9a-fA-F]{6}$/;
  function rgb(h) { return parseInt(h.slice(1, 3), 16) + "," + parseInt(h.slice(3, 5), 16) + "," + parseInt(h.slice(5, 7), 16); }
  function apply(t) {
    var r = document.documentElement, o = {};
    Object.keys(DEF).forEach(function (k) { o[k] = (t && typeof t[k] === "string" && HEX.test(t[k])) ? t[k] : DEF[k]; });
    ["cyan", "blue", "violet"].forEach(function (k) { r.style.setProperty("--" + k, o[k]); r.style.setProperty("--" + k + "-rgb", rgb(o[k])); });
    r.style.setProperty("--bg", o.bg);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", o.bg);
  }
  window.ShadowTheme = { apply: apply, DEFAULTS: DEF };
  try { var c = localStorage.getItem(K); if (c) apply(JSON.parse(c)); } catch (e) {}
  var C = window.SHADOW_CONFIG || {};
  if (!C.SUPABASE_URL || !C.SUPABASE_ANON_KEY || !window.fetch) return;
  fetch(C.SUPABASE_URL + "/rest/v1/site_settings?id=eq.1&select=theme", { headers: { apikey: C.SUPABASE_ANON_KEY } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (rows) {
      if (!rows) return;
      var t = rows[0] && rows[0].theme;
      apply(t || null);
      try { if (t) localStorage.setItem(K, JSON.stringify(t)); else localStorage.removeItem(K); } catch (e) {}
    }).catch(function () {});
})();
