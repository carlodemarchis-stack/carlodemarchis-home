// Search panel behind the lens in the header. Loads cerca.json on first open and looks through
// photo titles and captions, stories, interview chapters, newspaper pages and the text pages.
// Case and accents are ignored; every word typed must start a word of the result ("gass" → Gassman).
(function () {
  var B = window.BASE || "/", btn = document.querySelector(".sbtn"); if (!btn) return;
  var D = null, box, inp, res, timer, opened = false;
  var GROUPS = [["photos", "Fotografie"], ["stories", "Storie"], ["chapters", "Nell'intervista"],
                ["news", "Sul giornale"], ["pages", "Pagine"]];
  var HINTS = ["Gassman", "Teatro Nuovo", "Palio", "Mole", "Agnelli", "Novelli", "Langhe"];

  function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); }

  function prep() {
    GROUPS.forEach(function (g) {
      D[g[0]].forEach(function (r) {
        r._a = " " + norm(r.a) + " ";
        r._h = " " + norm([r.a, r.c, r.s, r.m, r.y].join(" ")) + " ";
      });
    });
  }
  function score(r, toks) {
    var n = 0;
    for (var i = 0; i < toks.length; i++) {
      var t = " " + toks[i];
      if (r._h.indexOf(t) < 0) return 0;
      n += r._a.indexOf(t) >= 0 ? 3 : 1;
      if (r._h.indexOf(t + " ") >= 0) n += 1;  // whole word
    }
    return n;
  }
  // mark the typed words in a piece of text (accent-insensitive: compare on a normalised copy)
  function hl(text, toks) {
    text = String(text || ""); if (!toks.length) return esc(text);
    var low = text.split("").map(function (c) { return (c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase() || c)[0]; }).join("");
    var on = new Array(text.length + 1).join("0").split("");
    toks.forEach(function (t) {
      var re = new RegExp("(^|[^a-z0-9])(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "g"), m;
      while ((m = re.exec(low))) { for (var k = m.index + m[1].length; k < m.index + m[0].length; k++) on[k] = "1"; }
    });
    var out = "", open = false;
    for (var i = 0; i < text.length; i++) {
      if (on[i] === "1" && !open) { out += "<mark>"; open = true; }
      if (on[i] !== "1" && open) { out += "</mark>"; open = false; }
      out += esc(text[i]);
    }
    return out + (open ? "</mark>" : "");
  }
  // a window of a long text around the first match
  function snip(text, toks, len) {
    text = String(text || ""); if (text.length <= len) return text;
    var low = norm(text), at = 0;
    for (var i = 0; i < toks.length; i++) { var k = low.indexOf(toks[i]); if (k >= 0) { at = k; break; } }
    var a = Math.max(0, Math.min(at - len / 3, text.length - len)), part = text.slice(a, a + len);
    if (a > 0) {  // start at a sentence if one begins before the match, else after the cut word
      var dot = part.search(/[.;:!?»]\s+\S/);
      part = "…" + (dot >= 0 && dot < at - a ? part.slice(dot + 1).replace(/^\s+/, "") : part.replace(/^\S*\s/, ""));
    }
    if (a + len < text.length) part = part.replace(/\s\S*$/, "") + "…";
    return part;
  }

  function render(q) {
    var toks = norm(q).split(" ").filter(Boolean);
    if (!toks.length) {
      res.innerHTML = '<p class="shint">Nomi, luoghi, anni, nelle didascalie di Piero e in tutto il sito. Per esempio: ' +
        HINTS.map(function (h) { return '<button type="button">' + h + "</button>"; }).join(" ") + "</p>";
      return;
    }
    var html = "", total = 0;
    GROUPS.forEach(function (g) {
      var hits = [];
      D[g[0]].forEach(function (r) { var s = score(r, toks); if (s) hits.push([s, r]); });
      if (!hits.length) return;
      hits.sort(function (x, y) { return y[0] - x[0]; });
      total += hits.length;
      html += '<section class="sgrp"><h2>' + g[1] + " <span>" + hits.length + "</span></h2>";
      if (g[0] === "photos") {
        html += '<div class="sph">' + hits.slice(0, 60).map(function (h) {
          var r = h[1];
          return '<a href="' + esc(r.u) + '"><img src="' + esc(r.i) + '" width="' + r.w + '" height="' + r.h + '" loading="lazy" alt="">' +
            "<b>" + hl(r.a, toks) + "</b>" + (r.y ? '<span class="y">' + r.y + "</span>" : "") +
            (r.c ? "<small>" + hl(snip(r.c, toks, 110), toks) + "</small>" : "") + "</a>";
        }).join("") + "</div>";
        if (hits.length > 60) html += '<p class="smore">Le prime 60 di ' + hits.length + ": aggiungi una parola per restringere.</p>";
      } else {
        var ext = g[0] === "news";
        html += '<ul class="slist">' + hits.slice(0, 30).map(function (h) {
          var r = h[1];
          return '<li><a href="' + esc(r.u) + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ">" +
            "<b>" + hl(r.a, toks) + (ext ? " ↗" : "") + "</b><span>" + esc(r.m) + "</span>" +
            (r.c ? "<small>" + hl(snip(r.c, toks, 180), toks) + "</small>" : "") + "</a></li>";
        }).join("") + "</ul>";
      }
      html += "</section>";
    });
    res.innerHTML = total ? html : '<p class="shint">Nessun risultato per «' + esc(q) + "».</p>";
  }

  function build() {
    box = document.createElement("div"); box.className = "srch"; box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Cerca");
    box.innerHTML = '<div class="sbar"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
      '<input type="search" placeholder="Cerca nell\'archivio" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="Cerca nell\'archivio">' +
      '<button type="button" class="sx" aria-label="Chiudi">✕</button></div><div class="sres"><p class="shint">Carico…</p></div>';
    document.body.appendChild(box);
    inp = box.querySelector("input"); res = box.querySelector(".sres");
    box.querySelector(".sx").onclick = function () { close(); };
    inp.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { if (D) render(inp.value); }, 80); });
    res.addEventListener("click", function (ev) {
      var hint = ev.target.closest(".shint button");
      if (hint) { inp.value = hint.textContent; render(inp.value); inp.focus(); return; }
      var a = ev.target.closest("a"); if (!a || a.target) return;
      // a picture on this same page: just change the hash, viewer.js opens it
      if (a.pathname === location.pathname && a.hash) { ev.preventDefault(); close(true); location.hash = a.hash; }
      else close(true);
    });
  }
  function open() {
    if (!box) build();
    box.classList.add("on"); document.documentElement.style.overflow = "hidden";
    if (!opened) { history.pushState({srch: 1}, ""); opened = true; }  // phone back button closes the panel
    inp.focus(); inp.select();
    if (D) { render(inp.value); return; }
    fetch(B + "cerca.json?v=" + (window.SV || "")).then(function (r) { return r.json(); }).then(function (j) {
      D = j; prep(); render(inp.value);
    }).catch(function () { res.innerHTML = '<p class="shint">Ricerca non disponibile in questo momento.</p>'; });
  }
  function close(leaving) {
    if (!box || !box.classList.contains("on")) return;
    box.classList.remove("on"); document.documentElement.style.overflow = "";
    if (opened) { opened = false; if (leaving !== "pop" && leaving !== true) history.back(); }
  }
  btn.onclick = open;
  window.addEventListener("popstate", function () { if (opened) close("pop"); });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && box && box.classList.contains("on")) { ev.stopPropagation(); close(); return; }
    var t = ev.target.tagName;
    if (ev.key === "/" && t !== "INPUT" && t !== "TEXTAREA" && !ev.metaKey && !ev.ctrlKey &&
        !document.querySelector(".lb.on")) { ev.preventDefault(); open(); }
  }, true);
})();
