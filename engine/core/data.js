/* Leitura dos dados dos cursos. O motor só conhece courses/index.json;
   tudo o resto é descoberto a partir desse manifesto. */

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

function getJson(url) {
  if (!cache.has(url)) {
    const request = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status} em ${url}`);
      return response.json();
    });
    request.catch(() => cache.delete(url)); // uma falha não fica em cache: permite tentar outra vez
    cache.set(url, request);
  }
  return cache.get(url);
}

export async function loadManifest() {
  const { courses } = await getJson(new URL("index.json", COURSES_URL).href);
  const valid = courses.filter((course) => isSlug(course.slug));
  if (!valid.length) throw new Error("courses/index.json não tem nenhum curso válido");
  return { courses: valid, defaultCourse: valid.find((course) => course.default) ?? valid[0] };
}

export const isPublished = (lesson) => lesson.status === "published" && Boolean(lesson.file);

/* Devolve null se o curso não estiver registado no manifesto. */
export async function loadCourse(slug) {
  const { courses } = await loadManifest();
  if (!courses.some((course) => course.slug === slug)) return null;

  const course = await getJson(courseFile(slug, "course.json"));
  if (!Array.isArray(course.phases) || !Array.isArray(course.lessons)) throw new Error(`course.json inválido: ${slug}`);

  return {
    ...course,
    slug,
    lang: course.lang ?? "pt-PT",
    phases: course.phases.map((phase) => ({ ...phase, lessons: course.lessons.filter((lesson) => lesson.phase === phase.number) })),
    glossary: await loadGlossary(slug),
  };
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
