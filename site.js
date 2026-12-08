/* Shadow AI সাইটের ইউজার অংশ: Google লগইন, ডাউনলোড গেট, মতামত। */
(function () {
  "use strict";
  var C = window.SHADOW_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var noop = function () {};
  var sb = (C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase)
    ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
  var latest = null, session = null, ready = false, listeners = [], stars = 0;

  function toast(text, kind) {
    var el = $("#toast");
    if (!el) { el = document.createElement("div"); el.id = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = text; el.className = "show " + (kind || "");
    clearTimeout(el._t); el._t = setTimeout(function () { el.className = ""; }, 5500);
  }
  function bn(n, o) { try { return Number(n).toLocaleString("bn-BD", o); } catch (e) { return String(n); } }
  function starText(n) { var s = ""; for (var i = 1; i <= 5; i++) s += i <= n ? "★" : "☆"; return s; }
  function avatarNode(url, name, cls) {
    var box = document.createElement("span"); box.className = cls || "av";
    if (url) { var im = document.createElement("img"); im.src = url; im.alt = ""; im.referrerPolicy = "no-referrer"; im.loading = "lazy"; box.appendChild(im); }
    else box.textContent = (name || "?").trim().charAt(0).toUpperCase();
    return box;
  }

  /* ---------- version + download links ---------- */
  function setVersion(ver, size) {
    if (ver) $$(".js-ver").forEach(function (s) { s.textContent = ver; });
    $$(".js-size").forEach(function (s) { s.textContent = size ? " (" + Math.round(size / 1048576) + " MB)" : ""; });
  }
  function setLinks(href) { if (href) $$(".js-apk").forEach(function (a) { a.href = href; }); }
  setLinks(C.FALLBACK_APK); setVersion(C.FALLBACK_VERSION);

  if (sb) {
    sb.from("releases").select("version,path,size_bytes").order("created_at", { ascending: false }).limit(1)
      .then(function (r) {
        if (r && r.data && r.data[0]) { latest = r.data[0]; setVersion(latest.version, latest.size_bytes); setLinks("#download"); }
      }, noop);
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest(".js-apk");
    if (!a) return;
    if (a.getAttribute("href") !== "#download") return;
    e.preventDefault();
    if (!sb || !latest) { toast("ডাউনলোড এখন পাওয়া যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।", "err"); return; }
    startDownload();
  });

  function startDownload() {
    if (!session) { openLogin("ডাউনলোড করতে Google দিয়ে লগইন করুন", true); return; }
    toast("ডাউনলোড লিংক তৈরি হচ্ছে…");
    sb.storage.from("apk").createSignedUrl(latest.path, 120, { download: "ShadowAI-" + latest.version + ".apk" })
      .then(function (r) {
        if (!r || r.error || !r.data) { toast("ডাউনলোড লিংক পাওয়া যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।", "err"); return; }
        sb.from("downloads").insert({ version: latest.version }).then(noop, noop);
        window.location.href = r.data.signedUrl;
      }, function () { toast("ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।", "err"); });
  }

  /* ---------- login ---------- */
  function googleLogin() {
    if (!sb) { toast("লগইন সেবা এখনো চালু হয়নি।", "err"); return; }
    try { sessionStorage.setItem("sh_login", "1"); } catch (e) {}
    sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } })
      .then(function (r) {
        if (r && r.error) toast("Google লগইন শুরু করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।", "err");
      }, function () { toast("ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।", "err"); });
  }
  function openLogin(title, forDownload) {
    var d = $("#login-dlg");
    if (!d) { googleLogin(); return; }
    $("#dlg-title").textContent = title || "Google দিয়ে লগইন করুন";
    $("#dlg-note").hidden = !forDownload;
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute("open", "");
  }
  var dlg = $("#login-dlg");
  if (dlg) {
    $("#dlg-google").addEventListener("click", googleLogin);
    $("#dlg-close").addEventListener("click", function () { dlg.close ? dlg.close() : dlg.removeAttribute("open"); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg && dlg.close) dlg.close(); });
  }

  function renderAcct() {
    var box = $("#acct"); if (!box) return;
    box.textContent = "";
    if (!sb) return;
    if (!session) {
      var b = document.createElement("button"); b.type = "button"; b.className = "btn ghost sm"; b.textContent = "লগইন";
      b.addEventListener("click", function () { openLogin("Google দিয়ে লগইন করুন"); });
      box.appendChild(b);
    } else {
      var u = session.user, md = u.user_metadata || {}, name = md.full_name || md.name || u.email || "";
      var a = document.createElement("a"); a.href = "account.html"; a.className = "avatar";
      a.title = name + " (আমার প্রোফাইল)"; a.setAttribute("aria-label", "আমার প্রোফাইল");
      a.appendChild(avatarNode(md.avatar_url || md.picture, name, "av"));
      box.appendChild(a);
    }
  }

  function setSession(s) {
    var was = session;
    session = s; ready = true;
    renderAcct(); renderReviewForm();
    listeners.forEach(function (f) { try { f(s); } catch (e) {} });
    var flag = null; try { flag = sessionStorage.getItem("sh_login"); } catch (e) {}
    if (s && !was && flag) {
      try { sessionStorage.removeItem("sh_login"); } catch (e) {}
      toast("লগইন হয়েছে। স্বাগতম! এবার ডাউনলোড বোতাম চাপতে পারেন।", "ok");
    }
    if (location.hash.indexOf("access_token") > -1 || location.search.indexOf("code=") > -1) {
      try { history.replaceState(null, "", location.pathname); } catch (e) {}
    }
  }

  /* ---------- reviews ---------- */
  function loadReviews() {
    var list = $("#rev-list"); if (!list || !sb) return;
    sb.from("public_reviews").select("id,rating,body,created_at,full_name,avatar_url")
      .order("created_at", { ascending: false }).limit(200)
      .then(function (r) {
        var empty = $("#rev-empty");
        if (!r || r.error) { empty.textContent = "মতামত এখন দেখানো যাচ্ছে না।"; empty.hidden = false; return; }
        var rows = r.data || [];
        list.textContent = "";
        empty.textContent = "এখনো কেউ মতামত দেননি। প্রথম মতামতটা আপনার হোক।"; empty.hidden = rows.length > 0;
        var sum = rows.reduce(function (a, x) { return a + x.rating; }, 0), avg = rows.length ? sum / rows.length : 0;
        $("#rev-avg").textContent = rows.length ? bn(avg, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "-";
        $("#rev-stars").textContent = starText(Math.round(avg));
        $("#rev-count").textContent = rows.length ? bn(rows.length) + "টি মতামত" : "";
        rows.slice(0, 6).forEach(function (x) {
          var c = document.createElement("article"); c.className = "neon rev";
          var head = document.createElement("div"); head.className = "rev-head";
          head.appendChild(avatarNode(x.avatar_url, x.full_name, "av"));
          var who = document.createElement("div");
          var n = document.createElement("strong"); n.textContent = x.full_name;
          var st = document.createElement("div"); st.className = "stars sm"; st.textContent = starText(x.rating); st.setAttribute("aria-label", bn(x.rating) + " তারা");
          who.appendChild(n); who.appendChild(st); head.appendChild(who); c.appendChild(head);
          if (x.body) { var p = document.createElement("p"); p.textContent = x.body; c.appendChild(p); }
          list.appendChild(c);
        });
      }, noop);
  }
  function paintStars() {
    $$("#rev-form .star").forEach(function (b) {
      var on = Number(b.getAttribute("data-v")) <= stars;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  function renderReviewForm() {
    var form = $("#rev-form"); if (!form || !sb) return;
    $("#rev-login").hidden = !!session; form.hidden = !session;
    if (!session) return;
    sb.from("reviews").select("rating,body").eq("user_id", session.user.id).maybeSingle().then(function (r) {
      if (r && r.data) { stars = r.data.rating; $("#rev-text").value = r.data.body || ""; paintStars(); }
    }, noop);
  }
  var reviews = $("#reviews");
  if (reviews && sb) {
    reviews.hidden = false;
    $$("#rev-form .star").forEach(function (b) {
      b.addEventListener("click", function () { stars = Number(b.getAttribute("data-v")); paintStars(); });
    });
    $("#rev-login-btn").addEventListener("click", function () { openLogin("মতামত দিতে Google দিয়ে লগইন করুন"); });
    $("#rev-form").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!session) return;
      if (!stars) { toast("আগে তারা বেছে নিন।", "err"); return; }
      var btn = $("#rev-send"); btn.disabled = true;
      var body = $("#rev-text").value.trim().slice(0, 500);
      sb.from("reviews").upsert({ user_id: session.user.id, rating: stars, body: body || null, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
        .then(function (r) {
          btn.disabled = false;
          if (r && r.error) toast("মতামত পাঠানো যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।", "err");
          else { toast("মতামত পাঠানো হয়েছে। ধন্যবাদ!", "ok"); loadReviews(); }
        }, function () { btn.disabled = false; toast("ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।", "err"); });
    });
    loadReviews();
  }

  /* ---------- start ---------- */
  if (sb) {
    sb.auth.getSession().then(function (r) { setSession(r.data.session); }, function () { setSession(null); });
    sb.auth.onAuthStateChange(function (ev, s) { if (ev === "SIGNED_IN" || ev === "SIGNED_OUT") setSession(s); });
  } else { renderAcct(); ready = true; }

  window.Shadow = {
    sb: sb, toast: toast, bn: bn, starText: starText, avatarNode: avatarNode,
    googleLogin: googleLogin, openLogin: openLogin,
    getSession: function () { return session; },
    onSession: function (f) { listeners.push(f); if (ready) f(session); },
    reloadReviews: loadReviews
  };
})();
