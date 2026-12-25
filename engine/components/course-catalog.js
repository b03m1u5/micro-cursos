/* Página inicial: todos os cursos, cada um com a amostra do seu tema e o seu progresso.
   Tem também os estados sem cursos e lista por carregar. */
import { html, render } from "../core/html.js";
import { courseFile } from "../core/data.js";
import { termName } from "../core/terms.js";
import { applyTheme } from "../core/theme.js";
import { courseHref } from "../core/router.js";
import { courseProgress, lessonCount } from "./course-index.js";

const head = (lede) => html`
  <div class="cat-hero">
    <h1 tabindex="-1">Os teus micro-cursos</h1>
    ${lede && html`<p class="lede">${lede}</p>`}
  </div>`;

function sampleTerm(course) {
  const term = course.glossary.get(course.coverTerm);
  if (!term) return null;
  const { pt, en } = termName(term, { capital: true });
  return html`<p><b>${pt}</b>${en && html` <span class="term-en" lang="en">(${en})</span>`}</p>`;
}

function courseCard(course, store) {
  const { done, total, percent, started } = courseProgress(course, store.read());
  const [status, action] = total && done === total ? ["Concluído", "Rever o curso"] : started ? ["Em curso", "Continuar o curso"] : ["Por começar", "Começar o curso"];
  const soon = course.lessons.length - total;
  return html`
    <li><article class="cc" data-course="${course.slug}" aria-labelledby="cc-${course.slug}">
      <div class="cc-sample" data-themed>
        ${course.area && html`<div class="eyebrow">${course.area}</div>`}
        <h3 id="cc-${course.slug}">${course.title}</h3>
        <div class="cc-type">
          ${sampleTerm(course)}
          ${course.coverImage && html`<img src="${courseFile(course.slug, course.coverImage)}" width="84" height="56" alt="">`}
        </div>
      </div>
      <div class="cc-body">
        <p>${course.summary}</p>
        <div class="cc-meta"><span class="pill ${started ? "ok" : ""}">${status}</span><span class="pill">${lessonCount(total)}</span>${soon > 0 && html`<span class="pill soon">+${soon} em breve</span>`}</div>
        <div class="cc-progress">
          <div class="progress-top"><div class="progress-count">${done}<small> / ${lessonCount(total)}</small></div><span class="cc-pct">${percent}%</span></div>
          <div class="bar" data-themed role="progressbar" aria-label="Progresso em ${course.title}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><span style="width:${percent}%"></span></div>
        </div>
        <a class="btn primary" href="${courseHref(course.slug)}" aria-label="${course.title}: ${action}">${action} →</a>
      </div>
    </article></li>`;
}

/* Um curso com ficheiros em falta ou inválidos não impede os outros de aparecerem. */
const brokenCard = ({ slug, title }) => html`
  <li><article class="cc broken" data-course="${slug}" aria-labelledby="cc-${slug}">
    <div class="cc-sample"><h3 id="cc-${slug}">${title || slug}</h3></div>
    <div class="cc-body"><p>Não foi possível ler este curso. Os outros continuam disponíveis e o teu progresso não foi alterado.</p>
      <a class="btn" href="${courseHref(slug)}" aria-label="${title || slug}: Tentar abrir">Tentar abrir →</a></div>
  </article></li>`;

function card({ slug, title, course }, progressFor) {
  try {
    if (course) return courseCard(course, progressFor(slug));
  } catch (error) { // dados do curso incompletos
    console.info(`Curso ilegível (${slug}):`, error);
  }
  return brokenCard({ slug, title });
}

/* entries: [{ slug, title, course }], com course a null quando não foi possível lê-lo. */
export function renderCatalog(root, { entries, progressFor }) {
  if (!entries.length) {
    return render(root, html`
      ${head()}
      <section class="state" data-state="empty">
        <h2>Ainda não tens cursos</h2>
        <p>Pede um tema ao T3 e o curso aparece aqui quando estiver pronto. Diz o que queres aprender e de onde partes. Por exemplo:</p>
        <blockquote>Cria um micro-curso de fotografia analógica. Nunca usei uma câmara de rolo.</blockquote>
      </section>`);
  }
  render(root, html`
    ${head("Escolhe um curso e avança ao teu ritmo, em lições de 10 a 15 minutos.")}
    <section class="phase" aria-labelledby="cat-title">
      <div class="phase-head"><h2 id="cat-title">Cursos disponíveis</h2><span class="pill">${entries.length === 1 ? "1 curso" : `${entries.length} cursos`}</span></div>
      <ul class="cat-grid">${entries.map((entry) => card(entry, progressFor))}</ul>
      <p class="cat-note">Cada curso guarda o seu próprio progresso, só neste browser.</p>
    </section>`);
  for (const { slug, course } of entries) {
    for (const element of root.querySelectorAll(`[data-course="${slug}"] [data-themed]`)) applyTheme(element, course?.theme);
  }
}

export function renderCatalogError(root, { onRetry }) {
  render(root, html`
    ${head()}
    <section class="state error" data-state="error" role="alert">
      <h2>Não foi possível carregar os cursos</h2>
      <p>A lista de cursos (<code>courses/index.json</code>) não respondeu. Confirma que o servidor local está ligado e tenta outra vez.</p>
      <p>O teu progresso não se perdeu: continua guardado neste browser.</p>
      <button class="btn primary" type="button" data-retry>Tentar outra vez</button>
    </section>`);
  root.querySelector("[data-retry]").addEventListener("click", ({ currentTarget }) => {
    currentTarget.disabled = true;
    currentTarget.textContent = "A carregar…";
    onRetry();
  });
}
