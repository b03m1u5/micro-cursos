/* Página de lição (mockup): monta o diagrama pelo id registado e gere o progresso. */
(function () {
  "use strict";
  var LESSON = 1;

  function mountDiagrams() {
    document.querySelectorAll("[data-diagram]").forEach(function (el) {
      var id = el.dataset.diagram;
      // No estado "erro-diagrama" simulamos um id não registado.
      var comp = window.MC.getState() === "erro-diagrama" ? null : (window.MC_DIAGRAMS || {})[id];
      if (!comp) { document.body.classList.add("state-error"); return; }
      try { el._instance = comp.mount(el, {}); }
      catch (err) { console.error("Falha ao montar o diagrama " + id, err); document.body.classList.add("state-error"); }
    });
  }

  function renderDone() {
    var done = window.MC.progress.read().completed.indexOf(LESSON) > -1;
    var b = document.getElementById("done-btn");
    b.setAttribute("aria-pressed", String(done));
    b.textContent = done ? "Concluída ✓" : "Marcar como concluída";
    document.getElementById("done-pill").hidden = !done;
  }

  document.addEventListener("DOMContentLoaded", function () {
    mountDiagrams();
    window.MC.progress.visit(LESSON);
    renderDone();
    document.getElementById("done-btn").addEventListener("click", function () {
      var done = this.getAttribute("aria-pressed") !== "true";
      window.MC.progress.toggle(LESSON, done);
      renderDone();
      window.MC.toast(done ? "Lição 1 marcada como concluída. O progresso fica guardado neste browser." : "Lição 1 marcada como por fazer.");
    });
    document.getElementById("next-btn").addEventListener("click", function (e) {
      e.preventDefault();
      window.MC.toast("Mockup: a Lição 2 chega na Fase 2 de desenvolvimento.");
    });
  });

  // Mudar de estado no seletor: o diagrama monta-se se ainda não estiver montado.
  document.addEventListener("mc:state", function (e) {
    if (e.detail !== "erro-diagrama") {
      document.body.classList.remove("state-error");
      var el = document.querySelector("[data-diagram]");
      if (el && !el._instance) mountDiagrams();
    }
  });
})();
