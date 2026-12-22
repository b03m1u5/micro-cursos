/* Contentor de um diagrama: carrega, monta e destrói o componente do curso.
   Se o id faltar, o módulo não carregar ou mount() falhar, mostra a descrição em texto
   e o resto da lição continua utilizável. */
import { html, render, richText } from "../core/html.js";
import { loadDiagram } from "../diagrams/registry.js";

const ICON_WARNING = html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>`;

export function mountDiagramHost(card, { course, lesson, block }) {
  let instance = null;
  let destroyed = false;

  async function start() {
    card.dataset.state = "loading";
    render(card, html`
      <div class="diagram-mount" data-diagram="${lesson.diagramId}"><p class="diagram-loading">A carregar o diagrama…</p></div>
      ${block.caption && html`<div class="diagram-caption">${richText(block.caption, course.glossary)}</div>`}`);
    const element = card.firstElementChild;
    try {
      const component = await loadDiagram(course, lesson);
      if (destroyed) return; // o utilizador já saiu da lição
      element.replaceChildren();
      instance = component.mount(element, {
        lang: course.lang,
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        audio: true,
      });
      card.dataset.state = "ready";
    } catch (error) {
      if (destroyed) return;
      // Falha tratada: o aluno vê a alternativa em texto; o detalhe técnico fica na consola.
      console.info(`Diagrama indisponível (${lesson.diagramId || "sem id"}):`, error);
      showFallback();
    }
  }

  function showFallback() {
    const { diagramId, diagramModule } = lesson;
    card.dataset.state = "fallback";
    render(card, html`
      <div class="diagram-fallback" role="note">
        <div class="fb-icon">${ICON_WARNING}</div>
        <h3>Não foi possível carregar o diagrama</h3>
        <p>${diagramId ? html`O componente <code>${diagramId}</code> não está disponível neste momento.` : "Esta lição não tem um diagrama registado."} O resto da lição funciona normalmente.</p>
        <div class="fb-alt"><b>O que o diagrama mostra:</b> ${richText(block.fallback, course.glossary)}</div>
        ${diagramId && diagramModule && html`<button class="btn" type="button" data-retry>Tentar outra vez</button>`}
      </div>`);
    card.querySelector("[data-retry]")?.addEventListener("click", start);
  }

  start();

  return {
    /* Pede ao diagrama que mostre um ponto. O valor só tem significado para o módulo do curso,
       que o recebe no evento "diagram:show" do seu elemento. Quem não o ouvir, ignora-o. */
    show(target) {
      card.querySelector("[data-diagram]")?.dispatchEvent(new CustomEvent("diagram:show", { detail: target }));
      card.scrollIntoView();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      try {
        instance?.destroy();
      } catch (error) {
        console.info(`Falha ao desmontar o diagrama ${lesson.diagramId}:`, error);
      }
      instance = null;
    },
  };
}
