// VanePath sitesi: başlık çubuğu, mobil menü, kahraman girişi, tuval animasyonu, fiyatlar, kurucu yerleri, bekleme listesi.
// Yapılandırma build.mjs ile sayfaya yazılır: window.TR = { url, key, app, cap, prices }.
(function () {
  "use strict";
  var TR = window.TR || {};
  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var PAUSE_PLAY = '<svg class="i-pause" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9M11 3.5v9"/></svg><svg class="i-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3.5l7 4.5-7 4.5z"/></svg>';

  // Başlık: koyu kahramanın üstünde şeffaf, kaydırınca açık malzeme
  var header = document.querySelector(".site-header");
  function onScroll() {
    if (header) header.classList.toggle("scrolled", window.scrollY > 24);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Mobil menü: açılınca odak menüye geçer, sayfanın geri kalanı inert olur, Escape kapatır
  var toggle = document.querySelector(".menu-toggle");
  var menu = document.getElementById("menu");
  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-hidden", String(!open));
    ["main", ".site-footer", ".skip-link"].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (el) el.inert = open;
    });
    if (open) {
      var first = menu.querySelector("a");
      if (first) first.focus();
    }
  }
  if (toggle && menu) {
    toggle.addEventListener("click", function () {
      setMenu(!document.body.classList.contains("menu-open"));
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("menu-open")) {
        setMenu(false);
        toggle.focus();
      }
    });
  }

  // Kahraman girişi: yalnızca ilk bölüm, bir kez
  requestAnimationFrame(function () {
    var hero = document.querySelector(".hero");
    if (hero) hero.classList.add("entered");
  });

  // Yıl
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  // Davet kodu (?ref=KOD) sitede 14 gün saklanır: kişi bağlantıyla gelip başka sayfaya geçince ya da sonra geri dönünce
  // kod kayboluyordu, ortak pay alamıyordu (QA 2026-12-11). Uygulama da aynı süreyi uygular (lib/referral.ts).
  window.__vpRef = function () {
    var KEY = "vanepath-ref", code = "";
    try {
      code = (new URLSearchParams(location.search).get("ref") || "").toUpperCase();
      if (/^[A-Z2-9]{8}$/.test(code)) localStorage.setItem(KEY, JSON.stringify({ code: code, at: Date.now() }));
      else {
        var saved = JSON.parse(localStorage.getItem(KEY) || "null");
        code = saved && Date.now() - saved.at < 14 * 86400000 ? saved.code : "";
      }
    } catch (e) { /* gizli sekme, eski tarayıcı */ }
    return /^[A-Z2-9]{8}$/.test(code) ? code : "";
  };

  // Satış kanalı bağlantısı (?c=ad; supabase/channels.sql): tıklama sayılır (kişi başına günde bir), ad 30 gün saklanıp
  // uygulamaya taşınır ki kaydın hangi kanaldan geldiği bilinsin (lib/channelLink.ts). Kişiye ait başka bir şey saklanmaz.
  window.__vpChannel = (function () {
    var KEY = "vanepath-channel", slug = "", ok = /^[a-z0-9][a-z0-9-]{1,31}$/;
    try {
      slug = (new URLSearchParams(location.search).get("c") || "").toLowerCase();
      if (ok.test(slug)) {
        localStorage.setItem(KEY, JSON.stringify({ slug: slug, at: Date.now() }));
        if (typeof TR.url === "string" && TR.url.indexOf("https://") === 0) {
          fetch(TR.url + "/rest/v1/rpc/channel_hit", {
            method: "POST",
            keepalive: true,
            headers: { "Content-Type": "application/json", apikey: TR.key, Authorization: "Bearer " + TR.key },
            body: JSON.stringify({ p_slug: slug }),
          }).catch(function () { /* sayaç kaçarsa sayfa etkilenmez */ });
        }
      } else {
        var saved = JSON.parse(localStorage.getItem(KEY) || "null");
        slug = saved && Date.now() - saved.at < 30 * 86400000 ? saved.slug : "";
      }
    } catch (e) { /* gizli sekme, eski tarayıcı */ }
    return ok.test(slug) ? slug : "";
  })();

  // Uygulama bağlantıları (deneme ve giriş): adres derlemede yazılır
  // Davet bağlantısıyla gelindiyse (?ref=KOD) kod uygulamaya taşınır: kayıttan sonra davet edene bağlanır
  if (TR.app) {
    var refCode = window.__vpRef();
    var appUrl = refCode ? TR.app + (TR.app.indexOf("?") < 0 ? "?" : "&") + "ref=" + refCode : TR.app;
    if (window.__vpChannel) appUrl += (appUrl.indexOf("?") < 0 ? "?" : "&") + "c=" + window.__vpChannel;
    document.querySelectorAll("[data-app]").forEach(function (a) {
      a.href = appUrl;
    });
    // Örnek müşteri sayfası: gerçek sayfa, örnek veri, sunucuya bir şey yazılmaz (uygulamada lib/shareDemo.ts)
    document.querySelectorAll("[data-demo]").forEach(function (a) {
      // data-demo="proposal" | "delivered": örnekte projenin o anı (teklif / teslim)
      var stage = a.getAttribute("data-demo");
      a.href = TR.app + (TR.app.indexOf("?") < 0 ? "?" : "&") + "s=vanepath-demo-client-page-sample" + (stage ? "&stage=" + encodeURIComponent(stage) : "");
    });
  }

  // ---------- Özellik videoları ----------
  // Ekrana girince oynar, çıkınca durur (pil ve veri). Azaltılmış harekette kendiliğinden oynamaz; düğmeyle oynatılır.
  // Her videoda Duraklat / Oynat düğmesi (WCAG 2.2.2: 5 saniyeden uzun hareket durdurulabilir).
  var videos = document.querySelectorAll("video[data-video]");
  if (videos.length) {
    videos.forEach(function (v) {
      var btn = v.parentElement.querySelector("[data-video-toggle]");
      v.userPaused = reduceMotion;
      function label() {
        if (!btn) return;
        var playing = !v.paused;
        // Simge düğmesi: görünen simge aria-pressed'e göre (CSS), ad aria-label'da
        btn.setAttribute("aria-pressed", String(!playing));
        btn.setAttribute("aria-label", (playing ? "Pause" : "Play") + " video");
      }
      v.addEventListener("play", label);
      v.addEventListener("pause", label);
      label();
      if (btn)
        btn.addEventListener("click", function () {
          if (v.paused) { v.userPaused = false; v.play().catch(function () {}); }
          else { v.userPaused = true; v.pause(); }
        });
    });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var v = e.target;
          if (e.isIntersecting && !v.userPaused) v.play().catch(function () {});
          else if (!e.isIntersecting && !v.paused) v.pause();
        });
      }, { threshold: 0.4 });
      videos.forEach(function (v) { io.observe(v); });
    }
  }

  // ---------- Videoyu büyük açma ----------
  // Videoya çift tıklayınca (ya da köşedeki büyütme düğmesiyle; dokunmatik ve klavye için) aynı kayıt ekranın
  // ortasında büyük açılır, kaldığı yerden devam eder. Esc, arka plan ya da Kapat ile kapanır.
  var frames = document.querySelectorAll(".video-frame");
  if (frames.length && typeof HTMLDialogElement === "function") {
    var box = document.createElement("dialog");
    box.className = "lightbox";
    box.setAttribute("aria-label", "Video");
    box.innerHTML =
      '<div class="lightbox-inner"><video muted loop playsinline></video>' +
      '<button type="button" class="lightbox-close" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>' +
      '<button type="button" class="icon-toggle lightbox-toggle" aria-pressed="false" aria-label="Pause video">' + PAUSE_PLAY + '</button></div>';
    document.body.appendChild(box);
    var big = box.querySelector("video");
    var bigToggle = box.querySelector(".lightbox-toggle");
    var source = null;
    var resumeSource = false;
    var bigLabel = function () {
      var playing = !big.paused;
      bigToggle.setAttribute("aria-pressed", String(!playing));
      bigToggle.setAttribute("aria-label", (playing ? "Pause" : "Play") + " video");
    };
    var flip = function () {
      if (big.paused) big.play().catch(function () {});
      else big.pause();
    };
    big.addEventListener("play", bigLabel);
    big.addEventListener("pause", bigLabel);
    bigToggle.addEventListener("click", flip);
    big.addEventListener("click", flip);
    var openBig = function (v) {
      source = v;
      resumeSource = !v.paused;
      v.pause();
      big.poster = v.getAttribute("poster") || "";
      big.src = v.currentSrc || (v.querySelector("source") || {}).src || "";
      box.classList.toggle("lightbox--phone", Number(v.getAttribute("height")) > Number(v.getAttribute("width")));
      big.currentTime = v.currentTime || 0;
      document.documentElement.classList.add("lightbox-lock");
      box.showModal();
      requestAnimationFrame(function () { box.classList.add("is-open"); });
      if (!reduceMotion) big.play().catch(function () {});
      bigLabel();
    };
    var closeBig = function () {
      box.classList.remove("is-open");
      setTimeout(function () { if (box.open) box.close(); }, reduceMotion ? 0 : 180);
    };
    box.addEventListener("close", function () {
      big.pause();
      document.documentElement.classList.remove("lightbox-lock");
      if (source) {
        source.currentTime = big.currentTime || source.currentTime;
        if (resumeSource) source.play().catch(function () {});
        var exp = source.parentElement.querySelector(".video-expand");
        if (exp) exp.focus();
      }
      big.removeAttribute("src");
      big.load();
    });
    box.addEventListener("cancel", function (e) { e.preventDefault(); closeBig(); });
    box.querySelector(".lightbox-close").addEventListener("click", closeBig);
    box.addEventListener("click", function (e) { if (e.target === box) closeBig(); });
    frames.forEach(function (frame) {
      var v = frame.querySelector("video");
      if (!v) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "video-expand";
      btn.setAttribute("aria-label", "View larger");
      btn.title = "View larger (or double-click the video)";
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      btn.addEventListener("click", function () { openBig(v); });
      frame.appendChild(btn);
      v.addEventListener("dblclick", function () { openBig(v); });
    });
  }

  // ---------- Açık / koyu görünüm seçici ----------
  // Grup içindeki görsel ve videoların kaynağını değiştirir (data-src-light / data-src-dark, videoda poster de).
  // Bölüm ekrana yaklaşınca (ya da seçicinin üstüne gelinince) diğer temanın görselleri önceden indirilir; geçişte yeni
  // görsel çözülmeden eskisi ekranda kalır, sonra kısa bir solmayla değişir (boş kare ya da sıçrama olmaz). Seçicideki
  // koyu gösterge seçilen düğmeye kayar.
  var fadeMs = reduceMotion ? 0 : 180;
  function preloadGroup(group) {
    if (group._preloaded) return;
    group._preloaded = true;
    ["light", "dark"].forEach(function (theme) {
      group.querySelectorAll("[data-src-" + theme + "]").forEach(function (el) {
        var url = el.tagName === "VIDEO" ? el.getAttribute("data-poster-" + theme) : el.getAttribute("data-src-" + theme);
        if (url) { var im = new Image(); im.decoding = "async"; im.src = url; }
      });
    });
  }
  function fadeSwap(el, apply) {
    if (!fadeMs) return apply();
    el.classList.add("theme-out");
    setTimeout(function () {
      apply();
      requestAnimationFrame(function () { el.classList.remove("theme-out"); });
    }, fadeMs);
  }
  function swapImage(el, src) {
    if (el.getAttribute("src") === src) return;
    var next = new Image();
    next.src = src;
    var ready = next.decode ? next.decode() : Promise.resolve();
    ready.catch(function () {}).then(function () {
      fadeSwap(el, function () { el.setAttribute("src", src); });
    });
  }
  function swapVideo(el, theme, src) {
    var wasPlaying = !el.paused;
    var poster = el.getAttribute("data-poster-" + theme) || "";
    var source = el.querySelector("source");
    if ((source ? source.getAttribute("src") : el.getAttribute("src")) === src) return;
    fadeSwap(el, function () {
      el.setAttribute("poster", poster);
      if (source) source.setAttribute("src", src); else el.setAttribute("src", src);
      el.load();
      if (wasPlaying) el.play().catch(function () {});
    });
  }
  var nearObserver = "IntersectionObserver" in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { preloadGroup(e.target); nearObserver.unobserve(e.target); }
        });
      }, { rootMargin: "600px 0px" })
    : null;
  document.querySelectorAll("[data-theme-group]").forEach(function (group) {
    var switcher = group.querySelector(".theme-switch");
    var buttons = group.querySelectorAll("[data-theme-set]");
    var thumb = null;
    if (switcher) {
      thumb = document.createElement("span");
      thumb.className = "theme-thumb";
      thumb.setAttribute("aria-hidden", "true");
      switcher.insertBefore(thumb, switcher.firstChild);
      switcher.classList.add("has-thumb");
      switcher.addEventListener("pointerenter", function () { preloadGroup(group); });
      switcher.addEventListener("focusin", function () { preloadGroup(group); });
    }
    function placeThumb(btn) {
      if (!thumb || !btn) return;
      thumb.style.width = btn.offsetWidth + "px";
      thumb.style.transform = "translateX(" + (btn.offsetLeft - 4) + "px)";
    }
    placeThumb(group.querySelector('[data-theme-set][aria-pressed="true"]'));
    if (thumb) requestAnimationFrame(function () { thumb.classList.add("ready"); });
    window.addEventListener("resize", function () { placeThumb(group.querySelector('[data-theme-set][aria-pressed="true"]')); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placeThumb(group.querySelector('[data-theme-set][aria-pressed="true"]')); });
    if (nearObserver) nearObserver.observe(group); else preloadGroup(group);
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var theme = btn.getAttribute("data-theme-set");
        buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
        placeThumb(btn);
        group.querySelectorAll("[data-src-" + theme + "]").forEach(function (el) {
          var src = el.getAttribute("data-src-" + theme);
          if (el.tagName === "VIDEO") swapVideo(el, theme, src);
          else swapImage(el, src);
        });
      });
    });
  });

  // ---------- Yapay zekâ bölümü: özelliğe tıklayınca yanındaki video değişir ----------
  // Sekme düzeni (WAI-ARIA tabs): ok tuşları / Home / End ile gezilir, seçilen video baştan oynar.
  var aiTabs = document.querySelectorAll(".ai-tab");
  var aiVideo = document.querySelector("[data-ai-video]");
  if (aiTabs.length && aiVideo) {
    var aiPanel = document.getElementById("ai-panel");
    var aiCap = document.getElementById("ai-cap");
    var base = (aiVideo.querySelector("source").getAttribute("src") || "").replace(/[^/]*$/, "");
    var selectAi = function (tab, focus) {
      aiTabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
      });
      if (focus) tab.focus();
      aiPanel.setAttribute("aria-labelledby", tab.id);
      aiCap.textContent = tab.getAttribute("data-cap") || "";
      var key = tab.getAttribute("data-ai");
      aiVideo.setAttribute("poster", base + key + ".jpg");
      aiVideo.querySelector("source").setAttribute("src", base + key + ".mp4");
      aiVideo.load();
      if (!aiVideo.userPaused) aiVideo.play().catch(function () {});
      // Telefonda video listenin üstünde: dokununca görünür alana gelsin
      if (!focus && window.innerWidth <= 900) aiPanel.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
    };
    aiTabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { if (tab.getAttribute("aria-selected") !== "true") selectAi(tab, false); });
      tab.addEventListener("keydown", function (e) {
        var n = aiTabs.length, j = -1;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") j = (i + 1) % n;
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") j = (i - 1 + n) % n;
        else if (e.key === "Home") j = 0;
        else if (e.key === "End") j = n - 1;
        if (j < 0) return;
        e.preventDefault();
        selectAi(aiTabs[j], true);
      });
    });
  }

  // ---------- Entegrasyonlar: araçlardan VanePath'e, oradan çalışma alanına akan bağlantılar ----------
  // Çizgiler kartların gerçek yerinden hesaplanır (yeniden boyutlanınca yeniden); üzerlerinde küçük renkli noktalar akar.
  // Ekran dışında ve "Pause" ile durur; azaltılmış harekette noktalar çizilmez.
  var map = document.querySelector("[data-int-map]");
  if (map) {
    var wires = map.querySelector("[data-int-wires]");
    var hub = map.querySelector(".int-hub");
    var panel = map.querySelector(".int-panel");
    var NS = "http://www.w3.org/2000/svg";
    var intPaused = reduceMotion;
    var cards = Array.prototype.slice.call(map.querySelectorAll(".int-card"));
    // Noktanın rengi kartın marka rengi (Slack'in logo rengi koyu zeminde silik kaldığı için ayrı)
    var cardColor = function (card) {
      if (card.id === "int-tab-slack") return "#E01E5A";
      var logo = card.querySelector(".int-logo");
      return (logo && logo.style.getPropertyValue("--c").trim()) || "#12b886";
    };
    var active = 0;
    var wirePaths = [];
    var drawWires = function () {
      wirePaths = [];
      wires.textContent = "";
      if (getComputedStyle(wires).display === "none") return;
      var m = map.getBoundingClientRect();
      var h = hub.getBoundingClientRect();
      var hx = h.left - m.left, hy = h.top - m.top + h.height / 2;
      var add = function (d, color, dur, delay) {
        var p = document.createElementNS(NS, "path");
        p.setAttribute("d", d);
        wires.appendChild(p);
        wirePaths.push(p);
        if (reduceMotion) return;
        var dot = document.createElementNS(NS, "circle");
        dot.setAttribute("r", "3");
        dot.setAttribute("fill", color);
        var mo = document.createElementNS(NS, "animateMotion");
        mo.setAttribute("dur", dur + "s");
        mo.setAttribute("begin", -delay + "s"); // eksi: nokta hemen yolun ortasından başlar (beklerken köşede durmasın)
        mo.setAttribute("repeatCount", "indefinite");
        mo.setAttribute("path", d);
        dot.appendChild(mo);
        wires.appendChild(dot);
      };
      map.querySelectorAll(".int-card").forEach(function (card, i) {
        var c = card.getBoundingClientRect();
        var sx = c.right - m.left, sy = c.top - m.top + c.height / 2, mx = (sx + hx) / 2;
        add("M" + sx + " " + sy + " C" + mx + " " + sy + " " + mx + " " + hy + " " + hx + " " + hy, cardColor(card), 2.6 + (i % 3) * 0.5, 0.3 + i * 0.55);
      });
      var p2 = panel.getBoundingClientRect();
      add("M" + (hx + h.width) + " " + hy + " L" + (p2.left - m.left) + " " + hy, "#12b886", 1.6, 0.2);
      markWire();
      if (intPaused && wires.pauseAnimations) wires.pauseAnimations();
    };
    // Seçili kartın çizgisi ve merkezden panele giden çizgi vurgulanır
    var markWire = function () {
      wirePaths.forEach(function (p, i) { p.classList.toggle("on", i === active || i === wirePaths.length - 1); });
    };
    // Kartlar sekme: tıklayınca / ok tuşlarıyla sağdaki ayrıntı değişir (WAI-ARIA sekme düzeni)
    var select = function (i, focus) {
      active = i;
      cards.forEach(function (c, j) {
        var on = j === i;
        c.setAttribute("aria-selected", String(on));
        c.tabIndex = on ? 0 : -1;
        var d = document.getElementById(c.getAttribute("aria-controls"));
        if (d) d.hidden = !on;
      });
      if (focus) cards[i].focus();
      drawWires(); // panelin yüksekliği değişir, çizgiler yeniden hesaplanır
    };
    cards.forEach(function (c, i) {
      c.addEventListener("click", function () {
        select(i, false);
        // Dar ekranda ayrıntı kartların altında kalır: oraya kaydır
        if (getComputedStyle(wires).display === "none") {
          var d = document.getElementById(c.getAttribute("aria-controls"));
          if (d) d.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        }
      });
      c.addEventListener("keydown", function (e) {
        var n = cards.length, k = e.key, to = -1;
        if (k === "ArrowDown" || k === "ArrowRight") to = (i + 1) % n;
        else if (k === "ArrowUp" || k === "ArrowLeft") to = (i - 1 + n) % n;
        else if (k === "Home") to = 0;
        else if (k === "End") to = n - 1;
        if (to < 0) return;
        e.preventDefault();
        select(to, true);
      });
    });
    // Sitede kapatılan bağlantılar olabilir (build.mjs > INT): ilk kalan kart seçili açılır
    select(0, false);
    window.addEventListener("resize", drawWires);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawWires);
    var intBtn = document.querySelector("[data-int-toggle]");
    var setInt = function (paused) {
      intPaused = paused;
      if (wires.pauseAnimations) paused ? wires.pauseAnimations() : wires.unpauseAnimations();
      if (intBtn) {
        intBtn.setAttribute("aria-pressed", String(paused));
        intBtn.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
      }
    };
    if (intBtn) {
      if (reduceMotion) intBtn.hidden = true;
      intBtn.addEventListener("click", function () { setInt(!intPaused); });
    }
    if ("IntersectionObserver" in window && !reduceMotion) {
      new IntersectionObserver(function (entries) {
        if (!wires.pauseAnimations) return;
        if (!entries[0].isIntersecting) wires.pauseAnimations();
        else if (!intPaused) wires.unpauseAnimations();
      }).observe(map);
    }
  }

  // ---------- Tuval animasyonu ----------
  // Birbirine bağlı görev kartları yavaşça süzülür; bir ışık bağlantılar boyunca ilerler, ulaştığı kart yeşile döner.
  // Ekran dışında durur; azaltılmış harekette tek kare çizilir; "Pause animation" düğmesi (WCAG 2.2.2).
  function heroCanvas() {
    var canvas = document.querySelector("[data-hero-canvas]");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var low = canvas.hasAttribute("data-low");
    var w = 0, h = 0, nodes = [], edges = [], running = false, onScreen = true, userPaused = false, raf = 0;
    var t0 = performance.now();
    var BLUE = "116,143,252", GREEN = "18,184,134";

    function layout() {
      var rect = canvas.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width; h = rect.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var narrow = w < 768;
      var cols = narrow ? 3 : 5, rows = low ? 2 : 3;
      var x0 = narrow ? w * 0.08 : w * 0.46, x1 = w * 0.96;
      var y0 = low ? h * (narrow ? 0.62 : 0.5) : h * (narrow ? 0.56 : 0.14), y1 = low ? h * 0.9 : h * (narrow ? 0.86 : 0.62);
      var cw = narrow ? 84 : 118, ch = narrow ? 30 : 40;
      nodes = []; edges = [];
      // Kısa başlıklar (data-low, 2026-12-12): kartlar metin kutusunun sağından başlar, metnin arkasına geçmez; 3 kart
      // sığmıyorsa hiç çizilmez
      if (low) {
        var copy = canvas.parentElement.querySelector(".hero-copy");
        var cr = copy ? copy.getBoundingClientRect() : null;
        x0 = cr ? cr.right - rect.left + 56 : w * 0.5;
        cw = 104; ch = 36;
        cols = Math.min(5, Math.floor((x1 - x0 + 34) / (cw + 34)));
        rows = 2; y0 = h * 0.3; y1 = h * 0.7;
        if (narrow || cols < 3) return;
      }
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var x = x0 + ((x1 - x0 - cw) * c) / (cols - 1) + (r % 2 ? (x1 - x0) / (cols * 2.4) : 0);
          var y = y0 + ((y1 - y0) * r) / Math.max(1, rows - 1);
          nodes.push({ x: Math.min(x, w - cw - 8), y: y, w: cw, h: ch, phase: (r * 7 + c * 3) % 11 });
        }
      }
      // Her satır soldan sağa bir zincir; satırın son kartından sonraki satırın ilk kartına çapraz bağ (2026-11-29:
      // kullanıcı eski çapraz görünümü istedi). Işık okuma sırasıyla hep ileri gider: satır boyunca, sonra çapraz aşağı
      // (eski sürümde çapraz bağ sondan bir önceki karttan çiziliyordu, ışık geri sıçrıyordu).
      for (var r2 = 0; r2 < rows; r2++) {
        for (var c2 = 0; c2 < cols - 1; c2++) edges.push({ a: r2 * cols + c2, b: r2 * cols + c2 + 1, v: false });
        if (r2 < rows - 1) edges.push({ a: r2 * cols + cols - 1, b: (r2 + 1) * cols, v: true });
      }
    }

    function pos(n, t) {
      return { x: n.x + Math.sin(t * 0.00035 + n.phase) * 5, y: n.y + Math.cos(t * 0.0003 + n.phase * 1.3) * 4 };
    }
    // Sol taraf (metin) soluk, sağ taraf belirgin
    function alphaAt(x) {
      // Kısa başlıkta kartlar metnin yanında: soldan hafifçe belirir
      if (low) return nodes.length ? 0.75 * Math.max(0.2, Math.min(1, (x - nodes[0].x + 40) / 160)) : 0;
      // Telefonda kartlar metnin arkasında kalır: çok soluk
      return w < 768 ? 0.16 : Math.max(0.08, Math.min(1, (x - w * 0.3) / (w * 0.35)));
    }

    // Bağlantının uçları ve kontrol noktaları (akış yönünde: a → b)
    function curve(e, t) {
      var A = nodes[e.a], B = nodes[e.b], a = pos(A, t), b = pos(B, t);
      if (e.v) {
        // Satırdan satıra: satır sonundaki kartın altından sonraki satırın ilk kartının üstüne düz çapraz çizgi
        var sx = a.x + A.w / 2, sy = a.y + A.h, ex = b.x + B.w / 2, ey = b.y;
        return [sx, sy, sx + (ex - sx) / 3, sy + (ey - sy) / 3, sx + ((ex - sx) * 2) / 3, sy + ((ey - sy) * 2) / 3, ex, ey];
      }
      // Aynı satır: soldakinin sağından sağdakinin soluna; ters akışta uçlar yer değiştirir
      var ltr = a.x < b.x;
      var L = ltr ? a : b, R = ltr ? b : a, Ln = ltr ? A : B, Rn = ltr ? B : A;
      var lx = L.x + Ln.w, ly = L.y + Ln.h / 2, rx = R.x, ry = R.y + Rn.h / 2, mx = (lx + rx) / 2;
      return ltr ? [lx, ly, mx, ly, mx, ry, rx, ry] : [rx, ry, mx, ry, mx, ly, lx, ly];
    }
    function at(c, p) {
      var q = 1 - p;
      return {
        x: q * q * q * c[0] + 3 * q * q * p * c[2] + 3 * q * p * p * c[4] + p * p * p * c[6],
        y: q * q * q * c[1] + 3 * q * q * p * c[3] + 3 * q * p * p * c[5] + p * p * p * c[7],
      };
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      var cycle = 9000, k = (t % cycle) / cycle; // ışığın zincirdeki ilerleyişi
      var doneUntil = k * edges.length;
      var active = Math.floor(doneUntil);
      // Bağlantılar
      edges.forEach(function (e, idx) {
        var c = curve(e, t);
        var done = idx < active;
        ctx.globalAlpha = alphaAt((c[0] + c[6]) / 2) * (done ? 0.75 : 0.4);
        ctx.strokeStyle = "rgba(" + (done ? GREEN : BLUE) + ",1)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash(done ? [] : [5, 5]);
        ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]); ctx.stroke();
        // Işık: şu an ilerlediği bağlantı
        if (idx === active) {
          var pt = at(c, doneUntil - idx);
          ctx.setLineDash([]);
          ctx.globalAlpha = alphaAt(pt.x);
          var g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 14);
          g.addColorStop(0, "rgba(" + BLUE + ",0.9)"); g.addColorStop(1, "rgba(" + BLUE + ",0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pt.x, pt.y, 14, 0, Math.PI * 2); ctx.fill();
        }
      });
      ctx.setLineDash([]);
      // Kartlar
      nodes.forEach(function (n, i) {
        var p = pos(n, t);
        // Yeşil: ışığın geçtiği kartlar (tamamlanan bağlantıların uçları ve ışığın şu an çıktığı kart)
        var reached = edges.some(function (e, idx) { return (idx < active && (e.a === i || e.b === i)) || (idx === active && e.a === i); });
        ctx.globalAlpha = alphaAt(p.x + n.w / 2);
        ctx.fillStyle = "rgba(26,29,36,0.92)";
        roundRect(p.x, p.y, n.w, n.h, 8); ctx.fill();
        ctx.strokeStyle = "rgba(248,249,251,0.12)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = "rgba(" + (reached ? GREEN : BLUE) + ",0.95)";
        roundRect(p.x, p.y, n.w, 5, 3); ctx.fill();
        ctx.fillStyle = "rgba(248,249,251,0.28)";
        roundRect(p.x + 12, p.y + n.h * 0.5, n.w * 0.55, 4, 2); ctx.fill();
        ctx.fillStyle = "rgba(248,249,251,0.14)";
        roundRect(p.x + 12, p.y + n.h * 0.5 + 8, n.w * 0.35, 4, 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    function roundRect(x, y, rw, rh, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + rw, y, x + rw, y + rh, r); ctx.arcTo(x + rw, y + rh, x, y + rh, r);
      ctx.arcTo(x, y + rh, x, y, r); ctx.arcTo(x, y, x + rw, y, r); ctx.closePath();
    }
    function frame(now) {
      if (!running) return;
      draw(now - t0);
      raf = requestAnimationFrame(frame);
    }
    function update() {
      var should = onScreen && !userPaused && !reduceMotion && !document.hidden;
      if (should && !running) { running = true; raf = requestAnimationFrame(frame); }
      if (!should && running) { running = false; cancelAnimationFrame(raf); }
      if (!running) draw(reduceMotion ? 5200 : performance.now() - t0);
    }
    layout();
    update();
    window.addEventListener("resize", function () { layout(); update(); });
    document.addEventListener("visibilitychange", update);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; update(); }).observe(canvas);
    }
    var btn = document.querySelector("[data-flow-toggle]");
    // Çizilecek kart yoksa (dar ekran) durdurma düğmesi de görünmez
    function syncBtn() { if (btn) btn.hidden = !nodes.length; }
    syncBtn();
    window.addEventListener("resize", syncBtn);
    if (btn) {
      btn.addEventListener("click", function () {
        userPaused = !userPaused;
        btn.setAttribute("aria-pressed", String(userPaused));
        btn.setAttribute("aria-label", userPaused ? "Play animation" : "Pause animation");
        update();
      });
    }
  }
  heroCanvas();

  // ---------- Fiyatlar ----------
  // build.mjs > config.prices (uygulamadaki src/lib/plan.ts ile aynı): taban fiyat dahil kişi sayısını kapsar
  var PRICES = TR.prices || {
    pro: { month: 29, year: 288, included: 1, seat: { month: 0, year: 0 } },
    team: { month: 79, year: 792, included: 3, seat: { month: 19, year: 190 } },
    agency: { month: 299, year: 2988, included: 15, seat: { month: 17, year: 170 } },
  };
  // Tam sayı fiyatlar küsuratsız ($2,988); yıllık fiyatlar 12'ye tam bölünür (24 / 66 / 249 $), kesirli çıkarsa iki basamakla
  function money(n) {
    return "$" + (n % 1 === 0 ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  }
  function setPeriod(p) {
    document.querySelectorAll("[data-period]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.period === p)); });
    ["pro", "team", "agency"].forEach(function (plan) {
      var price = PRICES[plan];
      var amount = document.querySelector('[data-amount="' + plan + '"]');
      var billed = document.querySelector('[data-billed="' + plan + '"]');
      var who = document.querySelector('[data-who="' + plan + '"]');
      if (!price || !amount || !billed) return;
      amount.textContent = money(p === "year" ? Math.round((price.year / 12) * 100) / 100 : price.month);
      billed.textContent = p === "year" ? "billed " + money(price.year) + " yearly, save 16%" : "billed monthly, cancel anytime";
      if (who) who.textContent = price.included + " people included, then " + money(price.seat.month) + " a month per extra person";
    });
  }
  document.querySelectorAll("[data-period]").forEach(function (b) { b.addEventListener("click", function () { setPeriod(b.dataset.period); }); });
  // "Or buy now, no trial": uygulama ?buy=<paket>&interval=<dönem> ile açılır, girişten sonra paket penceresi o paketle gelir
  // (uygulamada lib/buyIntent.ts; deneme sunulmaz). Dönem fiyat seçicisini izler.
  function buyLinks() {
    if (!TR.app) return;
    var on = document.querySelector('[data-period][aria-pressed="true"]');
    var interval = on ? on.dataset.period : "year";
    // data-plan: paket kartındaki deneme düğmesi; seçilen paket ve dönem uygulamaya taşınır, kayıttan sonra kart ekranı açılır
    document.querySelectorAll("[data-buy], [data-plan]").forEach(function (a) {
      var ref = window.__vpRef(), trial = a.getAttribute("data-plan");
      a.href = TR.app + (TR.app.indexOf("?") < 0 ? "?" : "&") + "buy=" + (trial || a.getAttribute("data-buy")) + "&interval=" + interval + (trial ? "&trial=1" : "") + (ref ? "&ref=" + ref : "") + (window.__vpChannel ? "&c=" + window.__vpChannel : "");
    });
  }
  document.querySelectorAll("[data-period]").forEach(function (b) { b.addEventListener("click", buyLinks); });
  buyLinks();
  if (document.querySelector("[data-period]")) setPeriod("year");

  // ---------- Bekleme listesi (email.sql > waitlist_join) ----------
  var ready = typeof TR.url === "string" && TR.url.indexOf("https://") === 0;
  function rpc(fn, body) {
    return fetch(TR.url + "/rest/v1/rpc/" + fn, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: TR.key, Authorization: "Bearer " + TR.key },
      body: JSON.stringify(body || {}),
    });
  }
  // Bekleme listesi: lansman öncesi "haber ver" (her sayfanın sonu)
  document.querySelectorAll("[data-join]").forEach(function (form) {
    var note = form.parentElement.querySelector(".form-note");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = form.email.value.trim();
      note.className = "form-note";
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        note.classList.add("err");
        note.textContent = "Please enter a valid email address.";
        form.email.focus();
        return;
      }
      var params = new URLSearchParams(location.search);
      var source = (params.get("ref") || params.get("utm_source") || form.getAttribute("data-source") || "site").slice(0, 40);
      var country = (navigator.language.split("-")[1] || "").slice(0, 2) || null;
      var button = form.querySelector("button");
      button.disabled = true;
      (ready ? rpc("waitlist_join", { p_email: email, p_source: source, p_country: country }) : Promise.reject())
        .then(function (r) { return r.ok ? r.json() : false; })
        .then(function (ok) {
          if (ok !== true) throw new Error("rejected");
          note.classList.add("ok");
          note.textContent = form.getAttribute("data-ok") || "You're on the list. We'll email you when VanePath opens.";
          form.reset();
          if (window.__vpStat) window.__vpStat("waitlist", form);
        })
        .catch(function () {
          note.classList.add("err");
          note.textContent = "Something went wrong. Please try again in a moment.";
        })
        .then(function () { button.disabled = false; });
    });
  });

  // ---------- Site analizi (supabase/analytics.sql > site_hit; yönetici paneli > Site) ----------
  // Çerezsiz: cihaza kimlik yazılmaz, sunucu günlük değişen bir özetle sayar. Sayfa, süre, kaydırma, basılan düğme ve açılan
  // soru gider; yazılan metin ve e-posta gitmez. GPC açıksa ve yöneticinin kendi cihazında (gizli panel adresi açılmış) ölçülmez.
  (function () {
    var SKIP = "vanepath-nostats", off = false;
    // Yönetici panelinin gizli adresi: bulunamayan sayfada yol özeti tutarsa uygulamaya geçilir. Anahtar koda yazılmaz (yalnızca
    // özeti; lib/adminLink.ts ile aynı) ve bu biçimdeki yol ölçüme hiç gönderilmez.
    var PANEL_HASH = "7f63cd4593cf1f8beb23d0166e11ec72d83511c68cbdd8d3f6eb675c2a0b6e28", key = (location.pathname.match(/^\/([a-z0-9]{24})\/?$/) || [])[1];
    if (key) {
      if (window.crypto && crypto.subtle) crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)).then(function (b) {
        var hex = Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
        if (hex !== PANEL_HASH) return;
        try { localStorage.setItem(SKIP, "1"); } catch (e) { /* depolama kapalı */ }
        location.replace(TR.app + (TR.app.indexOf("?") < 0 ? "?" : "&") + "yp=" + key);
      });
      return;
    }
    try {
      off = !!localStorage.getItem(SKIP);
    } catch (e) { /* depolama kapalı */ }
    if (off || !ready || navigator.globalPrivacyControl || !/^(www\.)?vanepath\.com$/.test(location.hostname) || !(window.crypto && crypto.getRandomValues)) return;
    function uuid() {
      var b = crypto.getRandomValues(new Uint8Array(16));
      b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
      var h = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
    }
    function hit(p) {
      fetch(TR.url + "/rest/v1/rpc/site_hit", {
        method: "POST", keepalive: true,
        headers: { "Content-Type": "application/json", apikey: TR.key, Authorization: "Bearer " + TR.key },
        body: JSON.stringify({ p: p }),
      }).catch(function () { /* sayaç kaçarsa sayfa etkilenmez */ });
    }
    var id, since, secs, depth, beats = 0;
    function start() {
      var q = new URLSearchParams(location.search), ref = "";
      try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) { /* geçersiz adres */ }
      beats = 0;
      id = uuid(); since = document.hidden ? 0 : Date.now(); secs = 0; depth = 0;
      scrolled();
      hit({ t: "view", v: id, path: location.pathname, ref: ref, us: q.get("utm_source") || "", um: q.get("utm_medium") || "", uc: q.get("utm_campaign") || "", c: window.__vpChannel || "", lang: navigator.language });
    }
    function scrolled() {
      var h = document.documentElement.scrollHeight || 1;
      depth = Math.max(depth, Math.min(100, Math.round(((window.scrollY + window.innerHeight) / h) * 100)));
    }
    function leave() {
      if (since) secs += (Date.now() - since) / 1000;
      since = 0;
      // Kapanışta başlıklı istek yetişmez: düz metin gönderilir (analytics.sql > site_beacon)
      navigator.sendBeacon(TR.url + "/rest/v1/rpc/site_beacon?apikey=" + encodeURIComponent(TR.key), JSON.stringify({ t: "leave", v: id, s: Math.round(secs), d: depth }));
    }
    start();
    // Kapanış kaydı her tarayıcıda yetişmez: süre sayfa açıkken de gönderilir (3, 10, 20, 30 sn, sonra 30 sn'de bir, en çok 10 dk)
    
    setInterval(function () {
      if (!since) return;
      beats++;
      var now = secs + (Date.now() - since) / 1000;
      if (now > 600 || !(beats === 3 || beats === 10 || beats === 20 || beats % 30 === 0)) return;
      hit({ t: "leave", v: id, s: Math.round(now), d: depth });
    }, 1000);
    window.addEventListener("scroll", scrolled, { passive: true });
    document.addEventListener("visibilitychange", function () { if (document.hidden) leave(); else since = Date.now(); });
    window.addEventListener("pagehide", function () { if (since) leave(); });
    // Geri tuşuyla saklanan sayfadan dönüş yeni görüntüleme sayılır
    window.addEventListener("pageshow", function (e) { if (e.persisted) start(); });
    function place(el) {
      if (el.closest("header")) return "üst menü";
      if (el.closest("footer")) return "alt bilgi";
      var s = el.closest("section");
      var t = s && s.querySelector("h1, h2");
      return (s && s.id) || (t ? t.textContent.trim().replace(/\s+/g, " ").slice(0, 40) : "");
    }
    window.__vpStat = function (name, el) { hit({ t: "click", v: id, n: name, w: el ? place(el) : "" }); };
    document.addEventListener("click", function (e) {
      var el = e.target.closest && e.target.closest("a, button, summary");
      if (!el) return;
      var text = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60), name = "";
      if (el.hasAttribute("data-buy")) name = "buy:" + el.getAttribute("data-buy");
      else if (el.hasAttribute("data-demo")) name = "demo" + (el.getAttribute("data-demo") ? ":" + el.getAttribute("data-demo") : "");
      else if (el.hasAttribute("data-download")) name = "download";
      else if (el.hasAttribute("data-soon")) name = "notify";
      else if (el.hasAttribute("data-app")) name = /^(sign in|open)/i.test(text) ? "signin" : "trial" + (el.hasAttribute("data-plan") ? ":" + el.getAttribute("data-plan") : "");
      else if (el.hasAttribute("data-period")) name = "period:" + el.getAttribute("data-period");
      else if (el.tagName === "SUMMARY") { if (el.parentElement && !el.parentElement.open) name = "faq:" + text; }
      else if (el.classList.contains("btn")) name = "btn:" + text;
      else if (el.tagName === "A" && el.hostname && el.hostname !== location.hostname && /^https?:/.test(el.href)) name = "out:" + el.hostname;
      else if (/^mailto:/.test(el.href || "")) name = "mail";
      if (name) window.__vpStat(name, el);
    }, true);
  })();
})();
