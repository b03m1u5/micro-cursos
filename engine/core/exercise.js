/* Validação do mini-exercício opcional (`exercise`) de uma lição. É o único sítio que conhece o formato em bruto
   (scripts/validate-course.mjs também usa parseExercise):
   quem o desenha recebe sempre os mesmos campos, com null, "" ou [] no que não houver para mostrar. */

function fail(field, rule) {
  throw new TypeError(`${field} ${rule}`);
}

const isMissing = (value) => value === undefined || value === null;

function text(value, field) {
  if (isMissing(value)) return "";
  if (typeof value !== "string") fail(field, "tem de ser texto");
  return value.trim() ? value : "";
}

function list(value, field) {
  if (isMissing(value)) return [];
  if (!Array.isArray(value)) fail(field, "tem de ser uma lista");
  return value.map((item, i) => (isMissing(item) ? fail(`${field}[${i}]`, "está vazio") : text(item, `${field}[${i}]`))).filter(Boolean);
}

/* Um texto ou uma lista de textos (um por parágrafo). */
const paragraphList = (value, field) => list(Array.isArray(value) || isMissing(value) ? value : [text(value, field)], field);

function duration(value, field) {
  if (isMissing(value)) return null;
  if (!Number.isFinite(value) || value < 0) fail(field, "tem de ser um número de minutos");
  return value > 0 ? value : null;
}

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

function readStep(step, field) {
  if (!isObject(step)) fail(field, "tem de ser um objeto");
  const { show } = step;
  if (!isMissing(show) && typeof show !== "string" && !Number.isFinite(show)) fail(`${field}.show`, "tem de ser texto ou número");
  const result = {
    title: text(step.title, `${field}.title`),
    text: paragraphList(step.text, `${field}.text`),
    minutes: duration(step.minutes, `${field}.minutes`),
    show: isMissing(show) || String(show).trim() === "" ? null : String(show), // 0 é um valor válido
  };
  if (!result.title && !result.text.length) fail(field, "precisa de title ou text");
  return result;
}

/* Lança TypeError com o campo e o motivo se o exercício for inválido. */
export function parseExercise(raw) {
  if (!isObject(raw)) fail("exercise", "tem de ser um objeto");
  const title = text(raw.title, "title");
  if (!title) fail("title", "é obrigatório");
  if (!Array.isArray(raw.steps) || !raw.steps.length) fail("steps", "tem de ser uma lista com pelo menos um passo");
  return {
    title,
    shortTitle: text(raw.shortTitle, "shortTitle") || title,
    minutes: duration(raw.minutes, "minutes"),
    intro: paragraphList(raw.intro, "intro"),
    materials: list(raw.materials, "materials"),
    safety: text(raw.safety, "safety"),
    steps: raw.steps.map((step, i) => readStep(step, `steps[${i}]`)),
    answer: paragraphList(raw.answer, "answer"),
  };
}

/* Devolve null se a lição não tiver exercício ou se ele for inválido. Um exercício inválido nunca impede
   a lição de abrir: fica de fora, com um aviso na consola para quem escreve o curso. */
export function readExercise(raw, source) {
  if (isMissing(raw)) return null;
  try {
    return parseExercise(raw);
  } catch (error) {
    console.warn(`Mini-exercício ignorado em ${source}: ${error.message}`);
    return null;
  }
}
