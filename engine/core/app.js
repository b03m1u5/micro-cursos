/* Arranque da aplicação: liga o router às vistas. */
import { courseFile, isPublished, loadCourse, loadLesson, loadManifest } from "./data.js";
import { progressFor } from "./progress.js";
import { courseHref, startRouter } from "./router.js";
import { renderCourseIndex } from "../components/course-index.js";
import { createGlossary } from "../components/glossary.js";
import { renderLesson } from "../components/lesson-view.js";
import { renderMessage } from "../components/message-view.js";
import { hideToast } from "../components/toast.js";
import { loadDiagram } from "../diagrams/registry.js";

const APP_NAME = "micro-cursos";
const root = document.getElementById("app");
const brand = document.getElementById("brand");
const brandText = document.getElementById("brand-text");
const glossaryButton = document.getElementById("open-glossary");
const glossary = createGlossary(document.getElementById("glossary"));

let cleanup = null; // desmonta a vista atual (diagrama, animação e som)
let navigation = 0; // descarta carregamentos ultrapassados por uma navegação mais recente

/* Carrega os dados da rota e devolve a vista pronta a mostrar: { title, course?, atIndex?, show() }. */
async function resolveView(route) {
  const manifest = await loadManifest();
  const home = { href: courseHref(manifest.defaultCourse.slug), label: "Ir para o índice →" };
  if (route.view === "home") {
    location.replace(home.href); // substitui a entrada no histórico: "Retroceder" não fica preso aqui
    return null;
  }

  const course = route.slug ? await loadCourse(route.slug) : null;
  const message = (options) => ({ title: options.title, course, show: () => renderMessage(root, options) });
  if (!course) return message({ title: "Página não encontrada", text: "Este endereço não corresponde a nenhum curso.", link: home });

  const index = { href: courseHref(course.slug), label: "← Índice" };
  const store = progressFor(course.slug);
  if (route.view === "course") {
    return { title: course.title, course, atIndex: true, show: () => renderCourseIndex(root, { course, courses: manifest.courses, store }) };
  }

  const lesson = route.view === "lesson" && course.lessons.find((candidate) => candidate.number === route.number);
  if (!lesson) return message({ title: "Página não encontrada", text: "Este endereço não corresponde a nenhuma lição deste curso.", link: index });
  if (!isPublished(lesson)) return message({ title: "Em breve", text: `A Lição ${lesson.number} · ${lesson.title} ainda não está disponível.`, link: index });

  const content = await loadLesson(course, lesson);
  return { title: `Lição ${lesson.number} · ${lesson.title}`, course, show: () => renderLesson(root, { course, lesson, content, store }) };
}

async function navigate(route, { initial }) {
  const current = ++navigation;
  cleanup?.();
  cleanup = null;
  glossary.close();
  hideToast();

  let view;
  try {
    view = await resolveView(route);
  } catch (error) {
    view = failureView(error, route);
  }
  if (!view || current !== navigation) return;

  try {
    cleanup = view.show() ?? null;
  } catch (error) { // dados do curso incompletos
    view = failureView(error, route);
    view.show();
  }
  updateShell(view);
  if (!initial) {
    window.scrollTo(0, 0);
    root.querySelector("h1")?.focus({ preventScroll: true });
  }
  if (view.course) setTimeout(() => prefetch(view.course), 300);
}

function failureView(error, route) {
  console.info("Falha ao carregar:", error);
  const title = "Não foi possível carregar esta página";
  return {
    title,
    show: () => renderMessage(root, { title, text: "Confirma a ligação ao servidor e tenta outra vez. O teu progresso não foi alterado.", onRetry: () => navigate(route, { initial: false }) }),
  };
}

function updateShell({ title, course, atIndex }) {
  document.title = `${title} · ${APP_NAME}`;
  document.documentElement.lang = course?.lang ?? "pt-PT";
  brand.href = course ? courseHref(course.slug) : "#/";
  brandText.textContent = course && !atIndex ? course.title : APP_NAME;
  glossaryButton.hidden = !course?.glossary.size;
  glossary.setTerms(course?.glossary ?? new Map());
}

/* Pede de antemão o que o curso ainda pode precisar, para funcionar sem rede depois de carregado.
   As falhas são ignoradas aqui: voltam a ser tratadas quando o conteúdo for mesmo aberto. */
const prefetched = new Set();
function prefetch(course) {
  if (prefetched.has(course.slug)) return;
  prefetched.add(course.slug);
  const ignore = () => {};
  document.fonts.forEach((font) => font.load().catch(ignore));
  for (const lesson of course.lessons.filter(isPublished)) {
    loadDiagram(course, lesson).catch(ignore);
    loadLesson(course, lesson).then((content) => {
      for (const { icon } of content.blocks.applications?.items ?? []) if (icon) new Image().src = courseFile(course.slug, icon);
    }).catch(ignore);
  }
}

glossaryButton.addEventListener("click", () => glossary.open());
// Delegação: apanha os termos da lição e também os que um diagrama desenhar.
root.addEventListener("click", (event) => {
  const term = event.target.closest("[data-term]");
  if (term) glossary.open(term.dataset.term);
});
root.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const term = event.target.closest("[data-term]");
  if (!term) return;
  event.preventDefault(); // o Espaço não faz scroll
  glossary.open(term.dataset.term);
});

startRouter(navigate);
