/* Vista de lição: os 4 blocos pedagógicos, sempre pela mesma ordem, um mini-exercício opcional e o progresso.
   Os títulos e os textos dos blocos vêm todos do ficheiro da lição. */
import { html, keepUnits, paragraphs, render, richText, termButton } from "../core/html.js";
import { courseFile, isPublished } from "../core/data.js";
import { readExercise } from "../core/exercise.js";
import { CATALOG_HREF, courseHref, lessonHref } from "../core/router.js";
import { mountDiagramHost } from "./diagram-host.js";
import { showToast } from "./toast.js";

const BLOCKS = [
  { key: "mentalModel", content: mentalModel },
  { key: "applications", content: applications },
  { key: "diagram", content: diagram, wide: true },
  { key: "check", content: check },
];

function mentalModel(block, { course }) {
  const { glossary } = course;
  return html`
    ${paragraphs(block.analogy, glossary, "analogy")}
    <div class="keyterms">${block.terms.map(({ term: id, text }) => {
      const term = glossary.get(id);
      return html`
        <div class="keyterm">
          <div class="kt-name">${termButton(id, glossary)}${term?.unit && html`<small>${term.unit}</small>`}</div>
          <p>${richText(text, glossary)}</p>
        </div>`;
    })}</div>`;
}

function applications(block, { course }) {
  return html`<div class="links">${block.items.map((item) => html`
    <div class="link-card">
      ${item.icon && html`<div class="lc-icon"><img src="${courseFile(course.slug, item.icon)}" width="22" height="22" alt=""></div>`}
      <h3>${richText(item.title, course.glossary)}</h3>
      <p>${richText(item.text, course.glossary)}</p>
    </div>`)}</div>`;
}

function diagram(block, { course }) {
  return html`
    <div class="reading">${paragraphs(block.intro, course.glossary)}</div>
    <div class="diagram-card" data-diagram-card></div>`;
}

function check(block, { course }) {
  return html`
    <div class="scenario">
      <div class="eyebrow">Cenário</div>
      ${paragraphs(block.scenario, course.glossary, "q")}
      ${reveal("Ver resposta", block.answer, course.glossary)}
    </div>`;
}

const reveal = (label, texts, glossary) => html`
  <details class="answer">
    <summary>${label}</summary>
    <div class="a-body">${paragraphs(texts, glossary)}</div>
  </details>`;

/* Mini-exercício opcional, depois dos 4 blocos. Recebe o resultado de readExercise(), já validado. */
function exerciseSection(exercise, { course: { glossary } }) {
  const { title, minutes, intro, materials, safety, steps, answer } = exercise;
  return html`
    <section class="block-extra exercise reading" id="exercicio" aria-labelledby="exercicio-titulo">
      <div class="block-head">
        <span class="block-num" aria-hidden="true">+</span>
        <div><div class="eyebrow">Mini-exercício opcional${minutes !== null && ` · ${minutes}\u00a0min`}</div><h2 id="exercicio-titulo" tabindex="-1">${keepUnits(title)}</h2></div>
      </div>
      ${paragraphs(intro, glossary)}
      ${materials.length > 0 && html`
        <h3>Material</h3>
        <ul class="ex-materials">${materials.map((item) => html`<li>${richText(item, glossary)}</li>`)}</ul>`}
      ${safety !== "" && html`<p class="ex-safety">${richText(safety, glossary)}</p>`}
      <h3>Passos</h3>
      <ol class="ex-steps">${steps.map((step, i) => html`
        <li><div>
          ${step.title !== "" && html`<b>${keepUnits(step.title)}</b>`}${step.minutes !== null && html` <small>${step.minutes}\u00a0min</small>`}
          ${paragraphs(step.text, glossary)}
          ${step.show !== null && html`<button type="button" class="toggle" data-show="${step.show}" aria-label="Ver no diagrama: ${step.title || `passo ${i + 1}`}">Ver no diagrama</button>`}
        </div></li>`)}</ol>
      ${answer.length > 0 && reveal("Ver resultados esperados", answer, glossary)}
    </section>`;
}

function blockSection({ key, content, wide }, index, context) {
  const block = context.content.blocks[key];
  const number = index + 1;
  return html`
    <section class="block ${wide ? "diagram-wide" : "reading"}" id="bloco-${number}" aria-labelledby="bloco-${number}-titulo">
      <div class="block-head ${wide ? "reading" : ""}">
        <span class="block-num" aria-hidden="true">${number}</span>
        <div><div class="eyebrow">Bloco ${number}${key === "diagram" && " · Diagrama interativo"}</div><h2 id="bloco-${number}-titulo" tabindex="-1">${block.title}</h2></div>
      </div>
      ${content(block, context)}
    </section>`;
}

