/* Página de lição (mockup): monta o diagrama pelo id registado e gere o progresso. */
(function () {
  "use strict";
  var LESSON = 1;

  /* Monta cada [data-diagram] pelo id registado. No estado "erro-diagrama" simulamos
     um id não registado: o diagrama não é montado e aparece o fallback. */
  function mountDiagrams() {
    var failed = false;
    document.querySelectorAll("[data-diagram]").forEach(function (el) {
      if (el._instance) return; // já montado: nunca montar duas vezes
      var id = el.dataset.diagram;
      var comp = window.MC.getState() === "erro-diagrama" ? null : (window.MC_DIAGRAMS || {})[id];
      if (!comp) { failed = true; return; }
      try { el._instance = comp.mount(el, {}); }
      catch (err) { console.error("Falha ao montar o diagrama " + id, err); failed = true; }
    });
    document.body.classList.toggle("state-error", failed);
  }

  /* Desmonta tudo: termina a animação e o som e liberta os listeners. */
  function destroyDiagrams() {
    document.querySelectorAll("[data-diagram]").forEach(function (el) {
      if (el._instance) { el._instance.destroy(); el._instance = null; }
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
      var res = window.MC.progress.toggle(LESSON, done);
      renderDone();
      // A mensagem diz a verdade: guardado no browser, ou só nesta sessão.
      var where = res.persisted
        ? "O progresso fica guardado neste browser."
        : "Atenção: o progresso fica só nesta sessão e não é guardado no browser.";
      window.MC.toast((done ? "Lição 1 marcada como concluída. " : "Lição 1 marcada como por fazer. ") + where);
    });
    document.getElementById("next-btn").addEventListener("click", function (e) {
      e.preventDefault();
      window.MC.toast("Mockup: a Lição 2 chega na Fase 2 de desenvolvimento.");
    });
  });

  // Seletor de estados: entrar em "erro-diagrama" destrói o diagrama; voltar monta-o de novo.
  document.addEventListener("mc:state", function (e) {
    if (e.detail === "erro-diagrama") {
      destroyDiagrams();
      document.body.classList.add("state-error");
    } else {
      mountDiagrams();
    }
    renderDone();
  });

  window.MC_LESSON = { mountDiagrams: mountDiagrams, destroyDiagrams: destroyDiagrams };
})();
