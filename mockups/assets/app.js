/* micro-cursos mockups — utilitários partilhados (progresso, glossário, estados).
   Script clássico: funciona via file:// sem servidor. */
(function () {
  "use strict";
  var COURSE = window.MC_COURSE;
  var GLOSSARY = window.MC_GLOSSARY || [];
  var KEY = "micro-cursos:" + COURSE.slug + ":progress";

  /* ---------- Estado do mockup (?estado=...) ---------- */
  var params = new URLSearchParams(location.search);
  var state = params.get("estado") || "real";

  function setState(next) {
    state = next;
    var url = new URL(location.href);
    if (next === "real") url.searchParams.delete("estado"); else url.searchParams.set("estado", next);
    try { history.replaceState(null, "", url.toString()); } catch (e) { /* file:// em alguns browsers */ }
    applyStateClass();
    document.dispatchEvent(new CustomEvent("mc:state", { detail: next }));
  }
  function applyStateClass() {
    var b = document.body;
    b.classList.toggle("state-first", state === "primeira-visita");
    b.classList.toggle("state-demo", state === "progresso-demo");
    b.classList.toggle("state-error", state === "erro-diagrama");
    document.querySelectorAll(".states button[data-state]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.state === state));
    });
  }

  /* ---------- Progresso ----------
     Estado "real": localStorage. Se o localStorage falhar (modo privado, bloqueado, quota),
     ou nos estados de demonstração, o progresso vive só em memória durante esta sessão.
     write()/toggle() dizem sempre se o progresso ficou mesmo guardado no browser. */
  var empty = function () { return { completed: [], lastVisited: null, updatedAt: null }; };
  var clone = function (p) { return { completed: p.completed.slice(), lastVisited: p.lastVisited, updatedAt: p.updatedAt }; };
  var memory = {}; // estado -> progresso só desta sessão
  function baseRead() {
    if (state === "primeira-visita") return empty();
    if (state === "progresso-demo") return { completed: [1, 2, 3], lastVisited: 4, updatedAt: null };
    try {
      if (forceNoStorage) return empty();
      var raw = localStorage.getItem(KEY);
      if (!raw) return empty();
      var p = JSON.parse(raw);
      return { completed: Array.isArray(p.completed) ? p.completed.filter(function (n) { return typeof n === "number"; }) : [], lastVisited: p.lastVisited || null, updatedAt: p.updatedAt || null };
    } catch (e) { return empty(); }
  }
  var progress = {
    read: function () { return memory[state] ? clone(memory[state]) : baseRead(); },
    /* Devolve true se ficou guardado no localStorage; false se ficou só em memória. */
    write: function (p) {
      p.updatedAt = new Date().toISOString();
      if (state === "real" && !forceNoStorage) {
        try { localStorage.setItem(KEY, JSON.stringify(p)); delete memory[state]; return true; }
        catch (e) { /* cai para memória */ }
      }
      memory[state] = clone(p);
      return false;
    },
    toggle: function (n, done) {
      var p = this.read();
      var set = p.completed.filter(function (x) { return x !== n; });
      if (done) set.push(n);
      p.completed = set.sort(function (a, b) { return a - b; });
      var persisted = this.write(p);
      return { progress: p, persisted: persisted };
    },
    visit: function (n) { var p = this.read(); p.lastVisited = n; return this.write(p); },
    /* true quando, neste estado, o progresso pode ser guardado no browser */
    canPersist: function () {
      if (state !== "real" || forceNoStorage) return false;
      try { var k = KEY + ":probe"; localStorage.setItem(k, "1"); localStorage.removeItem(k); return true; } catch (e) { return false; }
    }
  };
  // ?sem-storage=1 simula um browser sem localStorage (para testes)
  var forceNoStorage = params.get("sem-storage") === "1";

  /* ---------- Formatação pt-PT ---------- */
  function fmt(n, digits) {
    return n.toLocaleString("pt-PT", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  /* ---------- Toast ---------- */
  var toastEl, toastT;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  /* ---------- Glossário ---------- */
  function norm(s) { return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, ""); }
  var ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  var drawer, list, input, countEl, lastFocus;
  function buildGlossary() {
    var scrim = document.createElement("div");
    scrim.className = "scrim"; scrim.addEventListener("click", closeGlossary);
    drawer = document.createElement("aside");
    drawer.className = "drawer"; drawer.id = "glossario";
    drawer.setAttribute("role", "dialog"); drawer.setAttribute("aria-modal", "true"); drawer.setAttribute("aria-labelledby", "gl-title");
    drawer.innerHTML =
      '<div class="drawer-head"><div class="row"><div><div class="eyebrow">PT · EN</div><h2 id="gl-title">Glossário</h2></div>' +
      '<button class="icon-btn" type="button" data-close aria-label="Fechar glossário">' + ICON_CLOSE + '</button></div>' +
      '<div class="search">' + ICON_SEARCH + '<label class="sr-only" for="gl-q">Pesquisar no glossário</label>' +
      '<input id="gl-q" type="search" placeholder="Pesquisa em português ou inglês…" autocomplete="off"></div>' +
      '<div class="gl-count" aria-live="polite"></div></div><ul class="gl-list"></ul>';
    document.body.appendChild(scrim); document.body.appendChild(drawer);
    list = drawer.querySelector(".gl-list"); input = drawer.querySelector("input"); countEl = drawer.querySelector(".gl-count");
    drawer.querySelector("[data-close]").addEventListener("click", closeGlossary);
    input.addEventListener("input", function () { renderGlossary(input.value); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("glossary-open")) closeGlossary();
      if (e.key === "Tab" && document.body.classList.contains("glossary-open")) trapFocus(e);
    });
    renderGlossary("");
  }
  function trapFocus(e) {
    var f = drawer.querySelectorAll("button, input, a[href]");
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function renderGlossary(q) {
    var nq = norm(q.trim());
    var items = GLOSSARY.filter(function (t) {
      return !nq || norm(t.en).indexOf(nq) > -1 || norm(t.pt).indexOf(nq) > -1 || norm(t.def).indexOf(nq) > -1;
    }).sort(function (a, b) { return a.en.localeCompare(b.en); });
    countEl.textContent = items.length === 1 ? (nq ? "1 termo encontrado" : "1 termo no glossário") : items.length + " termos" + (nq ? " encontrados" : " no glossário");
    if (!items.length) { list.innerHTML = '<li class="gl-empty">Nenhum termo encontrado para “' + escapeHtml(q) + '”.<br>Tenta o termo em inglês ou em português.</li>'; return; }
    list.innerHTML = items.map(function (t) {
      var e = escapeHtml;
      return '<li class="gl-item" id="gl-' + e(t.id) + '"><div class="gl-terms"><span class="gl-en">' + e(t.en) + '</span>' +
        (t.pt !== t.en ? '<span class="gl-pt">' + e(t.pt) + '</span>' : "") +
        (t.unit ? '<span class="gl-unit">' + e(t.unit) + '</span>' : "") + '</div>' +
        '<p class="gl-def">' + e(t.def) + '</p><div class="gl-lesson">Introduzido na Lição ' + e(t.lesson) + '</div></li>';
    }).join("");
  }
  /* Todo o texto vindo dos dados do curso/glossário passa por aqui antes de ir para innerHTML. */
  function escapeHtml(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function openGlossary(termId) {
    lastFocus = document.activeElement;
    input.value = ""; renderGlossary("");
    document.body.classList.add("glossary-open");
    setTimeout(function () {
      if (termId) {
        var el = document.getElementById("gl-" + termId);
        if (el) { el.scrollIntoView({ block: "center" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
        drawer.querySelector("[data-close]").focus();
      } else input.focus();
    }, 60);
  }
  function closeGlossary() {
    document.body.classList.remove("glossary-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- Estilo visual (opções A/B/C para revisão) ---------- */
  var LOOKS = { a: "A · Manual", b: "B · Livro", c: "C · Datasheet" };
  function setLook(l) {
    document.documentElement.dataset.look = l;
    try { localStorage.setItem("micro-cursos:look", l); } catch (e) {}
    var url = new URL(location.href); url.searchParams.delete("estilo");
    try { history.replaceState(null, "", url.toString()); } catch (e) {}
    syncLook();
  }
  function syncLook() {
    var cur = document.documentElement.dataset.look;
    document.querySelectorAll(".states button[data-look]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.look === cur)); });
  }
  function buildLookSwitcher() {
    var bar = document.querySelector(".states");
    if (!bar) return;
    var html = '<span class="sep" aria-hidden="true"></span><span class="states-label">Estilo:</span>';
    Object.keys(LOOKS).forEach(function (k) { html += '<button type="button" data-look="' + k + '" title="Estilo ' + LOOKS[k] + '">' + LOOKS[k] + '</button>'; });
    if (!/estilos\.html$/.test(location.pathname)) html += '<a href="estilos.html" style="padding:6px 10px;white-space:nowrap">Comparar ↗</a>';
    bar.insertAdjacentHTML("beforeend", html);
    bar.querySelectorAll("button[data-look]").forEach(function (b) { b.addEventListener("click", function () { setLook(b.dataset.look); }); });
    syncLook();
  }

  /* ---------- Arranque ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    buildGlossary();
    applyStateClass();
    document.querySelectorAll(".states button[data-state]").forEach(function (btn) {
      btn.addEventListener("click", function () { setState(btn.dataset.state); });
    });
    buildLookSwitcher();
    if (window.self !== window.top) { var sb = document.querySelector(".states"); if (sb) sb.hidden = true; } // dentro do comparador
    document.querySelectorAll("[data-open-glossary]").forEach(function (b) {
      b.addEventListener("click", function () { openGlossary(); });
    });
    document.addEventListener("click", function (e) {
      var t = e.target.closest(".term[data-term]");
      if (t) { e.preventDefault(); openGlossary(t.dataset.term); }
    });
    // Tornar os termos acessíveis por teclado
    document.querySelectorAll(".term[data-term]").forEach(function (t) {
      if (t.tagName !== "BUTTON") { t.setAttribute("role", "button"); t.tabIndex = 0;
        t.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openGlossary(t.dataset.term); } }); }
      var g = GLOSSARY.find(function (x) { return x.id === t.dataset.term; });
      if (g) t.title = g.pt + " — abrir no glossário";
      else console.warn("Termo sem entrada no glossário:", t.dataset.term);
    });
  });

  window.MC = { escapeHtml: escapeHtml, course: COURSE, progress: progress, fmt: fmt, toast: toast, openGlossary: openGlossary, getState: function () { return state; }, setState: setState };
})();
