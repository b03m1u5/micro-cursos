/* Índice do curso (mockup). */
(function () {
  "use strict";
  var C = window.MC.course;
  var phase1 = C.phases[0];
  var CHEV = '<svg class="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  var TICK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';

  function render() {
    var p = window.MC.progress.read();
    var done = p.completed.filter(function (n) { return n >= 1 && n <= 10; });
    var pct = Math.round(done.length / phase1.lessons.length * 100);

    document.getElementById("pg-done").textContent = done.length;
    document.getElementById("pg-pill").textContent = pct + "%";
    var bar = document.getElementById("pg-bar");
    bar.setAttribute("aria-valuenow", done.length);
    bar.firstElementChild.style.width = pct + "%";

    var cont = document.getElementById("pg-continue");
    // "Continuar": a última lição visitada se ainda não estiver concluída; senão, a primeira por fazer.
    var next = null;
    if (p.lastVisited && done.indexOf(p.lastVisited) === -1) next = p.lastVisited;
    else if (p.lastVisited || done.length) {
      var todo = phase1.lessons.filter(function (l) { return done.indexOf(l.n) === -1; })[0];
      next = todo ? todo.n : null;
    }
    if (next) {
      var l = phase1.lessons[next - 1];
      cont.textContent = "Continuar · Lição " + next + " →";
      cont.href = l.href || "#";
      cont.dataset.lesson = next;
    } else {
      cont.textContent = "Começar pela Lição 1 →";
      cont.href = "licao-01.html";
      delete cont.dataset.lesson;
    }

    var ol = document.getElementById("lessons");
    ol.innerHTML = phase1.lessons.map(function (l) {
      var isDone = done.indexOf(l.n) > -1;
      var isCurrent = !isDone && l.n === next;
      var cls = "lesson-row" + (isDone ? " done" : "") + (isCurrent ? " current" : "");
      var meta = (l.synth ? '<span class="pill synth">Síntese ' + l.synth + '</span>' : "") +
        '<span>' + l.min + ' min</span>';
      var status = isDone ? "concluída" : isCurrent ? "a seguir" : "por fazer";
      return '<li><a class="' + cls + '" href="' + (l.href || "#") + '" data-lesson="' + l.n + '" aria-label="Lição ' + l.n + ': ' + l.title + ' (' + status + ')">' +
        '<span class="check">' + (isDone ? TICK : l.n) + '</span>' +
        '<span><span class="l-title">' + (l.synth ? "Síntese " + l.synth + ": " : "") + l.title + '</span><span class="l-en">' + l.en + '</span></span>' +
        '<span class="l-meta">' + meta + '</span></a></li>';
    }).join("");
  }

  function renderSoon() {
    var n = 10;
    document.getElementById("soon").innerHTML = C.phases.slice(1).map(function (ph) {
      var items = ph.lessons.map(function (t) { n++; return '<li><b>' + n + '</b><span>' + t + '</span></li>'; }).join("");
      return '<details class="phase-soon"><summary><div><h3>Fase ' + ph.id + ' · ' + ph.title + '</h3><span class="l-en">' + ph.titleEn + ' · 10 lições</span></div>' +
        '<span style="display:flex;gap:10px;align-items:center"><span class="pill soon">Em breve</span>' + CHEV + '</span></summary>' +
        '<ol class="soon-list" aria-label="Lições da Fase ' + ph.id + ' (em breve)">' + items + '</ol></details>';
    }).join("");
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[data-lesson]");
    if (!a) return;
    var n = +a.dataset.lesson;
    var l = phase1.lessons[n - 1];
    if (!l.href) {
      e.preventDefault();
      window.MC.toast("Mockup: só a Lição 1 está construída. A Lição " + n + " chega na Fase 2 de desenvolvimento.");
    }
  });

  document.addEventListener("DOMContentLoaded", function () { renderSoon(); render(); });
  document.addEventListener("mc:state", render);
  window.addEventListener("pageshow", render);
})();
