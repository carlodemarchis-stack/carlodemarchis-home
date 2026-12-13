// Full-screen viewer + archive filter. State lives in the hash (#f=<id>, #s=<story>) so a reload
// reopens the same picture and the same filter.
(function () {
  var L = window.PHOTOS || [], B = window.BASE || "/";
  var byId = {}; L.forEach(function (p, i) { byId[p.id] = i; });
  var filt = "", lb, im, cap, num, cur = -1, pushed = false;

  function list() { return filt ? L.filter(function (p) { return p.sl === filt; }) : L; }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); }
  function url() {
    var h = [];
    if (filt) h.push("s=" + filt);
    if (cur >= 0) h.push("f=" + list()[cur].id);
    return h.length ? "#" + h.join("&") : location.pathname + location.search;
  }
  function hash() { history.replaceState(null, "", url()); }
  function build() {
    lb = document.createElement("div"); lb.className = "lb"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true");
    lb.innerHTML = '<div class="stage"><img alt=""></div><div class="cap"></div><span class="n"></span>' +
      '<button class="x" aria-label="Chiudi">✕</button><button class="pv" aria-label="Precedente">‹</button><button class="nx" aria-label="Successiva">›</button>';
    document.body.appendChild(lb);
    im = lb.querySelector("img"); cap = lb.querySelector(".cap"); num = lb.querySelector(".n");
    lb.querySelector(".x").onclick = function () { close(); };
    lb.querySelector(".pv").onclick = function () { go(-1); };
    lb.querySelector(".nx").onclick = function () { go(1); };
    lb.querySelector(".stage").onclick = function (ev) { if (ev.target === this) close(); };
    // swipe left/right to move, down to close; ignored while pinch-zoomed so a zoomed page can be panned
    var x0 = null, y0 = 0;
    lb.addEventListener("touchstart", function (ev) {
      var zoomed = window.visualViewport && visualViewport.scale > 1.05;
      x0 = ev.touches.length === 1 && !zoomed ? ev.touches[0].clientX : null; y0 = ev.touches[0].clientY;
    }, {passive: true});
    lb.addEventListener("touchend", function (ev) {
      if (x0 === null) return;
      var dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) close();
    });
  }
  function show(i) {
    var ls = list(); if (!ls.length) return;
    cur = (i + ls.length) % ls.length; var p = ls[cur];
    if (!lb) build();
    im.src = p.t; im.src = p.f; im.alt = p.title;
    var h = "<b>" + esc(p.title) + "</b>" + (p.y ? ' <span class="y">' + p.y + "</span>" : "");
    if (p.cap && p.cap !== p.title) h += "<br>" + esc(p.cap);
    if (p.sl && location.pathname.indexOf("/storie/" + p.sl + "/") < 0)
      h += ' <span class="st">· <a href="' + B + "storie/" + p.sl + '/">' + esc(p.st) + "</a></span>";
    if (p.g && p.g.length) h += '<br><span class="gl">Sul giornale: ' + p.g.map(function (x) {
      return '<a href="' + esc(x.u) + '" target="_blank" rel="noopener">' + esc(x.l) + " ↗</a>"; }).join(" · ") + "</span>";
    if (p.x) h += '<br><span class="gl">' + esc(p.x.l) + ': <a href="' + esc(p.x.u) + '" target="_blank" rel="noopener">scheda ↗</a></span>';
    cap.innerHTML = h; num.textContent = (cur + 1) + " / " + ls.length;
    var wasOpen = lb.classList.contains("on");
    lb.classList.add("on"); document.documentElement.style.overflow = "hidden";
    [1, -1].forEach(function (d) { var q = ls[(cur + d + ls.length) % ls.length]; if (q) new Image().src = q.f; });
    // opening adds a history entry, so the phone's back button closes the viewer instead of leaving the page
    if (!wasOpen && !restoring) { history.pushState({lb: 1}, "", url()); pushed = true; } else hash();
  }
  function go(d) { show(cur + d); }
  function close(fromHistory) {
    if (!lb || !lb.classList.contains("on")) return;
    if (pushed && fromHistory !== true) { history.back(); return; }  // popstate comes back here
    pushed = false; lb.classList.remove("on"); document.documentElement.style.overflow = "";
    var id = cur >= 0 ? list()[cur].id : null; cur = -1; if (fromHistory !== true) hash();
    var el = id && document.querySelector('[data-id="' + id + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({block: "center"});
  }
  function openId(id) { var ls = list(); for (var i = 0; i < ls.length; i++) if (ls[i].id === id) return show(i); }

  document.addEventListener("click", function (ev) {
    var a = ev.target.closest("[data-id]"); if (!a || (lb && lb.contains(a))) return;
    if (ev.metaKey || ev.ctrlKey) return; ev.preventDefault(); openId(a.getAttribute("data-id"));
  });
  document.addEventListener("keydown", function (ev) {
    if (!lb || !lb.classList.contains("on")) return;
    if (ev.key === "Escape") close(); else if (ev.key === "ArrowRight") go(1); else if (ev.key === "ArrowLeft") go(-1);
  });

  // archive filter
  var chips = document.querySelectorAll(".filters button"), count = document.querySelector(".count");
  function applyFilter(s) {
    filt = s || "";
    chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c.getAttribute("data-s") === filt)); });
    var n = 0;
    document.querySelectorAll(".grid a[data-s]").forEach(function (a) {
      var on = !filt || a.getAttribute("data-s") === filt; a.hidden = !on; if (on) n++;
    });
    if (count) count.textContent = n + " fotografie";
  }
  chips.forEach(function (c) { c.onclick = function () { applyFilter(c.getAttribute("data-s")); hash(); }; });

  window.addEventListener("popstate", function () { if (lb && lb.classList.contains("on")) close(true); });
  // the search panel opens a picture of this same page by setting the hash
  window.addEventListener("hashchange", function () {
    var m = location.hash.match(/[#&]f=([^&]+)/); if (m && byId[m[1]] !== undefined) openId(decodeURIComponent(m[1]));
  });

  // restore from hash
  var q = {}; location.hash.slice(1).split("&").forEach(function (kv) { var p = kv.split("="); if (p[1]) q[p[0]] = decodeURIComponent(p[1]); });
  if (chips.length) applyFilter(q.s && L.some(function (p) { return p.sl === q.s; }) ? q.s : "");
  var restoring = true;
  if (q.f && byId[q.f] !== undefined) openId(q.f);
  restoring = false;
})();
