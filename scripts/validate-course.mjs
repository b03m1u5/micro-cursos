#!/usr/bin/env node
// Valida os ficheiros de um curso sem abrir o browser: esquema, lições, glossário, nomenclatura, tema offline,
// ausência de pedidos externos e registo no catálogo.
// Uso:  node scripts/validate-course.mjs                    todos os cursos de courses/
//       node scripts/validate-course.mjs <slug>             courses/<slug>/
//       node scripts/validate-course.mjs <caminho/da/pasta> outra pasta de curso (testes)
// Códigos de saída: 0 tudo certo · 1 há problemas · 2 o curso pedido não existe
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { brazilianForms, nestedParentheses, nomenclature, proseOf } from "./nomenclature.mjs";
import { root } from "./static-server.mjs";
import { buildCatalog } from "./update-catalog.mjs";
import { parseExercise } from "../engine/core/exercise.js";
import { plainTerms } from "../engine/core/terms.js";
import { parseTheme } from "../engine/core/theme.js";

const SLUG = /^[a-z0-9-]+$/;
const COURSE_PATH = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/; // a mesma regra de engine/core/data.js
const FILE_TYPES = new Set([".json", ".js", ".svg", ".png", ".woff2", ".txt"]); // o que o curso pode ter
const BLOCKS = ["mentalModel", "applications", "diagram", "check"];

/* Fontes que já vêm com o macOS e o iOS. Qualquer outra tem de estar incluída no curso, em `faces`. */
export const LOCAL_FONTS = [
  "American Typewriter", "Avenir", "Avenir Next", "Baskerville", "Charter", "Cochin", "Didot", "Futura", "Georgia", "Gill Sans",
  "Helvetica Neue", "Hoefler Text", "Iowan Old Style", "Menlo", "Optima", "Palatino", "Rockwell", "Trebuchet MS", "Verdana",
];
const ENGINE_FONTS = ["IBM Plex Sans", "IBM Plex Mono"];
const BASE_LOOK = { page: "#ffffff", fonts: "IBM Plex Sans + IBM Plex Sans + IBM Plex Mono" }; // engine/styles/tokens.css

/* ---------- Pedidos externos ---------- */

