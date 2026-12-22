/* Índice do curso: progresso, primeira visita, lições disponíveis e fases "Em breve". */
import { html, keepUnits, render, richText } from "../core/html.js";
import { isPublished } from "../core/data.js";
import { courseHref, lessonHref } from "../core/router.js";

const ICON_CHEVRON = html`<svg class="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
const ICON_TICK = html`<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>`;

const lessonCount = (n) => (n === 1 ? "1 lição" : `${n} lições`);
const isOpen = (phase) => phase.lessons.some(isPublished);

/* "Continuar": a última lição visitada, se ainda não estiver concluída; senão, a primeira por fazer. */
export function nextStep(lessons, { completed, lastVisited }) {
  const published = lessons.filter(isPublished);
  if (!published.length) return null;
  const todo = published.filter((lesson) => !completed.includes(lesson.number));
  const last = published.find((lesson) => lesson.number === lastVisited);
  if (!last && !completed.length) return { lesson: published[0], label: `Começar pela Lição ${published[0].number} →` };
  if (!todo.length) {
    const lesson = last ?? published[0];
    return { lesson, label: `Rever a Lição ${lesson.number} →`, finished: true };
  }
  const lesson = todo.includes(last) ? last : todo[0];
  return { lesson, label: `Continuar · Lição ${lesson.number} →` };
}

function progressCard(course, progress, step, persistent) {
  const openPhases = course.phases.filter(isOpen);
  const lessons = openPhases.flatMap((phase) => phase.lessons);
  const done = lessons.filter((lesson) => progress.completed.includes(lesson.number)).length;
  const percent = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const scope = openPhases.length === 1 ? ` · Fase ${openPhases[0].number}` : "";
  return html`
    <aside class="progress-card" aria-labelledby="pg-label">
      <div class="progress-top">
        <div>
          <div class="eyebrow" id="pg-label">O teu progresso${scope}</div>
          <div class="progress-count"><span id="pg-done">${done}</span><small> / ${lessonCount(lessons.length)}</small></div>
        </div>
        <span class="pill">${percent}%</span>
      </div>
      <div class="bar" role="progressbar" aria-labelledby="pg-label" aria-valuemin="0" aria-valuemax="${lessons.length}" aria-valuenow="${done}"><span style="width:${percent}%"></span></div>
      ${step && html`<a class="btn primary" id="pg-continue" href="${lessonHref(course.slug, step.lesson.number)}">${step.label}</a>`}
      ${step?.finished && done < lessons.length && html`<p class="progress-note">Concluíste tudo o que já está disponível. As próximas lições chegam em breve.</p>`}
      <p class="progress-note" id="pg-storage">${persistent
        ? "Guardado só neste browser (localStorage). Sem conta, sem servidor."
        : "Este browser não deixa guardar dados: o progresso fica só nesta sessão e perde-se ao fechar ou recarregar a página."}</p>
    </aside>`;
}

function welcomePanel(course, step) {
  const { welcome } = course;
  return html`
    <section class="welcome" aria-labelledby="welcome-title">
      <div class="eyebrow">Boas-vindas</div>
      <h2 id="welcome-title">${welcome.title}</h2>
      <ol class="formats">${(welcome.format ?? []).map((item) => html`<li><b>${item.title}</b>${richText(item.text, course.glossary)}</li>`)}</ol>
      ${welcome.note && html`<p class="muted">${richText(welcome.note, course.glossary)}</p>`}
      ${step && html`<a class="btn accent" href="${lessonHref(course.slug, step.lesson.number)}">${step.label}</a>`}
    </section>`;
}

const lessonTitle = (lesson) => html`<span><span class="l-title">${keepUnits(lesson.title)}</span>${lesson.titleEn && html`<span class="l-en" lang="en">${lesson.titleEn}</span>`}</span>`;

function lessonRow(course, lesson, progress, step) {
  if (!isPublished(lesson)) {
    return html`<li><div class="lesson-row soon" data-lesson="${lesson.number}"><span class="check">${lesson.number}</span>${lessonTitle(lesson)}<span class="l-meta"><span class="pill soon">Em breve</span></span></div></li>`;
  }
  const done = progress.completed.includes(lesson.number);
  const current = !done && lesson === step?.lesson;
  const status = done ? "concluída" : current ? "a seguir" : "por fazer";
  return html`
    <li><a class="lesson-row ${done ? "done" : current ? "current" : ""}" href="${lessonHref(course.slug, lesson.number)}" data-lesson="${lesson.number}" aria-label="Lição ${lesson.number}: ${lesson.title} (${status})">
      <span class="check">${done ? ICON_TICK : lesson.number}</span>${lessonTitle(lesson)}
      <span class="l-meta">${lesson.synthesis > 0 && html`<span class="pill synth">Síntese ${lesson.synthesis}</span>`}${lesson.minutes > 0 && html`<span>${lesson.minutes} min</span>`}</span>
    </a></li>`;
}

function openPhase(course, phase, progress, step) {
  const total = phase.lessons.length;
  const available = phase.lessons.filter(isPublished).length;
  return html`
    <section class="phase" aria-labelledby="phase-${phase.number}">
      <div class="phase-head">
        <h2 id="phase-${phase.number}">Fase ${phase.number} · ${phase.title}${phase.titleEn && html` <span lang="en">/ ${phase.titleEn}</span>`}</h2>
        <span class="pill ok">${available === total ? `Disponível · ${lessonCount(total)}` : `Disponível · ${available} de ${total}`}</span>
      </div>
      <ol class="lessons">${phase.lessons.map((lesson) => lessonRow(course, lesson, progress, step))}</ol>
    </section>`;
}

function soonPhases(phases) {
  if (!phases.length) return null;
  const total = phases.reduce((sum, phase) => sum + phase.lessons.length, 0);
  return html`
    <section class="phase" aria-labelledby="phases-soon">
      <div class="phase-head">
        <h2 id="phases-soon">Próximas fases</h2>
        <span class="pill soon">Em breve · ${lessonCount(total)}</span>
      </div>
      ${phases.map((phase) => html`
        <details class="phase-soon">
          <summary>
            <h3>Fase ${phase.number} · ${phase.title}<span class="l-en">${phase.titleEn && html`<span lang="en">${phase.titleEn}</span> · `}${lessonCount(phase.lessons.length)}</span></h3>
            <span class="soon-flag"><span class="pill soon">Em breve</span>${ICON_CHEVRON}</span>
          </summary>
          <ol class="soon-list" aria-label="Lições da Fase ${phase.number} (em breve)">${phase.lessons.map((lesson) => html`<li data-lesson="${lesson.number}"><b>${lesson.number}</b><span>${lesson.title}</span></li>`)}</ol>
        </details>`)}
    </section>`;
}

function otherCourses(courses, slug) {
  const others = courses.filter((course) => course.slug !== slug);
  if (!others.length) return null;
  return html`
    <section class="phase" aria-labelledby="other-courses">
      <div class="phase-head"><h2 id="other-courses">Outros cursos</h2></div>
      <ul class="course-list">${others.map((course) => html`<li><a href="${courseHref(course.slug)}"><span class="l-title">${course.title}</span><span class="muted">${course.summary}</span></a></li>`)}</ul>
    </section>`;
}

export function renderCourseIndex(root, { course, courses, store }) {
  const progress = store.read();
  const step = nextStep(course.lessons, progress);
  const firstVisit = !progress.lastVisited && !progress.completed.length;
  render(root, html`
    <section class="hero">
      <div>
        <div class="eyebrow">Curso · ${course.lessons.length === 1 ? "1 micro-lição" : `${course.lessons.length} micro-lições`} · ao teu ritmo</div>
        <h1 tabindex="-1">${course.title}</h1>
        <p class="lede">${richText(course.intro, course.glossary)}</p>
      </div>
      ${progressCard(course, progress, step, store.canPersist())}
    </section>
    ${firstVisit && course.welcome && welcomePanel(course, step)}
    ${course.phases.filter(isOpen).map((phase) => openPhase(course, phase, progress, step))}
    ${soonPhases(course.phases.filter((phase) => !isOpen(phase)))}
    ${otherCourses(courses, course.slug)}`);
}
