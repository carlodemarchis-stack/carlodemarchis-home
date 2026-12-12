// Full-screen viewer + archive filter. State lives in the hash (#f=<id>, #s=<story>) so a reload
// reopens the same picture and the same filter.
(function () {
  var L = window.PHOTOS || [], B = window.BASE || "/";
  var byId = {}; L.forEach(function (p, i) { byId[p.id] = i; });
  var filt = "", lb, im, cap, num, cur = -1;

  function list() { return filt ? L.filter(function (p) { return p.sl === filt; }) : L; }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); }
  function hash() {
    var h = [];
    if (filt) h.push("s=" + filt);
    if (cur >= 0) h.push("f=" + list()[cur].id);
    history.replaceState(null, "", h.length ? "#" + h.join("&") : location.pathname + location.search);
  }
  function build() {
    lb = document.createElement("div"); lb.className = "lb"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true");
    lb.innerHTML = '<div class="stage"><img alt=""></div><div class="cap"></div><span class="n"></span>' +
      '<button class="x" aria-label="Chiudi">✕</button><button class="pv" aria-label="Precedente">‹</button><button class="nx" aria-label="Successiva">›</button>';
    document.body.appendChild(lb);
    im = lb.querySelector("img"); cap = lb.querySelector(".cap"); num = lb.querySelector(".n");
    lb.querySelector(".x").onclick = close;
    lb.querySelector(".pv").onclick = function () { go(-1); };
    lb.querySelector(".nx").onclick = function () { go(1); };
    lb.querySelector(".stage").onclick = function (ev) { if (ev.target === this) close(); };
    var x0 = null;
    lb.addEventListener("touchstart", function (ev) { x0 = ev.touches[0].clientX; }, {passive: true});
    lb.addEventListener("touchend", function (ev) {
      if (x0 === null) return; var dx = ev.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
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
    cap.innerHTML = h; num.textContent = (cur + 1) + " / " + ls.length;
    lb.classList.add("on"); document.documentElement.style.overflow = "hidden";
    [1, -1].forEach(function (d) { var q = ls[(cur + d + ls.length) % ls.length]; if (q) new Image().src = q.f; });
    hash();
  }
  function go(d) { show(cur + d); }
  function close() {
    if (!lb) return; lb.classList.remove("on"); document.documentElement.style.overflow = "";
    var id = cur >= 0 ? list()[cur].id : null; cur = -1; hash();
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

  // restore from hash
  var q = {}; location.hash.slice(1).split("&").forEach(function (kv) { var p = kv.split("="); if (p[1]) q[p[0]] = decodeURIComponent(p[1]); });
  if (chips.length) applyFilter(q.s && L.some(function (p) { return p.sl === q.s; }) ? q.s : "");
  if (q.f && byId[q.f] !== undefined) openId(q.f);
})();
