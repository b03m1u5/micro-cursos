/* Leitura dos dados dos cursos. O motor só conhece courses/index.json;
   tudo o resto é descoberto a partir desse manifesto, que scripts/update-catalog.mjs gera a partir das pastas. */
import { resolveTheme } from "./theme.js";

const COURSES_URL = new URL("../../courses/", import.meta.url);
const SLUG = /^[a-z0-9-]+$/;
/* Só segmentos simples separados por "/". Por ser uma lista do que é permitido, ficam de fora
   caminhos vazios, "..", barras iniciais, "\", "?", "#", "%" (e com ele %2f e %5c) e URLs absolutos. */
const COURSE_PATH = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/;

const isSlug = (slug) => typeof slug === "string" && SLUG.test(slug);
const isCoursePath = (path) => typeof path === "string" && COURSE_PATH.test(path) && !path.includes("..");

/* Resolve um caminho relativo ao curso. O resultado nunca tem query nem fragmento
   e fica sempre dentro de courses/<slug>/. */
export function courseFile(slug, path) {
  if (!isSlug(slug)) throw new Error(`Slug de curso inválido: ${slug}`);
  if (!isCoursePath(path)) throw new Error(`Caminho inválido no curso ${slug}: ${path}`);
  const base = new URL(`${slug}/`, COURSES_URL);
  const url = new URL(path, base);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) throw new Error(`Caminho fora da pasta do curso ${slug}: ${path}`);
  return url.href;
}

const cache = new Map();

/* `read` valida o conteúdo e devolve o que interessa. Um ficheiro que não passe conta como falha. */
function getJson(url, read = (value) => value) {
  if (!cache.has(url)) {
    const request = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status} em ${url}`);
      return response.json();
    }).then(read);
    request.catch(() => cache.delete(url)); // uma falha não fica em cache: permite tentar outra vez
    cache.set(url, request);
  }
  return cache.get(url);
}

/* Lista de cursos registados, pela ordem do manifesto. Pode estar vazia. */
export const loadManifest = () => getJson(new URL("index.json", COURSES_URL).href, ({ courses }) => {
  if (!Array.isArray(courses)) throw new Error("courses/index.json não tem a lista de cursos");
  const valid = courses.filter((course) => isSlug(course?.slug));
  if (courses.length && !valid.length) throw new Error("courses/index.json não tem nenhum curso válido");
  return valid;
});

export const isPublished = (lesson) => lesson.status === "published" && Boolean(lesson.file);

/* Devolve null se o curso não estiver registado no manifesto. */
export async function loadCourse(slug) {
  if (!(await loadManifest()).some((course) => course.slug === slug)) return null;

  const course = await getJson(courseFile(slug, "course.json"), (data) => {
    if (!Array.isArray(data.phases) || !Array.isArray(data.lessons)) throw new Error(`course.json inválido: ${slug}`);
    return data;
  });

  return {
    ...course,
    slug,
    lang: course.lang ?? "pt-PT",
    phases: course.phases.map((phase) => ({ ...phase, lessons: course.lessons.filter((lesson) => lesson.phase === phase.number) })),
    glossary: await loadGlossary(slug),
    theme: await loadTheme(slug, course.theme),
  };
}

/* `theme` é o caminho do theme.json do curso. Em falta, "default" ou inválido, o curso usa o tema de base:
   um tema nunca impede o curso de abrir. */
async function loadTheme(slug, path) {
  if (!path || path === "default") return null;
  try {
    return resolveTheme(await getJson(courseFile(slug, path)), (file) => courseFile(slug, file));
  } catch (error) {
    console.warn(`Tema ignorado em ${slug}: ${error.message}`);
    return null;
  }
}

/* Sem glossário, o curso continua legível: os termos aparecem como texto simples. */
async function loadGlossary(slug) {
  try {
    const { terms } = await getJson(courseFile(slug, "glossary.json"));
    return new Map(terms.map((term) => [term.id, term]));
  } catch (error) {
    console.info(`Glossário indisponível (${slug}):`, error);
    return new Map();
  }
}

// async: um caminho recusado chega a quem chama como promessa rejeitada, tal como uma falha de rede.
export const loadLesson = async (course, lesson) => getJson(courseFile(course.slug, lesson.file));