const NAMESPACES = /http:\/\/www\.w3\.org\/(?:2000\/svg|1999\/xlink|1998\/Math\/MathML|XML\/1998\/namespace)(?![\w/])/g; // identificadores XML: não são pedidos
const EXTERNAL = [
  [/\b(?:https?|wss?|ftp):\/\/[^\s"'`)<>\\]*/i, "URL externo"],
  [/["'`(=]\s*\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s"'`)<>]*/i, "URL externo sem protocolo"],
  [/@import\b[^;\n]{0,60}/i, "@import"],
  [/\b(?:XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/, "API de rede"],
  [/\bimport\s*\(/, "import() dinâmico"],
];

/* Devolve um problema por ocorrência. As barras escapadas (https:\/\/) contam como barras. */
export function externalRequests(source) {
  const text = source.replace(/\\\/|\\u002f|\\x2f|&#x2f;|&#47;/gi, "/").replace(/\\u003a|\\x3a|&#x3a;|&#58;/gi, ":").replace(NAMESPACES, "");
  return EXTERNAL.flatMap(([pattern, name]) => [...text.matchAll(new RegExp(pattern, `${pattern.flags}g`))].map(([found]) => `${name}: ${found.trim()}`));
}

/* ---------- Contraste (WCAG 2) ---------- */

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/* ---------- Curso ---------- */

const isText = (value) => typeof value === "string" && value.trim() !== "";
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const texts = (value) => (Array.isArray(value) ? value : [value]);
const isProse = (value) => texts(value).length > 0 && texts(value).every(isText);

/* Valida a pasta de um curso. Devolve a lista de problemas, cada um com o ficheiro e o motivo. */
export function validateCourse(dir) {
  const problems = [];
  const fail = (file, reason) => problems.push(`${file}: ${reason}`);
  const need = (condition, file, reason) => { if (!condition) fail(file, reason); return Boolean(condition); };
  const slug = path.basename(dir);
  need(SLUG.test(slug), slug, "o nome da pasta só pode ter a-z, 0-9 e -");

  /* Ficheiros da pasta: só tipos conhecidos, sem ligações simbólicas e sem pedidos externos. */
  const files = fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .map((entry) => ({ entry, name: path.relative(dir, path.join(entry.parentPath, entry.name)) }))
    .filter(({ entry, name }) => !entry.isDirectory() && entry.name !== ".DS_Store" && !name.startsWith(`screenshots${path.sep}`));
  const read = (name) => fs.readFileSync(path.join(dir, name), "utf8");
  for (const { entry, name } of files) {
    const type = path.extname(name);
    if (entry.isSymbolicLink()) { fail(name, "é uma ligação simbólica; copia o ficheiro para o curso"); continue; }
    if (!need(FILE_TYPES.has(type), name, `tipo de ficheiro não permitido; usa ${[...FILE_TYPES].join(" ")}`)) continue;
    if ([".json", ".js", ".svg"].includes(type)) for (const found of externalRequests(read(name))) fail(name, `pedido externo proibido — ${found}`);
    if (type === ".svg" && /<(?:script|foreignObject|iframe)\b|\son[a-z]+\s*=/i.test(read(name))) fail(name, "um SVG não pode ter scripts, foreignObject nem eventos");
    if (type === ".js") checkModule(name);
  }

  function checkModule(name) {
    const source = read(name);
    const syntax = spawnSync(process.execPath, ["--input-type=module", "--check", "-"], { input: source, encoding: "utf8" });
    if (syntax.status !== 0) fail(name, `erro de sintaxe — ${syntax.stderr.match(/SyntaxError.*/)?.[0] ?? syntax.stderr.trim()}`);
    for (const [, from] of source.matchAll(/(?:^|;)\s*(?:import|(?:import|export)\b[\w*$,{}\s]*?\bfrom)\s*["']([^"']+)["']/gm)) {
      if (!need(/^\.\.?\//.test(from), name, `import "${from}" tem de ser um caminho relativo`)) continue;
      // courses/<slug>/… vê o motor em ../../engine/, mesmo quando a pasta do curso é uma fixture.
      const target = path.posix.normalize(path.posix.join("courses", slug, path.posix.dirname(name.split(path.sep).join("/")), from));
      const inCourse = target.startsWith(`courses/${slug}/`), inEngine = target.startsWith("engine/core/");
      if (!need(inCourse || inEngine, name, `import "${from}" sai da pasta do curso; copia a peça para diagrams/lib/`)) continue;
      const file = inCourse ? path.join(dir, target.slice(`courses/${slug}/`.length)) : path.join(root, target);
      need(fs.existsSync(file), name, `import "${from}" aponta para um ficheiro que não existe`);
    }
  }

  function readJson(name) {
    if (!need(fs.existsSync(path.join(dir, name)), name, "não existe")) return null;
    try {
      const value = JSON.parse(read(name));
      return need(isObject(value), name, "tem de ser um objeto JSON") ? value : null;
    } catch (error) {
      fail(name, `JSON inválido — ${error.message}`);
      return null;
    }
  }
  /* Um caminho dentro do curso, tal como o motor o aceita, e que existe mesmo. */
  function needFile(value, where, field, types) {
    if (!need(typeof value === "string" && COURSE_PATH.test(value) && !value.includes(".."), where, `${field} tem de ser um caminho relativo à pasta do curso (obtido: ${JSON.stringify(value)})`)) return false;
    if (!need(types.includes(path.extname(value)), where, `${field} tem de ser ${types.join(" ou ")}`)) return false;
    return need(fs.existsSync(path.join(dir, value)), where, `${field} aponta para ${value}, que não existe`);
  }

  const course = readJson("course.json");
  const glossary = readJson("glossary.json");
  if (!course || !glossary) return problems;

  /* Glossário */
  const terms = Array.isArray(glossary.terms) ? glossary.terms.filter(isObject) : [];
  need(terms.length > 0, "glossary.json", "terms tem de ser uma lista com pelo menos um termo");
  const byId = new Map(terms.map((term) => [term.id, term]));
  need(byId.size === terms.length, "glossary.json", "há ids repetidos");
  let glossaryOk = need(glossary.names === undefined || (Array.isArray(glossary.names) && glossary.names.every((name) => isText(name?.pt) && isText(name?.en))), "glossary.json", "names tem de ser uma lista de pares pt e en");
  terms.forEach((term, i) => {
    const where = `term ${term.id ?? i}`;
    need(typeof term.id === "string" && SLUG.test(term.id), "glossary.json", `${where}: id só pode ter a-z, 0-9 e -`);
    glossaryOk = need(isText(term.pt) && isText(term.en), "glossary.json", `${where}: precisa de pt e en`) && glossaryOk;
    need(isText(term.definition), "glossary.json", `${where}: precisa de definition`);
    need(Number.isInteger(term.lesson) && term.lesson > 0, "glossary.json", `${where}: lesson tem de ser o número da lição que o ensina`);
  });

  /* Curso */
  const C = "course.json";
  for (const field of ["title", "summary", "area", "intro"]) need(isText(course[field]), C, `falta ${field}`);
  need(course.lang === "pt-PT", C, 'lang tem de ser "pt-PT"');
  need(byId.has(course.coverTerm), C, `coverTerm tem de ser um id do glossário (obtido: ${JSON.stringify(course.coverTerm)})`);
  needFile(course.coverImage, C, "coverImage", [".svg", ".png"]);
  if (course.welcome !== undefined) {
    const { title, format, note } = course.welcome ?? {};
    need(isText(title) && Array.isArray(format) && format.length === 4 && format.every((item) => isText(item?.title) && isText(item?.text)) && (note === undefined || isText(note)), C, "welcome precisa de title e de format com os 4 blocos (title e text)");
  }
  const phases = Array.isArray(course.phases) ? course.phases.filter(isObject) : [];
  need(phases.length > 0 && phases.every((phase, i) => phase.number === i + 1 && isText(phase.title)), C, "phases tem de ser uma lista numerada a partir de 1, com title");
  const lessons = Array.isArray(course.lessons) ? course.lessons.filter(isObject) : [];
  need(lessons.length > 0 && lessons.length === course.lessons?.length && lessons.every((lesson, i) => lesson.number === i + 1), C, "lessons tem de ser uma lista numerada de seguida a partir de 1");
  need(new Set(lessons.map((lesson) => lesson.slug)).size === lessons.length, C, "há lições com o mesmo slug");
  const published = lessons.filter((lesson) => lesson.status === "published");
  need(published.length > 0, C, 'precisa de pelo menos uma lição "published"');

  const prose = [[C, course], ["glossary.json", glossary]];
  for (const lesson of lessons) {
    const where = `lição ${lesson.number}`;
    need(typeof lesson.slug === "string" && SLUG.test(lesson.slug), C, `${where}: slug só pode ter a-z, 0-9 e -`);
    need(isText(lesson.title), C, `${where}: falta title`);
    need(phases.some((phase) => phase.number === lesson.phase), C, `${where}: phase ${lesson.phase} não existe`);
    const synthesis = lesson.number % 5 === 0 ? lesson.number / 5 : undefined;
    need(lesson.synthesis === synthesis, C, synthesis ? `${where}: cada 5.ª lição é uma Síntese; falta "synthesis": ${synthesis}` : `${where}: só as lições múltiplas de 5 são Sínteses`);
    if (lesson.status === "coming-soon") {
      need(!lesson.file && !lesson.diagramId && !lesson.diagramModule, C, `${where}: "coming-soon" leva file, diagramId e diagramModule a null`);
      continue;
    }
    if (!need(lesson.status === "published", C, `${where}: status tem de ser "published" ou "coming-soon"`)) continue;
    need(Number.isFinite(lesson.minutes) && lesson.minutes >= 5 && lesson.minutes <= 20, C, `${where}: minutes tem de ser de 5 a 20`);
    need(isText(lesson.diagramId), C, `${where}: falta diagramId`);
    if (needFile(lesson.diagramModule, C, `${where}: diagramModule`, [".js"])) {
      need(/^export\s+(?:(?:async\s+)?function\s+mount\b|(?:const|let)\s+mount\b|\{[^}]*\bmount\b[^}]*\})/m.test(read(lesson.diagramModule)), lesson.diagramModule, "não exporta mount()");
    }
    if (needFile(lesson.file, C, `${where}: file`, [".json"])) checkLesson(lesson);
  }

  function checkLesson(lesson) {
    const { file } = lesson;
    const content = readJson(file);
    if (!content) return;
    prose.push([file, content]);
    need(content.number === lesson.number && content.slug === lesson.slug, file, "number e slug têm de ser iguais aos do course.json");
    const { blocks } = content;
    if (!need(isObject(blocks) && Object.keys(blocks).join() === BLOCKS.join() && Object.values(blocks).every(isObject), file, `blocks tem de ter exatamente ${BLOCKS.join(", ")}, por esta ordem`)) return;
    const { mentalModel, applications, diagram, check } = blocks;
    for (const key of BLOCKS) need(isText(blocks[key].title), file, `blocks.${key}: falta title`);
    need(isProse(mentalModel.analogy), file, "blocks.mentalModel: falta analogy");
    need(Array.isArray(mentalModel.terms) && mentalModel.terms.length === 3 && mentalModel.terms.every((item) => byId.has(item?.term) && isText(item.text)), file, "blocks.mentalModel.terms tem de ter 3 termos do glossário, com term e text");
    if (need(Array.isArray(applications.items) && applications.items.length === 2 && applications.items.every((item) => isText(item?.title) && isText(item.text)), file, "blocks.applications.items tem de ter 2 ligações, com title e text")) {
      for (const { icon } of applications.items) if (icon !== undefined) needFile(icon, file, "blocks.applications: icon", [".svg", ".png"]);
    }
    need(isProse(diagram.intro) && isText(diagram.fallback), file, "blocks.diagram precisa de intro e de fallback (descrição em texto)");
    need(isProse(check.scenario) && isProse(check.answer), file, "blocks.check precisa de scenario e de answer (“Ver resposta”)");
    need(!("options" in check) && !("question" in check), file, "blocks.check usa “Ver resposta”: não leva options nem question");
    if (need(Boolean(content.exercise) === Boolean(lesson.synthesis), file, lesson.synthesis ? "uma Síntese precisa de exercise" : "só as Sínteses têm exercise") && content.exercise) {
      try { parseExercise(content.exercise); } catch (error) { fail(file, `exercise inválido — ${error.message}`); }
    }
  }

  /* Textos: marcação, termos, nomenclatura e língua. */
  const misnamed = glossaryOk ? nomenclature({ terms, names: glossary.names }) : () => [];
  const UNMARKED = /(?:^|\.)(?:title|shortTitle|materials|summary|area)$/; // o motor mostra estes campos tal como estão
  for (const [file, data] of prose) {
    for (const [where, value] of proseOf(data)) {
      for (const [, id] of value.matchAll(/\[\[([a-z0-9-]+)(?:\|[^\]]+)?\]\]/g)) need(byId.has(id), file, `${where}: [[${id}]] não está no glossário`);
      const plain = plainTerms(value, byId).replaceAll("**", "");
      need(!/\[\[|\]\]/.test(plain), file, `${where}: marcação [[…]] mal escrita`);
      const cardTitle = /blocks\.applications\.items\.\d+\.title$/.test(where); // este aceita marcação
      need(!UNMARKED.test(where) || cardTitle || !value.includes("[["), file, `${where}: este campo não aceita [[…]]; escreve “Português (English)” por extenso`);
      for (const problem of misnamed(plain)) fail(file, `${where}: ${problem}`);
      for (const problem of nestedParentheses(plain)) fail(file, `${where}: ${problem}`);
      for (const word of brazilianForms(value)) fail(file, `${where}: “${word}” é pt-BR`);
      const number = plain.match(/\d(?:mA|mAh|k?Ω|k?g|ml|[ckm]m|min|°C|k?Hz)(?![\p{L}\d])|\d\.\d+ ?(?:m?V|mA|k?Ω|k?g|ml|[ckm]?m|min|s|h|°C|k?Hz|%)(?![\p{L}\d])/u);
      need(!number, file, `${where}: número fora do formato pt-PT (vírgula decimal e espaço antes da unidade): “${number?.[0]}”`);
    }
  }
  for (const { name } of files.filter((file) => file.name.endsWith(".js"))) {
    for (const [, id] of read(name).matchAll(/\[\[([a-z][a-z0-9-]*)[\]|]/g)) if (!/(?:^|\/)lib\//.test(name)) need(byId.has(id), name, `[[${id}]] não está no glossário`);
  }

  /* Tema */
  const look = checkTheme();
  if (look) {
    for (const [other, theirs] of siblingLooks(dir)) {
      need(look.page !== theirs.page, course.theme === "default" ? C : course.theme, `o fundo ${look.page} é igual ao do curso ${other}; cada curso tem o seu`);
      need(look.fonts !== theirs.fonts, course.theme === "default" ? C : course.theme, `as fontes (${look.fonts}) são iguais às do curso ${other}; cada curso tem o seu par`);
    }
  }

  function checkTheme() {
    if (course.theme === "default") return BASE_LOOK;
    if (!needFile(course.theme, C, "theme", [".json"])) return null;
    const file = course.theme, raw = readJson(file);
    if (!raw) return null;
    let theme;
    try {
      theme = parseTheme(raw);
    } catch (error) {
      fail(file, `tema inválido — ${error.message}`);
      return null;
    }
    if (theme.texture) needFile(theme.texture.image, file, "texture.image", [".svg", ".png"]);
    theme.faces.forEach((face, i) => {
      need(!ENGINE_FONTS.includes(face.family), file, `faces[${i}]: “${face.family}” é uma fonte do motor; usa outro nome`);
      if (!needFile(face.file, file, `faces[${i}].file`, [".woff2"])) return;
      need(fs.readFileSync(path.join(dir, face.file)).subarray(0, 4).toString("latin1") === "wOF2", face.file, "não é um ficheiro woff2");
      need(fs.readdirSync(path.join(dir, path.dirname(face.file))).some((name) => /licen[cs]e|ofl/i.test(name) && name.endsWith(".txt")), face.file, "falta o ficheiro .txt da licença na mesma pasta");
    });
    const offline = new Set([...LOCAL_FONTS, ...ENGINE_FONTS, ...theme.faces.map((face) => face.family)]);
    for (const [role, [family]] of Object.entries(raw.fonts)) need(offline.has(family), file, `fonts.${role}: “${family}” não vem com o macOS/iOS nem está em faces; inclui o .woff2 no curso ou escolhe uma destas: ${LOCAL_FONTS.join(", ")}`);
    const first = ["display", "text", "label"].map((role) => raw.fonts[role][0]);
    need(new Set(first).size >= 2, file, "fonts precisa de um par: pelo menos duas famílias diferentes");

    const c = raw.colors;
    for (const [front, back, minimum] of [
      ...["ink", "ink2", "ink3", "accentInk"].flatMap((name) => [[name, "page", 4.5], [name, "paper", 4.5], [name, "surface", 4.5]]),
      ["paper", "ink", 4.5], ["paper", "accent", 4.5], ["accentInk", "accentSoft", 4.5], ["accent", "page", 3],
    ]) {
      const ratio = contrast(c[front], c[back]);
      need(ratio >= minimum, file, `contraste insuficiente: ${front} sobre ${back} dá ${ratio.toFixed(2)}, precisa de ${minimum}`);
    }
    return { page: c.page.toLowerCase(), fonts: first.join(" + ") };
  }
  return problems;
}

/* Aspeto dos outros cursos da mesma pasta: [[slug, { page, fonts }]]. Os que não se conseguem ler têm os seus próprios erros. */
function siblingLooks(dir) {
  const parent = path.dirname(dir);
  return fs.readdirSync(parent, { withFileTypes: true }).filter((entry) => entry.isDirectory() && entry.name !== path.basename(dir)).flatMap(({ name }) => {
    try {
      const { theme } = JSON.parse(fs.readFileSync(path.join(parent, name, "course.json"), "utf8"));
      if (!theme || theme === "default") return [[name, BASE_LOOK]];
      const { colors, fonts } = JSON.parse(fs.readFileSync(path.join(parent, name, theme), "utf8"));
      return [[name, { page: colors.page.toLowerCase(), fonts: ["display", "text", "label"].map((role) => fonts[role][0]).join(" + ") }]];
    } catch {
      return [];
    }
  });
}

/* O catálogo só mostra os cursos que estão no index.json. */
export function validateCatalog(coursesDir) {
  const file = path.join(coursesDir, "index.json");
  try {
    return fs.readFileSync(file, "utf8") === buildCatalog(coursesDir) ? [] : ["index.json: está desatualizado; corre node scripts/update-catalog.mjs"];
  } catch (error) {
    return [`index.json: ${error.message}`];
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const coursesDir = path.join(root, "courses");
  const [wanted] = process.argv.slice(2);
  const dirs = wanted === undefined
    ? fs.readdirSync(coursesDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => path.join(coursesDir, entry.name))
    : [SLUG.test(wanted) ? path.join(coursesDir, wanted) : path.resolve(wanted)];
  if (wanted !== undefined && !fs.existsSync(path.join(dirs[0], "course.json"))) {
    console.error(`ERRO: não encontro um curso em ${dirs[0]} (falta course.json)`);
    process.exit(2);
  }
  let total = 0;
  const report = (name, problems) => {
    total += problems.length;
    console.log(problems.length ? `✗ ${name}\n${problems.map((problem) => `    ${problem}`).join("\n")}` : `✓ ${name}`);
  };
  for (const dir of dirs) report(path.basename(dir), validateCourse(dir));
  // Uma pasta fora de courses/ não tem catálogo.
  if (dirs.every((dir) => path.dirname(dir) === coursesDir)) report("catálogo (courses/index.json)", validateCatalog(coursesDir));
  console.log(total ? `\nFALHOU: ${total} problema(s)` : "\nOK: tudo válido");
  process.exitCode = total ? 1 : 0;
}