function nextLink(course, lesson) {
  const next = course.lessons.find((other) => other.number === lesson.number + 1);
  if (!next) return null;
  const label = (note) => html`<span><small>${note}</small>Lição ${next.number} · ${next.title}</span>`;
  return isPublished(next)
    ? html`<a class="btn primary nav-next" id="next-lesson" href="${lessonHref(course.slug, next.number)}">${label("Seguinte →")}</a>`
    : html`<div class="btn nav-next soon" id="next-lesson">${label("Seguinte · Em breve")}</div>`;
}

export function renderLesson(root, { course, lesson, content, store }) {
  const context = { course, content };
  const exercise = readExercise(content.exercise, `${course.slug}/${lesson.file}`);
  const blocks = BLOCKS.filter(({ key }) => content.blocks[key]);
  const phase = course.phases.find((candidate) => candidate.number === lesson.phase);
  const { number } = lesson;

  render(root, html`
    <article>
      <header class="lesson-head reading">
        <nav class="crumbs" aria-label="Localização"><a href="${CATALOG_HREF}">Cursos</a><span aria-hidden="true">/</span><a href="${courseHref(course.slug)}">${course.title}</a>${phase && html`<span aria-hidden="true">/</span><span>Fase ${phase.number} · ${phase.title}</span><span aria-hidden="true">/</span><span>Lição ${number} de ${phase.lessons.at(-1).number}</span>`}</nav>
        <h1 tabindex="-1">${keepUnits(lesson.title)}</h1>
        ${lesson.titleEn && html`<p class="lesson-en" lang="en">${lesson.titleEn}</p>`}
        <div class="meta-row">
          ${lesson.minutes > 0 && html`<span class="pill">≈ ${lesson.minutes} min</span>`}
          ${content.materials && html`<span class="pill">${content.materials}</span>`}
          <span class="pill ok" id="done-pill" hidden>Concluída ✓</span>
        </div>
        <ol class="toc" aria-label="Blocos da lição">${blocks.map(({ key }, i) => html`<li><button type="button" data-scroll-to="bloco-${i + 1}"><b>${i + 1}</b> ${content.blocks[key].shortTitle ?? content.blocks[key].title}</button></li>`)}${exercise && html`<li><button type="button" data-scroll-to="exercicio"><b>+</b> ${exercise.shortTitle}</button></li>`}</ol>
      </header>
      ${blocks.map((block, i) => blockSection(block, i, context))}
      ${exercise && exerciseSection(exercise, context)}
      <footer class="lesson-foot reading">
        <a class="btn" href="${courseHref(course.slug)}">← Índice</a>
        <button class="btn done-btn" type="button" id="done-btn"></button>
        ${nextLink(course, lesson)}
      </footer>
    </article>`);

  // Navegação interna por botões: o hash do endereço pertence ao router.
  root.querySelector(".toc").addEventListener("click", (event) => {
    const target = event.target.closest("[data-scroll-to]");
    if (!target) return;
    const section = document.getElementById(target.dataset.scrollTo);
    section.scrollIntoView();
    section.querySelector("h2").focus({ preventScroll: true });
  });

  const doneButton = root.querySelector("#done-btn");
  function showDone() {
    const done = store.read().completed.includes(number);
    doneButton.setAttribute("aria-pressed", String(done));
    doneButton.textContent = done ? "Concluída ✓" : "Marcar como concluída";
    root.querySelector("#done-pill").hidden = !done;
  }
  doneButton.addEventListener("click", () => {
    const done = !store.read().completed.includes(number);
    const persisted = store.setCompleted(number, done);
    showDone();
    showToast(`Lição ${number} marcada como ${done ? "concluída" : "por fazer"}. ${persisted
      ? "O progresso fica guardado neste browser."
      : "Atenção: o progresso fica só nesta sessão e não é guardado no browser."}`);
  });

  store.visit(number);
  showDone();

  const card = root.querySelector("[data-diagram-card]");
  const host = card && mountDiagramHost(card, { course, lesson, block: content.blocks.diagram });
  // "Ver no diagrama": o foco fica no botão, para se poder voltar ao passo com o teclado.
  root.querySelector(".ex-steps")?.addEventListener("click", (event) => {
    const target = event.target.closest("[data-show]");
    if (target) host?.show(target.dataset.show);
  });
  return () => host?.destroy();
}
