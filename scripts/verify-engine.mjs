#!/usr/bin/env node
// Verificação headless do motor, das Lições 1–10 e dos seus diagramas, a 1440px e 390px.
// Uso:  node scripts/verify-engine.mjs
// Requer playwright-core + um Chromium do Playwright instalado.
// Se o playwright-core não estiver resolúvel, define PLAYWRIGHT_CORE=/caminho/para/node_modules/playwright-core
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { labelCollisions, nestedParentheses, nomenclature, readableText } from "./nomenclature.mjs";
import { root, startServer } from "./static-server.mjs";
import { plainTerms } from "../engine/core/terms.js";

const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_CORE || "playwright-core");

const SLUG = "eletronica-sintetizadores";
const KEY = `micro-cursos:${SLUG}:progress`;
const FIXTURE = "curso-minimo";
const PUBLISHED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; // lições que devem estar publicadas
const shots = path.join(root, "engine", "screenshots");
const courseShots = path.join(root, "courses", SLUG, "screenshots"); // capturas das Lições 2–10
for (const dir of [shots, courseShots]) fs.mkdirSync(dir, { recursive: true });

let failures = 0;
function check(condition, message, detail) {
  if (!condition) failures++;
  console.log(`  ${condition ? "✓" : "✗"} ${message}${condition || detail === undefined ? "" : ` (obtido: ${typeof detail === "string" ? detail : JSON.stringify(detail)})`}`);
}
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const filesIn = (dir) => fs.readdirSync(path.join(root, dir), { recursive: true }).map((file) => path.join(dir, file));

/* ---------- Dados e fronteira motor/curso (sem browser) ---------- */

const manifest = readJson("courses/index.json");
const course = readJson(`courses/${SLUG}/course.json`);
const glossary = readJson(`courses/${SLUG}/glossary.json`);
const { terms } = glossary;
const published = course.lessons.filter((lesson) => lesson.status === "published");
const phase = (n) => course.lessons.filter((lesson) => lesson.phase === n);

console.log("dados do curso");
check(manifest.courses.filter((c) => c.default).length === 1 && manifest.courses.every((c) => c.slug && c.title && c.summary), "courses/index.json: slug, title, summary e um só default");
check(course.lessons.length === 40 && course.lessons.every((lesson, i) => lesson.number === i + 1), "40 lições numeradas de 1 a 40", course.lessons.map((l) => l.number));
check([1, 2, 3, 4].every((n) => phase(n).length === 10), "4 fases com 10 lições cada");
check(published.map((l) => l.number).join() === PUBLISHED.join(), `publicadas: só as lições ${PUBLISHED.join(", ")}`, published.map((l) => l.number));
check(course.lessons.slice(10).every((l) => l.status === "coming-soon" && l.file === null && l.diagramId === null && l.diagramModule === null), "as Lições 11–40 continuam “Em breve”, sem ficheiros");
check(course.lessons.every((l) => l.status === "published" ? l.file && l.diagramId && l.diagramModule : !l.file && !l.diagramId && !l.diagramModule), "publicadas têm file, diagramId e diagramModule; as restantes não têm nenhum");
check(course.lessons.filter((l) => l.synthesis).every((l) => l.number === l.synthesis * 5) && course.lessons[4].synthesis === 1 && course.lessons[9].synthesis === 2, "as Lições 5 e 10 são as Sínteses 1 e 2");
check(new Set(terms.map((t) => t.id)).size === terms.length && new Set(terms.map((t) => t.en.toLowerCase())).size === terms.length && terms.every((t) => t.en && t.pt && t.definition), "glossário: ids e termos EN únicos, com EN, PT e definição");
for (const lesson of published) {
  const raw = fs.readFileSync(path.join(root, "courses", SLUG, lesson.file), "utf8");
  const { blocks, ...meta } = JSON.parse(raw);
  const used = [...raw.matchAll(/\[\[([a-z0-9-]+)/g)].map((m) => m[1]).concat(blocks.mentalModel.terms.map((t) => t.term));
  const missing = used.filter((id) => !terms.some((t) => t.id === id));
  check(meta.number === lesson.number && meta.slug === lesson.slug, `Lição ${lesson.number}: ficheiro corresponde ao course.json`);
  check(Object.keys(blocks).join() === "mentalModel,applications,diagram,check" && blocks.mentalModel.terms.length === 3 && blocks.applications.items.length === 2 && blocks.diagram.fallback && blocks.check.answer.length, `Lição ${lesson.number}: 4 blocos completos (3 termos, 2 ligações, fallback, resposta)`);
  check(!missing.length, `Lição ${lesson.number}: todos os termos destacados existem no glossário`, missing);
  const module = fs.readFileSync(path.join(root, "courses", SLUG, lesson.diagramModule), "utf8");
  const missingInDiagram = [...module.matchAll(/\[\[([a-z][a-z0-9-]*)[\]|]/g)].map((m) => m[1]).filter((id) => !terms.some((t) => t.id === id));
  check(lesson.diagramModule === `diagrams/${lesson.diagramId}.js` && /from "\.\/lib\/terms\.js"/.test(module) && module.includes("[[") && !missingInDiagram.length, `Lição ${lesson.number}: ${lesson.diagramId} só usa termos do glossário`, missingInDiagram);
  const { exercise } = meta;
  check(Boolean(exercise) === Boolean(lesson.synthesis) && !/mini-exercício opcional ·/i.test(JSON.stringify(blocks)), `Lição ${lesson.number}: ${lesson.synthesis ? "Síntese com mini-exercício no bloco próprio" : "sem mini-exercício"}`);
  if (exercise) {
    const minutes = exercise.steps.map((step) => step.minutes);
    check(exercise.minutes === 20 && minutes.length >= 3 && minutes.reduce((a, b) => a + b, 0) === 20 && exercise.materials.length >= 5 && exercise.safety && exercise.steps.every((step) => step.title && step.text), `Lição ${lesson.number}: mini-exercício com material, segurança e passos que somam 20 min`, minutes);
  }
}
// Contas da verificação prática da Lição 3: a queda entre um e dois VCO.
const drop = Math.round((5 * 100 / 101 - 5 * 50 / 51) * 1000);
check(drop === 49 && readJson(`courses/${SLUG}/${published[2].file}`).blocks.check.answer.some((t) => t.includes(`São menos ${drop} mV`)), "Lição 3: 5×100/101 − 5×50/51 = 49 mV");
const { formatters } = await import(`../courses/${SLUG}/diagrams/lib/kit.js`);
const { volts } = formatters("pt-PT");
const around = Array.from({ length: 401 }, (_, i) => (i - 200) / 1000); // de −0,2 V a 0,2 V, de 1 em 1 mV
check(around.every((v) => !/−0,0 /.test(volts(v)) && volts(v).startsWith("−") === (v <= -0.05)), "volts() nunca mostra “−0,0 V” e mantém o sinal a partir de −0,05 V", around.map(volts).filter((t) => /−0,0 /.test(t)));
check([-9, -0.06, -0.05, -0.045, -0.04, -0, 0, 0.05, 9].map(volts).join(" | ") === "−9,0 V | −0,1 V | −0,1 V | 0,0 V | 0,0 V | 0,0 V | 0,0 V | 0,1 V | 9,0 V", "volts(): valores à volta de zero", [-9, -0.06, -0.05, -0.045, -0.04, -0, 0, 0.05, 9].map(volts));
const courseText = filesIn(`courses/${SLUG}`).filter((f) => /\.(json|js)$/.test(f)).map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n");
const badUnits = courseText.match(/\d(?:mA|kΩ|Ω|mAh)(?!\p{L})|\d\.\d+ (?:V|mA|kΩ|Ω)/gu);
check(!badUnits, "números em pt-PT: espaço antes da unidade e vírgula decimal", badUnits);
// Os ids em [[capacitor]] não são texto para o aluno: o motor mostra o nome do glossário.
const brazilian = courseText.replace(/\[\[[a-z0-9-]+/g, "[[").match(/(?<!\p{L})(?:tela|arquivo|usuário|você|capacitor(?!")|elétrons|registrar|contato)(?!\p{L})/giu)?.filter((w) => w !== "Capacitor");
check(!brazilian?.length, "sem formas pt-BR conhecidas", brazilian);

// "carril" é a palavra do curso; "barramento" só existe como sinónimo no glossário.
const busbars = filesIn(`courses/${SLUG}`).filter((f) => /\.(json|js|svg)$/.test(f)).flatMap((f) => fs.readFileSync(path.join(root, f), "utf8").split("\n").filter((line) => /barramento/i.test(line)));
check(busbars.length === 1 && busbars[0].includes('"id": "power-rail"') && terms.find((t) => t.id === "power-rail").pt === "carril", "“carril” em todo o curso; “barramento” só na definição de power-rail", busbars);

/* Nomenclatura: cada termo da tabela (glossary.json) aparece sempre como "português (English)". */
const misnamed = nomenclature(glossary);
const byId = new Map(terms.map((term) => [term.id, term]));
const samples = {
  "A tensão (Voltage) sobe e as resistências (Resistors) aquecem. Tensão de Controlo (CV): 5 V no LED e no jack.": 0,
  "A tensão sobe.": 1, "A Voltage sobe.": 1, "Tensão (Current)": 2, "O LED (LED) acende.": 1, "O CV do VCO": 2, "Reguladores de Tensão": 1, "O pot e o regulador": 2, "Liga a fonte.": 1, "Placa de Ensaio (breadboard)": 2,
};
const misjudged = Object.entries(samples).filter(([sample, count]) => misnamed(sample).length !== count).map(([sample, count]) => ({ sample, count, found: misnamed(sample) }));
check(!misjudged.length, `nomenclatura: o verificador acerta em ${Object.keys(samples).length} exemplos certos e errados`, misjudged);
const nesting = { "Repara na corrente (Current), que sobe.": 0, "Vc = 5 V × (1 − e^(−t/τ))": 0, "(R1 × R2) / (R1 + R2)": 0, "a velocidade (a corrente (Current)) sobe": 1, "(o LED (Light) e a carga (Load))": 2 };
check(Object.entries(nesting).every(([sample, count]) => nestedParentheses(sample).length === count), "parêntesis dentro de parêntesis: o verificador acerta nos exemplos e ignora fórmulas");
// Campos que não são texto para o aluno, ou que são a própria tabela.
const NOT_PROSE = new Set(["id", "slug", "file", "status", "lang", "diagramId", "diagramModule", "icon", "term", "show", "unit", "pt", "en", "enLong", "forms", "avoid", "names"]);
const proseOf = (value, where = "") => (typeof value === "string" ? [[where, value]]
  : Object.entries(value ?? {}).filter(([key]) => !NOT_PROSE.has(key)).flatMap(([key, inner]) => proseOf(inner, `${where}.${key}`)));
for (const file of ["courses/index.json", ...["course.json", "glossary.json", ...published.map((l) => l.file)].map((f) => `courses/${SLUG}/${f}`)]) {
  const prose = proseOf(readJson(file));
  const problems = prose.flatMap(([where, value]) => misnamed(plainTerms(value, byId).replaceAll("**", "")).map((problem) => `${where} ${problem}`));
  check(!problems.length, `nomenclatura: ${file} (${prose.length} textos)`, problems);
  const nested = prose.flatMap(([where, value]) => nestedParentheses(plainTerms(value, byId)).map((problem) => `${where} ${problem}`));
  check(!nested.length, `sem parêntesis dentro de parêntesis: ${file}`, nested);
}

const cardTitles = published.flatMap((l) => readJson(`courses/${SLUG}/${l.file}`).blocks.applications.items.map((item) => item.title));
check(new Set(cardTitles).size === cardTitles.length, `${cardTitles.length} ligações ao áudio sem títulos repetidos`, cardTitles);

// O motor não pode mencionar nada de um curso concreto: slugs, títulos, ids ou termos.
const engineFiles = filesIn("engine").filter((f) => /\.(js|css|html)$/.test(f));
const words = [
  ...manifest.courses.flatMap((c) => [c.slug, c.title]), ...course.phases.map((p) => p.title),
  ...course.lessons.flatMap((l) => [l.slug, l.title, l.diagramId, l.diagramModule, l.file]),
  ...[...terms, ...glossary.names].flatMap((t) => [t.en, t.pt]), "sintetizador", "sintetizadores", "Sintetizadores", "eletrónica", "pedal", "pilha",
].filter(Boolean);
const leaks = engineFiles.flatMap((file) => {
  const text = fs.readFileSync(path.join(root, file), "utf8").replace(/\bcursor:/g, ""); // a propriedade CSS não é um termo do curso
  return [...new Set(words)].filter((w) => new RegExp(`(?<![\\p{L}\\d-])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\d-])`, "u").test(text)).map((w) => `${file}: ${w}`);
});
check(engineFiles.length > 10 && !leaks.length, `§7.12: nenhum dos ${engineFiles.length} ficheiros do motor menciona conteúdo de curso`, leaks);

/* ---------- Browser ---------- */

// A fixture é registada apenas no manifesto; engine/ é servido tal como está no disco.
const { origin, close } = await startServer({
  resolve(pathname) {
    if (pathname === "/fixture/courses/index.json") return { json: { courses: [...manifest.courses, { slug: FIXTURE, title: "Curso mínimo", summary: "Fixture de teste." }] } };
    if (pathname.startsWith(`/fixture/courses/${FIXTURE}/`)) return path.join(root, "scripts/fixtures/courses", pathname.slice("/fixture/courses/".length));
    if (pathname.startsWith("/fixture/")) return path.join(root, pathname.slice("/fixture".length));
    return null;
  },
});
const app = `${origin}/engine/`;
const fixtureApp = `${origin}/fixture/engine/`;
const browser = await pw.chromium.launch();

/* ---------- Path traversal ---------- */

// http.get envia o caminho tal como está; fetch() e o browser normalizariam os "..".
const rawStatus = (requestPath) => new Promise((done, fail) => {
  http.get({ host: "127.0.0.1", port: new URL(origin).port, path: requestPath }, (response) => { response.resume(); done(response.statusCode); }).on("error", fail);
});
console.log("\nservidor estático: path traversal");
const inCourse = `/courses/${SLUG}`;
check((await rawStatus(`${inCourse}/course.json`)) === 200 && (await rawStatus(`${inCourse}/course.json?x=%2f`)) === 200, "ficheiros normais respondem 200, mesmo com %2f na query");
for (const attack of [
  `${inCourse}/..%2f..%2fpackage.json`, `${inCourse}/..%2F..%2Fpackage.json`, `${inCourse}/%2e%2e%2f%2e%2e%2fpackage.json`,
  `${inCourse}/..%5c..%5cpackage.json`, `${inCourse}/..%5C..%5Cpackage.json`, `${inCourse}/..%2f..%2fscripts/fixtures/courses/${FIXTURE}/diagrams/counter.js`,
  "/..%2f..%2f..%2f..%2f..%2f..%2f..%2f..%2fetc/passwd",
]) {
  const status = await rawStatus(attack);
  check(status === 400, `400 ${attack}`, String(status));
}
for (const attack of ["/../../../../../../../../../../etc/passwd", "/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/etc/passwd", "/..\\..\\..\\..\\..\\..\\..\\..\\etc\\passwd", "/..%252f..%252fetc/passwd", "/package.json%00.js"]) {
  const status = await rawStatus(attack);
  check(status === 404, `404 ${attack}`, String(status));
}

// Instrumentação feita de fora, para não haver código de teste no motor nem no diagrama.
function instrument() {
  const probe = (window.__probe = { frames: new Set(), audio: [] });
  const request = window.requestAnimationFrame.bind(window), cancel = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) => {
    const id = request((time) => { probe.frames.delete(id); callback(time); });
    probe.frames.add(id);
    return id;
  };
  window.cancelAnimationFrame = (id) => { probe.frames.delete(id); cancel(id); };
  window.AudioContext = class extends window.AudioContext {
    constructor(...args) { super(...args); probe.audio.push(this); }
  };
}
const blockStorage = () => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("bloqueado", "SecurityError"); } });
const fullStorage = () => { Storage.prototype.setItem = () => { throw new DOMException("cheio", "QuotaExceededError"); }; };

/* Abre uma página limpa, corre o cenário e confirma sempre: consola, rede, tipos de letra, estilo e largura. */
async function scenario(name, width, { url, init = [], routes = {}, reducedMotion = "no-preference", expected = [] }, run) {
  console.log(`\n${name} @ ${width}px`);
  const context = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 844 }, deviceScaleFactor: width > 600 ? 1 : 2, reducedMotion });
  const page = await context.newPage();
  const problems = [], external = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !expected.some((ok) => ok(m))) problems.push(`[${m.type()}] ${m.text()} ${m.location().url}`); });
  page.on("pageerror", (error) => problems.push(`[pageerror] ${error}`));
  page.on("request", (request) => { if (!request.url().startsWith(origin) && !request.url().startsWith("data:")) external.push(request.url()); });
  await page.addInitScript(instrument);
  for (const script of init) await page.addInitScript(script);
  for (const [pattern, handler] of Object.entries(routes)) await page.route(pattern, handler);
  try {
    await page.goto(url, { waitUntil: "networkidle" });
    await page.locator("#app h1").waitFor();
    await run(page, context);
    await checkStyle(page);
  } catch (error) {
    check(false, "cenário completo", String(error).split("\n").slice(0, 4).join(" "));
  }
  check(!problems.length, "0 erros, 0 avisos de consola e 0 pageerror", problems);
  check(!external.length, "0 pedidos de rede externos", external);
  await context.close();
}

async function checkStyle(page) {
  const style = await page.evaluate(async () => {
    await document.fonts.ready;
    const css = (selector) => getComputedStyle(document.querySelector(selector));
    const all = [...document.querySelectorAll("body *")].filter((el) => !(el instanceof SVGElement));
    return {
      plex: ["IBM Plex Sans", "IBM Plex Mono"].every((family) => [...document.fonts].some((f) => f.family.replaceAll('"', "") === family && f.status === "loaded")),
      family: css("body").fontFamily, background: css("body").backgroundColor,
      accent: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
      rounded: all.filter((el) => getComputedStyle(el).borderTopLeftRadius !== "0px" && !el.matches("input[type=range]")).length,
      shadows: all.filter((el) => getComputedStyle(el).boxShadow !== "none").length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  check(style.plex && /^"IBM Plex Sans"/.test(style.family), "IBM Plex Sans e Mono carregadas localmente", style);
  check(style.background === "rgb(255, 255, 255)" && style.accent === "#0f62fe" && !style.rounded && !style.shadows, "estilo A · Manual: branco, #0f62fe, cantos retos, sem sombras", style);
  check(style.overflow <= 0, "sem scroll horizontal", `${style.overflow}px`);
}

const text = (page, selector) => page.locator(selector).first().textContent();
const plain = async (page, selector) => (await text(page, selector)).replaceAll("\u00a0", " "); // sem espaços inseparáveis
const heading = (page) => text(page, "#app h1");
const setRange = (page, selector, value) => page.locator(selector).evaluate((el, v) => { el.value = String(v); el.dispatchEvent(new Event("input", { bubbles: true })); }, value);
const dots = (page) => page.evaluate(() => [...document.querySelectorAll(".ol-dots circle")].map((c) => `${c.getAttribute("cx")},${c.getAttribute("cy")}`).join("|"));
const frames = (page) => page.evaluate(() => window.__probe.frames.size);
const audioStates = (page) => page.evaluate(() => window.__probe.audio.map((context) => context.state));
const stored = (page, key = KEY) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const glossaryOpen = (page) => page.locator("#glossary").evaluate((el) => el.open);
const goTo = async (page, hash, title) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.locator("#app h1", { hasText: title }).waitFor(); };
const ready = (page) => page.locator('[data-diagram-card][data-state="ready"]').waitFor();
const fallback = (page) => page.locator('[data-diagram-card][data-state="fallback"]').waitFor();
async function screenshot(page, name, width, options = { fullPage: true }, dir = shots) {
  await page.mouse.move(0, 0); // sem :hover na imagem
  const clean = await page.evaluate(() => scrollY === 0 && !document.querySelector(".toast.show"));
  check(clean, `captura limpa: ${name}-${width}.png`);
  await page.screenshot({ path: path.join(dir, `${name}-${width}.png`), ...options });
}
// Capturas com movimento reduzido: os pontos ficam parados e as imagens são reprodutíveis.
const still = { reducedMotion: "reduce" };
const lessonTitle = published[0].title;
const lessonShot = (lesson) => `licao-${String(lesson.number).padStart(2, "0")}`;

// Caminhos que um course.json não pode usar, com o motivo.
const badPaths = {
  "vazio": "", "não é texto": 7, "../": "../../package.json", ".. a meio": "diagrams/../../../package.json", "..%2f": "..%2f..%2fpackage.json", "..%2F": "..%2F..%2Fpackage.json",
  "%2e%2e": "%2e%2e/%2e%2e/package.json", "%5c": "..%5c..%5cpackage.json", "\\": "..\\..\\package.json", "?": "diagrams/ohm-loop.js?x=1", "#": "diagrams/ohm-loop.js#x",
  "barra inicial": "/package.json", "//host": "//example.com/x.js", "URL https": "https://example.com/x.js", "data:": "data:text/javascript,export function mount(){}", "quebra de linha": "diagrams/ohm-loop.js\n",
};
const badSlugs = ["", "..", ".", "a/b", "..%2f..", "a\\b", "A", "a?b", "a#b", "https://example.com", `${SLUG}\n`, null];

async function restOfLessonWorks(page) {
  await page.locator('#bloco-1 .term').first().click();
  check(await glossaryOpen(page), "o glossário continua a abrir");
  await page.keyboard.press("Escape");
  await page.locator("#bloco-4 details.answer summary").click();
  check(await page.locator("#bloco-4 details.answer .a-body").isVisible(), "“Ver resposta” continua a funcionar");
  await page.locator("#done-btn").click();
  check((await page.locator("#done-btn").getAttribute("aria-pressed")) === "true", "“Marcar como concluída” continua a funcionar");
}

/* ---------- Diagramas das Lições 2–5 ---------- */

// Valores que nenhum diagrama pode mostrar, incluindo zeros negativos. innerHTML escreve o espaço inseparável como &nbsp;.
const IMPOSSIBLE = String.raw`NaN|Infinity|undefined|null|∞|[-−]0(?:,0+)?(?:\s|&nbsp;)`;

const click = (page, selector) => page.locator(selector).first().click();
const offsets = (page) => page.evaluate(() => [...document.querySelectorAll("[data-flow]")].map((p) => p.getAttribute("stroke-dashoffset")).join("|"));
const pressed = (page, selector) => page.locator(selector).first().getAttribute("aria-pressed");
const shown = (page, selector) => page.locator(selector).evaluate((el) => el.style.display !== "none");

/* O que cada diagrama tem de mostrar: valores confirmados à mão com a Lei de Ohm. */
const flowChecks = {
  async "led-budget"(page) {
    const read = () => plain(page, "[data-i]");
    const resistor = (index) => setRange(page, "[data-r]", index); // 0 = sem R; depois a série E12 desde 47 Ω
    check((await read()) === "14,9 mA" && /\(9,0 V − 2,0 V\) \/ 470 Ω = 14,9 mA/.test(await plain(page, "[data-formula]")), "(9 V − 2 V) / 470 Ω = 14,9 mA", await read());
    check((await plain(page, "[data-budget]")) === "9,0 V = 7,0 V na resistência (Resistor) + 2,0 V no LED", "a barra reparte 9 V = 7 V + 2 V", await plain(page, "[data-budget]"));
    await click(page, '[data-supply="12"]');
    await click(page, '[data-led="blue"]');
    await resistor(9);
    check((await plain(page, "[data-r-out]")) === "220 Ω" && (await read()) === "40,0 mA" && /queimado/.test(await text(page, "[data-svg-state]")) && (await page.locator(".diag-note.warn").count()) === 1 && (await shown(page, "[data-burnt]")), "cenário da lição: azul, 12 V, 220 Ω → 40,0 mA, queimado e com aviso", await read());
    await resistor(20);
    check((await plain(page, "[data-r-out]")) === "1,8 kΩ" && (await read()) === "4,89 mA" && !(await page.locator(".diag-note.warn").count()), "resposta da lição: 1,8 kΩ → 4,89 mA, sem aviso", await read());
    await click(page, "[data-pick]");
    check((await plain(page, "[data-r-out]")) === "1 kΩ" && (await read()) === "8,80 mA", "“Escolher R para 10 mA” → 1 kΩ (E12) → 8,80 mA", await read());
    await click(page, "[data-bypass]");
    check((await read()) === "sem limite" && (await pressed(page, "[data-bypass]")) === "true" && /queima/.test(await text(page, "[data-note]")), "sem resistência → “sem limite” e aviso, sem dividir por zero", await read());
    await click(page, "[data-bypass]");
    check((await read()) === "8,80 mA", "voltar a pôr a resistência repõe o valor anterior", await read());
    await click(page, '[data-supply="24"]');
    await click(page, '[data-led="red"]');
    check((await read()) === "22,0 mA" && /Acima de 20 mA/.test(await plain(page, "[data-note]")), "±12 V, vermelho, 1 kΩ → 22,0 mA com aviso", await read());
    await resistor(18);
    check(/dissipa 0,40 W/.test(await plain(page, "[data-note]")), "aviso de potência acima de 0,25 W", await plain(page, "[data-note]"));
    await setRange(page, "[data-v]", 2);
    check((await read()) === "0,00 mA" && /não ultrapassa/.test(await text(page, "[data-note]")) && (await page.locator("[data-pick]").isDisabled()), "fonte ≤ Forward Voltage → apagado e sem R a sugerir", await read());
    await setRange(page, "[data-v]", 0);
    check((await read()) === "0,00 mA" && /Sem tensão \(Voltage\)/.test(await text(page, "[data-note]")), "fonte a 0 V → 0,00 mA", await read());
    await click(page, "[data-reset]");
    check((await read()) === "14,9 mA", "Repor → 14,9 mA", await read());
    await page.locator("[data-v]").focus();
    await page.keyboard.press("ArrowRight");
    check((await plain(page, "[data-v-out]")) === "9,5 V", "sliders funcionam pelo teclado");
  },

  async "series-parallel"(page) {
    const read = () => plain(page, "[data-i]");
    const part = (topology, name) => plain(page, `[data-topology="${topology}"] [data-svg="${name}"]`);
    const parts = async (topology) => (await Promise.all(["r1-v", "r1-i", "r2-v", "r2-i"].map((name) => part(topology, name)))).join(" ");
    check((await read()) === "2,81 mA" && (await parts("series")) === "2,8 V 2,81 mA 6,2 V 2,81 mA", "série: 9 V / 3,2 kΩ = 2,81 mA nas duas; 2,8 V + 6,2 V", await parts("series"));
    await page.locator('button[data-pick="parallel"]').focus();
    await page.keyboard.press("Enter");
    check((await read()) === "13,1 mA" && (await parts("parallel")) === "9,0 V 9,00 mA 9,0 V 4,09 mA" && (await plain(page, "[data-svg-req]")) === "688 Ω", "paralelo (pelo teclado): 688 Ω, 9,0 V nas duas, 9,00 + 4,09 = 13,1 mA", await parts("parallel"));
    check(!(await shown(page, '[data-topology="series"]')) && (await shown(page, '[data-topology="parallel"]')), "só a topologia escolhida está visível");
    check((await plain(page, '[data-cell="series-r"]')) === "3,2 kΩ" && (await plain(page, '[data-cell="parallel-r"]')) === "688 Ω", "a tabela compara as duas ligações");
    await click(page, "[data-open]");
    check((await read()) === "9,00 mA" && (await part("parallel", "r1-i")) === "9,00 mA" && (await part("parallel", "r2-v")) === "desligada", "paralelo com R2 desligada: R1 continua a 9,00 mA", await read());
    await click(page, 'button[data-pick="series"]');
    check((await read()) === "0,00 mA" && (await plain(page, "[data-svg-req]")) === "aberto" && (await part("series", "r1-i")) === "0,00 mA", "série com R2 desligada: para tudo", await read());
    await click(page, "[data-reset]");
    await click(page, 'button[data-pick="parallel"]');
    await setRange(page, "[data-r1]", 0);
    await setRange(page, "[data-r2]", 0);
    await setRange(page, "[data-v]", 12);
    check((await read()) === "240 mA" && (await plain(page, "[data-svg-req]")) === "50 Ω" && (await page.locator(".diag-note.warn").count()) === 1, "100 Ω ∥ 100 Ω a 12 V → 50 Ω, 240 mA com aviso", await read());
    await setRange(page, "[data-v]", 0);
    check((await read()) === "0,00 mA" && /Sem tensão \(Voltage\)/.test(await text(page, "[data-note]")), "pilha a 0 V → 0,00 mA", await read());
    await click(page, "[data-reset]");
    check((await read()) === "2,81 mA" && (await pressed(page, 'button[data-pick="series"]')) === "true", "Repor → série, 2,81 mA", await read());
  },

  async "schematic-xray"(page) {
    const nodes = async () => `${await plain(page, '[data-node="vcc"]')} ${await plain(page, '[data-node="mid"]')}`;
    const highlighted = () => page.locator(".sx-on").evaluateAll((groups) => groups.map((g) => g.dataset.part).join());
    check((await nodes()) === "9,0 V 2,0 V" && /7,00 mA/.test(await plain(page, "[data-note]")), "certo: nós a 9,0 V e 2,0 V, 7,00 mA", await nodes());
    for (const name of ["battery", "resistor", "led", "vcc", "mid", "gnd"]) {
      await click(page, `button[data-pick="${name}"]`);
      check((await highlighted()) === `${name},${name}` && (await pressed(page, `button[data-pick="${name}"]`)) === "true", `“${await text(page, `button[data-pick="${name}"]`)}” fica destacado nos dois desenhos`, await highlighted());
    }
    const drawing = page.locator(".sx-pair figure:last-child svg");
    const scale = (await drawing.boundingBox()).width / 300; // viewBox de 300 de largura; a resistência está em (160, 70)
    await drawing.click({ position: { x: 160 * scale, y: 70 * scale } });
    check((await highlighted()) === "resistor,resistor" && (await plain(page, "[data-reading]")) === "7,0 V", "clicar no esquema destaca também na montagem: 7,0 V na resistência", await highlighted());
    await click(page, 'button[data-pick="mid"]');
    await click(page, "[data-flip-led]");
    check((await nodes()) === "9,0 V 9,0 V" && (await plain(page, "[data-reading]")) === "9,0 V" && (await text(page, '[data-leg="left"]')) === "K", "LED virado → 9 V dos dois lados da resistência (cenário da lição)", await nodes());
    await click(page, "[data-flip-battery]");
    check((await nodes()) === "−9,0 V −2,0 V" && /anulam/.test(await text(page, "[data-note]")), "pilha e LED invertidos → −9,0 V e −2,0 V, volta a conduzir", await nodes());
    await click(page, "[data-flip-led]");
    check((await nodes()) === "−9,0 V −9,0 V" && (await text(page, '[data-sign="left"]')) === "−" && (await page.locator(".diag-note.warn").count()) === 1, "só a pilha invertida → −9,0 V e aviso", await nodes());
    await page.locator("[data-reset]").focus();
    await page.keyboard.press("Enter");
    check((await nodes()) === "9,0 V 2,0 V" && (await highlighted()) === "gnd,gnd", "Repor pelo teclado", await nodes());
  },

  async "breadboard-xray"(page) {
    const read = () => plain(page, "[data-i]");
    check((await read()) === "1,28 mA" && /470 Ω \+ 5 kΩ/.test(await plain(page, "[data-formula]")), "dimmer a meio: 7 V / 5,47 kΩ = 1,28 mA", await read());
    await setRange(page, "[data-k]", 100);
    check((await read()) === "14,9 mA" && (await plain(page, "[data-k-out]")) === "0 Ω", "máximo: 0 Ω, limitado pelos 470 Ω a 14,9 mA", await read());
    await setRange(page, "[data-k]", 0);
    check((await read()) === "0,67 mA" && (await plain(page, "[data-k-out]")) === "10 kΩ", "mínimo: 10 kΩ → 0,67 mA", await read());
    await setRange(page, "[data-k]", 50);
    const strips = await page.locator("[data-strip]").count();
    check(strips === 38 && /Coluna 8, a–e/.test(await text(page, "[data-s-out]")) && /cerca de 8,4 V/.test(await plain(page, "[data-s-info]")), "38 tiras (2 carris + 18 colunas × 2); coluna 8 a 8,4 V", await plain(page, "[data-s-info]"));
    await page.locator("[data-s]").focus();
    await page.keyboard.press("ArrowRight");
    check(/Coluna 9, a–e/.test(await text(page, "[data-s-out]")) && /Nada ligado/.test(await text(page, "[data-s-info]")), "tiras exploráveis pelo teclado");
    await page.locator('[data-hit="0"]').click({ position: { x: 100, y: 5 } });
    check((await text(page, "[data-s-out]")) === "Carril (Power Rail) +" && (await page.locator(".bx-on").getAttribute("data-strip")) === "0", "clicar num furo examina a tira", await text(page, "[data-s-out]"));
    await click(page, "[data-xray]");
    check((await page.locator("[data-strip]").evaluateAll((s) => s.filter((r) => getComputedStyle(r).display !== "none").length)) === 1, "Raio-X desligado: só fica a tira examinada");
    await click(page, "[data-xray]");
    check((await page.locator("[data-strip]").evaluateAll((s) => s.filter((r) => getComputedStyle(r).display !== "none").length)) === strips, "Raio-X ligado: vêem-se todas as tiras");
    await click(page, '[data-fault="open"]');
    await setRange(page, "[data-s]", 8);
    check((await read()) === "0,00 mA" && /circuito aberto \(Open Circuit\)/i.test(await text(page, "[data-note]")) && /9,0 V/.test(await plain(page, "[data-s-info]")), "coluna errada → 0,00 mA, 9 V na coluna 7 (cenário da lição)", await plain(page, "[data-s-info]"));
    await click(page, '[data-fault="short"]');
    check((await read()) === "0,00 mA" && /1,65 mA/.test(await plain(page, "[data-formula]")) && (await shown(page, '[data-led="short"]')) && !(await shown(page, '[data-led="none"]')), "LED numa só coluna → apagado, 1,65 mA na pilha", await plain(page, "[data-formula]"));
    await click(page, "[data-reset]");
    check((await read()) === "1,28 mA", "Repor → 1,28 mA", await read());

    // Resultados esperados do exercício: contas a partir dos componentes, iguais ao diagrama e ao texto da lição.
    const expected = readJson(`courses/${SLUG}/${published[4].file}`).exercise.answer.join(" ");
    const measure = async (column) => { await setRange(page, "[data-s]", column + 1); return Number((await plain(page, "[data-s-info]")).match(/cerca de ([\d,]+) V/)?.[1].replace(",", ".")); };
    for (const [knob, pot, stated] of [[0, 10000, "8,7 V"], [50, 5000, "8,4 V"], [100, 0, "2 V"]]) {
      await setRange(page, "[data-k]", knob);
      const column8 = 9 - ((9 - 2) / (470 + pot)) * 470;
      const seen = [await measure(3), await measure(8), await measure(10)];
      check(seen.join() === [9, Number(column8.toFixed(1)), 2].join() && Number(stated.replace(" V", "").replace(",", ".")) === seen[1] && expected.includes(stated), `exercício, potenciómetro a ${pot} Ω: colunas 3, 8 e 10 = 9 V, ${stated} e 2 V`, seen);
    }
    await click(page, '[data-fault="open"]');
    const broken = [await measure(3), await measure(7), await measure(8), await measure(10)];
    check(broken.join() === "9,9,0,0" && /coluna 7 fica a 9 V, e as colunas 8 e 10 descem para 0 V/.test(expected), "exercício, avaria da coluna 7: 9 V nas colunas 3 e 7, 0 V na 8 e na 10", broken);
    await click(page, "[data-reset]");

    // Cada passo do mini-exercício mostra a sua tira, também pelo teclado.
    const buttons = page.locator("#exercicio [data-show]");
    const shownStrips = [];
    for (let i = 0; i < (await buttons.count()); i++) {
      await buttons.nth(i).focus();
      await page.keyboard.press("Enter");
      const seen = await page.locator("[data-board]").evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; });
      const focused = await buttons.nth(i).evaluate((el) => document.activeElement === el);
      shownStrips.push(`${await text(page, "[data-s-out]")}${seen && focused ? "" : " (fora do ecrã ou foco perdido)"}`);
    }
    check(shownStrips.join(" | ") === "Carril (Power Rail) + | Coluna 3, a–e | Coluna 8, a–e | Coluna 14, a–e | Coluna 10, a–e | Coluna 7, a–e", "“Ver no diagrama” mostra a tira de cada passo e mantém o foco no botão", shownStrips);
  },
};

/* Leva todos os sliders aos extremos e carrega em todos os botões, à procura de valores impossíveis. */
const sweepFlow = (page) => page.evaluate((pattern) => {
  const element = document.querySelector("[data-diagram]");
  const ranges = [...element.querySelectorAll("input[type=range]")];
  const buttons = [...element.querySelectorAll("button:not(.term):not([data-reset])")];
  const bad = new Set();
  let states = 0, overflow = 0;
  const inspect = (label) => {
    states++;
    const found = element.innerHTML.match(new RegExp(pattern));
    if (found) bad.add(`${label}: ${found[0]}`);
    overflow = Math.max(overflow, document.documentElement.scrollWidth - document.documentElement.clientWidth);
  };
  for (let combo = 0; combo < 3 ** ranges.length; combo++) {
    ranges.forEach((range, i) => {
      const step = Math.floor(combo / 3 ** i) % 3;
      range.value = [range.min, (Number(range.min) + Number(range.max)) / 2, range.max][step];
      range.dispatchEvent(new Event("input", { bubbles: true }));
    });
    inspect(`extremos ${combo}`);
    for (const button of buttons) { button.click(); inspect(`${combo} + ${button.textContent}`); }
  }
  element.querySelector("[data-reset]").click();
  scrollTo(0, 0);
  return { bad: [...bad], states, overflow };
}, IMPOSSIBLE);

const lifecycleOf = (page, module) => page.evaluate(async (url) => {
  const { mount } = await import(url);
  const element = document.querySelector("[data-diagram]");
  const options = { lang: "pt-PT", reducedMotion: false, audio: true };
  const instance = mount(element, options);
  const result = { sameInstance: instance === mount(element, options), framesBefore: window.__probe.frames.size };
  const old = [...element.children], markup = () => old.map((el) => el.outerHTML).join("");
  const controls = [...element.querySelectorAll("input[type=range], button:not(.term)")];
  const use = () => controls.forEach((el) => { if (el.type === "range") { el.value = el.max; el.dispatchEvent(new Event("input", { bubbles: true })); } else el.click(); });
  use(); // deixa um anúncio (temporizador) pendente
  instance.destroy();
  instance.destroy();
  result.empty = element.childNodes.length === 0;
  result.framesAfter = window.__probe.frames.size;
  controls.filter((el) => el.type === "range").forEach((el) => { el.value = el.min; });
  const before = markup();
  controls.forEach((el) => { el.dispatchEvent(new Event("input", { bubbles: true })); el.click(); });
  element.dispatchEvent(new CustomEvent("diagram:show", { detail: "+" }));
  await new Promise((r) => setTimeout(r, 600));
  result.deaf = markup() === before;
  for (let i = 0; i < 3; i++) { const again = mount(element, options); mount(element, options); if (i < 2) { again.destroy(); again.destroy(); } }
  instance.destroy(); // a instância antiga não pode afetar a nova
  result.grids = element.querySelectorAll(".diagram-grid").length;
  result.framesRemounted = window.__probe.frames.size;
  result.audio = window.__probe.audio.length;
  // Sem opções também monta, e um elemento já vazio não dá erro.
  const spare = document.createElement("div");
  document.body.append(spare);
  const bare = mount(spare);
  result.bare = spare.querySelectorAll(".diagram-grid").length === 1;
  bare.destroy();
  spare.remove();
  result.framesEnd = window.__probe.frames.size;
  return result;
}, `${origin}/courses/${SLUG}/${module}`);

/* ---------- Lições 6–10: controlos de cada diagrama ---------- */

const main = (page) => text(page, "[data-main]");
const expectMain = async (page, expected, message) => check((await main(page)) === expected, `${message} → ${expected}`, await main(page));
const near = async (page, expected, tolerance, message) => {
  const value = Number((await main(page)).replace(" V", "").replace(",", "."));
  check(Math.abs(value - expected) <= tolerance, message, await main(page));
};

const loopChecks = {
  async "pot-taper"(page) {
    await expectMain(page, "2,50 V", "B, 50%, 5 V");
    check(/66% \(−6,0 dB\)/.test(await text(page, "[data-svg-loud]")), "metade da tensão = −6,0 dB ≈ 66% do volume", await text(page, "[data-svg-loud]"));
    await page.locator('[data-taper="A"]').click();
    await expectMain(page, "0,50 V", "A, 50%, 5 V");
    check(/25% \(−20,0 dB\)/.test(await text(page, "[data-svg-loud]")) && (await pressed(page, '[data-taper="A"]')) === "true" && (await pressed(page, '[data-taper="B"]')) === "false", "curva A: −20,0 dB ≈ 25%, e só um botão ativo");
    await setRange(page, "[data-rotation]", 0);
    check((await main(page)) === "0,00 V" && (await text(page, "[data-svg-loud]")) === "silêncio", "0% → 0,00 V e “silêncio”, sem −∞ dB", await text(page, "[data-svg-loud]"));
    await setRange(page, "[data-rotation]", 100);
    await setRange(page, "[data-vin]", 12);
    await expectMain(page, "12,00 V", "100%, 12 V");
    await setRange(page, "[data-vin]", 0);
    check((await main(page)) === "0,00 V" && /não há nada para dividir/.test(await text(page, "[data-note]")), "Vin = 0 → 0,00 V com explicação");
    await page.locator("[data-reset]").click();
    await page.locator("[data-rotation]").focus();
    await page.keyboard.press("ArrowRight");
    await expectMain(page, "2,55 V", "Repor e seta do teclado (51%)");
  },
  async "rc-curve"(page) {
    await expectMain(page, "3,16 V", "t = τ, 5 V");
    check(/100 kΩ × 4,7 µF = 470 ms/.test(await plain(page, "[data-formula]")) && (await text(page, "[data-svg-fc]")) === "fc = 0,34 Hz", "τ = 470 ms e fc = 0,34 Hz", await plain(page, "[data-formula]"));
    check((await frames(page)) === 0, "em repouso não gasta frames");
    await setRange(page, "[data-t]", 3);
    await expectMain(page, "4,99 V", "t = 3 s");
    await page.locator("[data-gate]").click();
    await page.waitForTimeout(500);
    const falling = await main(page);
    check((await pressed(page, "[data-gate]")) === "false" && /libertação \(Release\)/.test(await text(page, "[data-note]")) && falling !== "4,99 V", "gate desligado → descarga animada", falling);
    await page.locator('[data-note] .term[data-term="release"]').click();
    check(await glossaryOpen(page), "os termos da nota abrem o glossário durante a animação");
    await page.keyboard.press("Escape");
    await setRange(page, "[data-t]", 0.47);
    check((await main(page)) === "1,84 V" && (await frames(page)) === 0, "arrastar t para a animação: 37% → 1,84 V", await main(page));
    await setRange(page, "[data-r]", 0);
    await setRange(page, "[data-c]", 0);
    check(/= 0,1 ms/.test(await plain(page, "[data-formula]")) && (await main(page)) === "0,00 V", "R e C mínimos → τ = 0,1 ms", await plain(page, "[data-formula]"));
    await setRange(page, "[data-r]", 600);
    await setRange(page, "[data-c]", 6);
    check(/1 MΩ × 10 µF = 10 s/.test(await plain(page, "[data-formula]")), "R e C máximos → τ = 10 s", await plain(page, "[data-formula]"));
    await page.locator("[data-reset]").click();
    await expectMain(page, "3,16 V", "Repor");
  },
  async "switching-jack"(page) {
    await expectMain(page, "Onda em dente de serra (Sawtooth Wave)", "sem cabo, normalizado");
    await page.locator('[data-wave="square"]').click();
    await expectMain(page, "Onda quadrada (Square Wave)", "SPDT na outra posição");
    await page.locator("[data-plug]").click();
    check((await main(page)) === "Sinal externo" && /contacto normal \(Normal Contact\) aberto/.test(await text(page, "[data-formula]")), "ficha inserida → sinal externo, contacto normal aberto", await main(page));
    await page.locator("[data-external]").click();
    check((await main(page)) === "Silêncio" && /outra ponta/.test(await text(page, "[data-note]")), "cabo solto na outra ponta → silêncio", await main(page));
    await page.waitForTimeout(100);
    check((await frames(page)) === 0, "em silêncio a animação para");
    await page.locator("[data-svg-jack]").click();
    await expectMain(page, "Onda quadrada (Square Wave)", "clicar no jack do desenho retira a ficha");
    await page.locator("[data-spst]").click();
    await expectMain(page, "Silêncio", "SPST aberto");
    await page.waitForTimeout(100);
    check((await main(page)) === "Silêncio", "o SPST mantém a posição");
    await page.locator("[data-spst]").click();
    await page.locator("[data-kill]").hover();
    await page.mouse.down();
    const held = [await main(page), await pressed(page, "[data-kill]")];
    await page.mouse.move(2, 2);
    await page.mouse.up(); // largar fora do botão também conta
    check(held.join() === "Silêncio,true" && (await main(page)) === "Onda quadrada (Square Wave)" && (await pressed(page, "[data-kill]")) === "false", "botão momentâneo com o rato: só corta enquanto premido", held);
    await page.locator("[data-kill]").focus();
    for (const key of ["Space", "Enter"]) {
      await page.keyboard.down(key);
      const down = await main(page);
      await page.keyboard.up(key);
      check(down === "Silêncio" && (await main(page)) === "Onda quadrada (Square Wave)", `botão momentâneo com ${key}`, down);
    }
    await page.locator("[data-reset]").click();
    await expectMain(page, "Onda em dente de serra (Sawtooth Wave)", "Repor");
  },
  async "power-stage"(page) {
    const formula = () => plain(page, "[data-formula]"), note = () => text(page, "[data-note]");
    check((await main(page)) === "5,0 V" && /0,58 W → 63 °C/.test(await formula()), "12 V, 7805, 100 mA → 5,0 V, 0,58 W, 63 °C", await formula());
    await setRange(page, "[data-load]", 300);
    await setRange(page, "[data-cap]", 4);
    check((await main(page)) === "0,0 V" && /Quente demais/.test(await note()) && (await page.locator(".diag-note.warn").count()) === 1, "300 mA sem dissipador → proteção térmica", await note());
    await page.locator("[data-heatsink]").click();
    check((await main(page)) === "5,0 V", "com dissipador volta a regular", await main(page));
    await page.locator("[data-reset]").click();
    await setRange(page, "[data-vin]", 7);
    check(/Fora de regulação/.test(await note()) && (await main(page)) === "3,3 V", "Vin = 7 V com díodo e ripple → fora de regulação", await main(page));
    await page.locator("[data-reset]").click();
    await page.locator('[data-regulator="7812"]').click();
    check(/são precisos 14 V/.test((await note()).replaceAll("\u00a0", " ")), "7812 com 12 V avisa que precisa de 14 V", await note());
    await setRange(page, "[data-vin]", 18);
    await expectMain(page, "12,0 V", "7812 com 18 V");
    await page.locator('[data-regulator="dual"]').click();
    check((await main(page)) === "±12,0 V" && /por carril \(Power Rail\)/.test(await formula()), "Eurorack → ±12,0 V, potência por carril", await main(page));
    await page.locator("[data-reset]").click();
    await setRange(page, "[data-load]", 500);
    await setRange(page, "[data-cap]", 0);
    check(/ondulação residual \(Ripple\)/.test(await note()), "condensador pequeno e muita corrente → aviso de ripple", await note());
    await page.locator("[data-reset]").click();
    await page.locator("[data-polarity]").click();
    check((await main(page)) === "0,0 V" && /díodo \(Diode\) bloqueia/.test(await note()), "polaridade invertida com díodo → 0,0 V, nada se estraga", await note());
    await page.locator("[data-polarity]").click();
    await expectMain(page, "5,0 V", "polaridade corrigida");
    await page.locator('[data-diode="none"]').click();
    await page.locator("[data-polarity]").click();
    await page.locator("[data-polarity]").click();
    check((await main(page)) === "0,0 V" && /Fumo mágico/.test(await note()), "invertida sem díodo → avaria que fica mesmo depois de corrigir", await note());
    await page.locator("[data-reset]").click();
    await expectMain(page, "5,0 V", "Repor troca os componentes");
    await setRange(page, "[data-vin]", 0);
    await expectMain(page, "0,0 V", "Vin = 0");
  },
  async "mini-module-power"(page) {
    await near(page, 2.5, 0.01, "9 V, pot a 50% → 2,50 V");
    const springLive = () => page.locator("[data-svg-spring]").evaluate((el) => el.classList.contains("live"));
    await setRange(page, "[data-rotation]", 0);
    check(!(await springLive()), "pot a 0%, sem cabo → mola do jack apagada");
    await setRange(page, "[data-rotation]", 1);
    check(await springLive(), "pot acima de 0%, sem cabo → mola do jack acesa");
    await page.locator("[data-reset]").click();
    await page.waitForTimeout(700); // τ = 100 ms: a saída volta a 2,50 V
    await setRange(page, "[data-cap]", 4);
    await setRange(page, "[data-rotation]", 100);
    await near(page, 2.7, 0.35, "100 µF: a saída não salta quando o pot roda");
    await setRange(page, "[data-cap]", 0);
    await page.waitForTimeout(100);
    check((await main(page)) === "5,00 V" && /τ = 0 s/.test(await plain(page, "[data-formula]")), "sem condensador (τ = 0) → 5,00 V de imediato", await main(page));
    await setRange(page, "[data-vin]", 6.5);
    await page.waitForTimeout(100);
    check((await main(page)) === "4,20 V" && /pilha está fraca/.test(await text(page, "[data-note]")), "pilha a 6,5 V → 4,20 V, como na verificação prática", await main(page));
    await setRange(page, "[data-vin]", 0);
    await page.waitForTimeout(100);
    await expectMain(page, "0,00 V", "pilha a 0 V");
    await page.locator("[data-reset]").click();
    await page.locator("[data-polarity]").click();
    check(/díodo Schottky \(Schottky Diode\) bloqueia/.test(await text(page, "[data-note]")) && (await text(page, "[data-svg-rail]")) === "0,0 V", "pilha invertida → carril a 0,0 V");
    await page.locator("[data-reset]").click();
    await page.locator("[data-switch]").click();
    await page.waitForTimeout(1000);
    await near(page, 0, 0.05, "SPST desligado → o CV descarrega até perto de 0 V");
    check((await text(page, "[data-svg-hertz]")) === "parado", "sem carril o VCO para", await text(page, "[data-svg-hertz]"));
    await page.locator("[data-reset]").click();
    await setRange(page, "[data-cap]", 0);
    await page.locator("[data-plug]").click();
    const steps = new Set();
    for (let i = 0; i < 24; i++) { steps.add(await main(page)); await page.waitForTimeout(100); }
    check(["1,00 V", "2,00 V", "3,00 V", "4,00 V"].every((step) => steps.has(step)), "cabo no jack → manda o sequenciador externo (1, 3, 2, 4 V)", [...steps]);
    await page.locator("[data-reset]").click();
  },
};

/* Percorre todas as opções com os sliders nos extremos: nada pode mostrar valores impossíveis. */
const sweepLoop = (page) => page.evaluate((pattern) => {
  const element = document.querySelector("[data-diagram]");
  const ranges = [...element.querySelectorAll("input[type=range]")];
  const buttons = [...element.querySelectorAll("button.toggle:not([data-sound]):not([data-reset])")];
  const bad = new Set();
  let states = 0;
  const inspect = () => {
    states++;
    const found = element.innerHTML.match(new RegExp(pattern));
    if (found) bad.add(`${found[0]}: ${element.querySelector("[data-formula]").textContent}`);
  };
  const extremes = () => {
    for (let mask = 0; mask < 2 ** ranges.length; mask++) {
      ranges.forEach((range, i) => { range.value = mask & (1 << i) ? range.max : range.min; range.dispatchEvent(new Event("input", { bubbles: true })); inspect(); });
    }
    if (!ranges.length) inspect();
  };
  extremes();
  for (const first of buttons) {
    for (const second of buttons) { first.click(); extremes(); second.click(); extremes(); }
    element.querySelector("[data-reset]").click();
  }
  return { bad: [...bad], states };
}, IMPOSSIBLE);

/* Contrato do diagrama, com som ligado (se existir) e animação a correr. */
async function checkLifecycle(page, lesson) {
  const sound = page.locator("[data-sound]"), hasSound = (await sound.count()) === 1;
  if (hasSound) {
    check((await sound.getAttribute("aria-pressed")) === "false" && !(await audioStates(page)).length, "som desligado por omissão, sem AudioContext criado");
    await sound.click();
    await page.waitForFunction(() => window.__probe.audio[0]?.state === "running");
    check((await sound.getAttribute("aria-pressed")) === "true", "o som só liga com um clique");
  } else check(!(await audioStates(page)).length, "diagrama sem som: nenhum AudioContext");
  const result = await page.evaluate(async (module) => {
    const { mount } = await import(module);
    const element = document.querySelector("[data-diagram]");
    const options = { lang: "pt-PT", reducedMotion: false, audio: true };
    const poke = (rootNodes) => {
      for (const node of rootNodes.flatMap((n) => [...n.querySelectorAll("input, button")])) {
        if (node.matches("input")) { node.value = node.min; node.dispatchEvent(new Event("input", { bubbles: true })); } else node.click();
      }
    };
    const snapshot = (rootNodes) => rootNodes.map((n) => n.outerHTML).join("");
    const instance = mount(element, options);
    const out = { same: instance === mount(element, options) };
    for (const button of element.querySelectorAll("button.toggle:not([data-sound])")) button.click(); // deixa animação e temporizador pendentes
    const old = [...element.children];
    instance.destroy();
    instance.destroy();
    out.empty = element.childNodes.length === 0;
    out.frames = window.__probe.frames.size;
    const before = snapshot(old);
    poke(old);
    window.dispatchEvent(new Event("pointerup"));
    await new Promise((r) => setTimeout(r, 600));
    out.deaf = snapshot(old) === before;
    out.audio = window.__probe.audio.map((c) => c.state).join();
    for (let i = 0; i < 3; i++) { const again = mount(element, options); mount(element, options); if (i < 2) { again.destroy(); again.destroy(); } }
    instance.destroy(); // a instância antiga não pode afetar a nova
    out.stages = element.querySelectorAll("svg.dk-svg").length;
    out.framesRemounted = window.__probe.frames.size;
    const muted = document.createElement("div");
    const silent = mount(muted, { lang: "pt-PT", reducedMotion: true, audio: false });
    out.noAudioOption = muted.querySelectorAll("[data-sound]").length === 0 && window.__probe.frames.size === out.framesRemounted;
    silent.destroy();
    return out;
  }, `${origin}/courses/${SLUG}/${lesson.diagramModule}`);
  check(result.same, "mount() repetido devolve a mesma instância", result);
  check(result.empty && result.frames === 0 && result.deaf && result.audio === (hasSound ? "closed" : ""), "destroy() ×2 limpa DOM, rAF, listeners, temporizador e som", result);
  check(result.stages === 1 && result.framesRemounted <= 1, "destroy() + mount() ×3 → uma só instância", result);
  check(result.noAudioOption, "audio: false não oferece som; reducedMotion: true não anima", result);
  if (hasSound) check((await sound.getAttribute("aria-pressed")) === "false", "após remontar, o som volta desligado");
}

/* Bloco opcional do motor: igual em todas as lições que têm `exercise`, com ou sem diagrama. */
async function checkMiniExercise(page, lesson) {
  const { exercise } = readJson(`courses/${SLUG}/${lesson.file}`);
  const section = page.locator("#exercicio");
  const steps = section.locator(".ex-steps li");
  const minutes = (await steps.locator("small").allTextContents()).map((t) => parseInt(t, 10));
  check((await section.isVisible()) && /Mini-exercício opcional · 20.min/.test(await section.textContent()) && (await page.locator("#app .eyebrow", { hasText: "Mini-exercício" }).count()) === 1, "§7.3: um só mini-exercício opcional de 20 min, visível no seu bloco");
  check((await steps.count()) === exercise.steps.length && minutes.reduce((a, b) => a + b, 0) === 20 && (await section.locator(".ex-materials li").count()) === exercise.materials.length && (await section.locator(".ex-safety").count()) === 1, `${exercise.steps.length} passos que somam 20 min, lista de material e aviso de segurança`, minutes);
  check(await page.evaluate(() => document.getElementById("bloco-4").nextElementSibling?.id === "exercicio" && document.querySelectorAll(".block").length === 4), "fica depois dos 4 blocos, que não mudam");
  await page.locator(".toc button").last().focus();
  await page.keyboard.press("Enter");
  const reached = await page.evaluate(() => ({ focus: document.activeElement?.id, top: document.getElementById("exercicio").getBoundingClientRect().top }));
  check((await page.locator(".toc button").count()) === 5 && reached.focus === "exercicio-titulo" && reached.top >= 60 && reached.top < 844, "o atalho “+” leva ao exercício pelo teclado", reached);
  await section.locator('.term[data-term="multimeter"]').first().focus();
  await page.keyboard.press("Enter");
  check(await glossaryOpen(page), "termos do exercício abrem o glossário pelo teclado");
  await page.keyboard.press("Escape");
  const results = section.locator("details.answer");
  check((await results.count()) === (exercise.answer ? 1 : 0), exercise.answer ? "tem resultados esperados" : "sem resultados esperados, porque a lição não os define");
  if (exercise.answer) {
    check(!(await results.locator(".a-body").isVisible()), "resultados esperados escondidos por omissão");
    await results.locator("summary").focus();
    await page.keyboard.press("Enter");
    check(await results.locator(".a-body").isVisible(), "“Ver resultados esperados” abre pelo teclado");
  }
}
const checkNoExercise = async (page) => check((await page.locator("#exercicio, .block-extra").count()) === 0 && (await page.locator(".toc button").count()) === 4, "sem mini-exercício: 4 blocos e 4 atalhos, como antes");
const checkExercise = (page, lesson) => (lesson.synthesis ? checkMiniExercise(page, lesson) : checkNoExercise(page));
const clippedTexts = (page) => page.locator("#app").evaluate((el) => [...el.querySelectorAll("*")].filter((n) => !(n instanceof SVGElement) && n.clientWidth && n.scrollWidth > n.clientWidth + 1).map((n) => n.className || n.tagName));

check(published.slice(1).every((l) => Boolean(flowChecks[l.diagramId]) !== Boolean(loopChecks[l.diagramId])), "cada lição a partir da 2 tem os seus testes de diagrama");

for (const width of [1440, 390]) {
  await scenario("índice, primeira visita", width, { url: app, ...still }, async (page) => {
    check((await page.evaluate(() => location.hash)) === `#/${SLUG}`, "sem hash → curso por omissão do manifesto");
    check((await heading(page)) === course.title && (await page.title()).startsWith(course.title), "título do curso");
    check(await page.locator(".welcome").isVisible(), "boas-vindas visíveis");
    check((await text(page, "#pg-done")) === "0" && /10 lições/.test(await text(page, ".progress-count")), "progresso 0 / 10 lições");
    check((await text(page, "#pg-continue")) === "Começar pela Lição 1 →", "“Começar pela Lição 1”");
    check((await page.locator(".lessons .lesson-row").count()) === 10 && (await page.locator(".lessons a").evaluateAll((links) => links.map((a) => a.dataset.lesson).join())) === PUBLISHED.join(), "Fase 1: 10 lições, só as publicadas são links");
    check((await text(page, '.lesson-row[data-lesson="5"] .synth')) === "Síntese 1", "a Lição 5 aparece marcada como Síntese 1");
    check((await text(page, '.lesson-row[data-lesson="10"] .synth')) === "Síntese 2", "a Lição 10 aparece marcada como Síntese 2");
    check((await page.locator(".soon-list li").count()) === 30, "30 títulos “Em breve” nas fases 2–4");
    const soonTitles = await page.locator(".soon-list li span").allTextContents();
    check(soonTitles.join("|") === course.lessons.slice(10).map((l) => l.title).join("|"), "títulos 11–40 iguais aos do course.json");
    check((await page.locator(".soon-list a, .soon-list button, .lesson-row.soon a").count()) === 0, "títulos “Em breve” sem links nem botões");
    await screenshot(page, "index-primeira-visita", width);
    await page.locator("details.phase-soon summary").first().click();
    await page.locator(".soon-list li").first().click();
    check((await page.evaluate(() => location.hash)) === `#/${SLUG}`, "clicar num título “Em breve” não navega");
    for (const n of [11, 25, 40]) {
      await goTo(page, `#/${SLUG}/licao/${n}`, "Em breve");
      check((await page.locator(".block").count()) === 0 && (await stored(page)) === null, `#/…/licao/${n} mostra “Em breve” e não conta como visita`);
    }
    for (const hash of ["#/nao-existe", `#/${SLUG}/licao/99`, `#/${SLUG}/outra`, "#/%E0%A4%A", "#/__proto__"]) await goTo(page, hash, "Página não encontrada");
    check(true, "endereços desconhecidos mostram “Página não encontrada”");
  });

  await scenario("navegação e Lição 1", width, { url: app }, async (page) => {
    await page.locator("#pg-continue").click();
    await ready(page);
    check((await page.evaluate(() => location.hash)) === `#/${SLUG}/licao/1` && (await heading(page)) === lessonTitle, "índice → Lição 1 por hash");
    check((await page.evaluate(() => document.activeElement?.tagName)) === "H1", "o foco passa para o título da página");
    check((await page.locator(".block").count()) === 4 && (await page.locator(".keyterm .term").count()) >= 3 && (await page.locator(".link-card").count()) === 2, "4 blocos, 3 termos-chave ligados ao glossário e 2 ligações");
    check((await page.locator("#next-lesson").getAttribute("href")) === `#/${SLUG}/licao/2`, "“Seguinte” leva à Lição 2");
    await checkNoExercise(page);
    await page.locator(".toc button").nth(2).click();
    const jumped = await page.evaluate(() => ({ top: document.getElementById("bloco-3").getBoundingClientRect().top, hash: location.hash }));
    check(jumped.top >= 60 && jumped.top < 120 && jumped.hash.endsWith("/licao/1"), "atalhos dos blocos fazem scroll sem mexer no endereço", jumped);

    // Diagrama
    const read = () => text(page, "[data-i]");
    check((await read()) === "19,1 mA", "9 V / 470 Ω = 19,1 mA", await read());
    check((await page.locator("[data-sound]").getAttribute("aria-pressed")) === "false" && !(await audioStates(page)).length, "som desligado por omissão, sem AudioContext criado");
    await setRange(page, "[data-v]", 12);
    check((await read()) === "25,5 mA", "V = 12 V → 25,5 mA", await read());
    await setRange(page, "[data-r]", 1000);
    check((await read()) === "1,20 mA" && (await text(page, "[data-r-out]")) === "10 kΩ", "R = 10 kΩ → 1,20 mA", await read());
    await setRange(page, "[data-r]", 0);
    check((await read()) === "120 mA" && (await page.locator(".diag-note.warn").count()) === 1, "R = 100 Ω → 120 mA com aviso", await read());
    await page.locator("[data-switch]").click();
    check((await read()) === "0,00 mA" && /Circuito aberto/.test(await text(page, "[data-note]")), "interruptor aberto → 0,00 mA", await read());
    await page.locator("[data-switch]").click();
    await setRange(page, "[data-v]", 0);
    check((await read()) === "0,00 mA" && /Sem tensão \(Voltage\)/.test(await text(page, "[data-note]")) && (await text(page, "[data-svg-glow]")) === "brilho 0%", "V = 0 → 0,00 mA, lâmpada apagada", await read());
    const stopped = await dots(page);
    await page.waitForTimeout(200);
    check(stopped === (await dots(page)), "V = 0 → pontos parados");
    await page.locator("[data-reset]").click();
    check((await read()) === "19,1 mA", "Repor → 19,1 mA", await read());
    const moving = await dots(page);
    await page.waitForTimeout(200);
    check(moving !== (await dots(page)), "pontos de carga animados");
    await page.locator("[data-v]").focus();
    await page.keyboard.press("ArrowRight");
    check((await text(page, "[data-v-out]")) === "9,5 V", "controlos funcionam pelo teclado", await text(page, "[data-v-out]"));
    await page.waitForTimeout(500);
    check(/Corrente \(Current\): 20,2 miliamperes/.test(await text(page, "[data-live]")), "aria-live anuncia o resultado", await text(page, "[data-live]"));
    await page.locator('[data-note] .term[data-term="voltage"]').first().click();
    check(await glossaryOpen(page), "termos dentro do diagrama abrem o glossário");
    await page.keyboard.press("Escape");

    // destroy() + mount(), com o som ligado
    await page.locator("[data-sound]").click();
    await page.waitForFunction(() => window.__probe.audio[0]?.state === "running");
    check((await page.locator("[data-sound]").getAttribute("aria-pressed")) === "true", "o som só liga com um clique");
    const lifecycle = await page.evaluate(async (module) => {
      const { mount } = await import(module);
      const element = document.querySelector("[data-diagram]");
      const options = { lang: "pt-PT", reducedMotion: false, audio: true };
      const instance = mount(element, options);
      const result = { sameInstance: instance === mount(element, options), framesBefore: window.__probe.frames.size };
      const slider = element.querySelector("[data-v]"), output = element.querySelector("[data-i]"), live = element.querySelector("[data-live]");
      slider.value = "3";
      slider.dispatchEvent(new Event("input", { bubbles: true })); // deixa um temporizador pendente
      const before = output.textContent, liveBefore = live.textContent;
      instance.destroy();
      instance.destroy();
      result.empty = element.childNodes.length === 0;
      result.framesAfter = window.__probe.frames.size;
      slider.value = "12";
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 600));
      result.deaf = output.textContent === before && live.textContent === liveBefore;
      result.audio = window.__probe.audio.map((c) => c.state);
      for (let i = 0; i < 3; i++) { const again = mount(element, options); mount(element, options); if (i < 2) { again.destroy(); again.destroy(); } }
      instance.destroy(); // a instância antiga não pode afetar a nova
      result.stages = element.querySelectorAll("svg.ol-svg").length;
      result.framesRemounted = window.__probe.frames.size;
      return result;
    }, `${origin}/courses/${SLUG}/${published[0].diagramModule}`);
    check(lifecycle.sameInstance && lifecycle.framesBefore === 1, "mount() repetido devolve a mesma instância", lifecycle);
    check(lifecycle.empty && lifecycle.framesAfter === 0 && lifecycle.deaf && lifecycle.audio.join() === "closed", "destroy() ×2 limpa DOM, rAF, listeners, temporizador e som", lifecycle);
    check(lifecycle.stages === 1 && lifecycle.framesRemounted === 1, "destroy() + mount() ×3 → uma só instância", lifecycle);
    await page.locator("[data-switch]").click();
    check((await read()) === "0,00 mA" && (await page.locator("[data-sound]").getAttribute("aria-pressed")) === "false", "após remontar: um clique alterna uma vez e o som volta desligado", await read());

    // Glossário
    await page.locator('#bloco-1 .term[data-term="voltage"]').first().click();
    check((await glossaryOpen(page)) && (await page.evaluate(() => document.activeElement?.id)) === "gl-voltage", "termo da lição abre a entrada certa");
    check((await page.locator(".gl-item").count()) === terms.length, `${terms.length} termos no glossário`);
    for (const [query, id] of [["tensao", "voltage"], ["TENSÃO", "voltage"], ["VOLTAGE", "voltage"], ["ohms law", "ohms-law"], ["condensador", "capacitor"], ["Capacitor", "capacitor"], ["op amp", "op-amp"], ["carril de alimentacao", "power-rail"], ["barramento", "power-rail"], ["tensão (Voltage)", "voltage"], ["control voltage", "control-voltage"], ["nós", "node"], ["Resistors", "resistor"]]) {
      await page.locator("#gl-q").fill(query);
      check((await page.locator(".gl-item").first().getAttribute("id")) === `gl-${id}` && (await page.locator(".gl-item").count()) < terms.length, `pesquisa “${query}” → ${id} em primeiro lugar`);
    }
    await page.locator("#gl-q").fill("");
    const firstNames = async (selector) => (await page.locator(selector).allTextContents()).slice(0, 3).join();
    const sorted = (lang) => terms.map((t) => t[lang]).sort((a, b) => a.localeCompare(b, lang)).slice(0, 3).join().toLowerCase();
    const inPortuguese = await firstNames(".gl-pt");
    await page.locator('[data-order="en"]').click();
    const inEnglish = await page.locator(".gl-item").evaluateAll((items) => items.slice(0, 3).map((item) => (item.querySelector(".gl-en")?.textContent.slice(1, -1) ?? item.querySelector(".gl-pt").textContent)).join());
    check(inPortuguese.toLowerCase() === sorted("pt") && inEnglish.toLowerCase() === sorted("en") && (await pressed(page, '[data-order="en"]')) === "true", "ordena por português e por inglês", [inPortuguese, inEnglish]);
    await page.locator('[data-order="pt"]').click();
    await page.locator("#gl-q").fill("<b>zzz</b>");
    check(/<b>zzz<\/b>/.test(await text(page, ".gl-empty")), "pesquisa sem resultados mostra o texto escapado");
    await page.keyboard.press("Escape");
    check(!(await glossaryOpen(page)), "Escape fecha o glossário à primeira, com texto na pesquisa");
    check((await page.evaluate(() => document.activeElement?.dataset.term)) === "voltage", "o foco volta ao termo de origem");
    await page.locator("#open-glossary").click();
    check((await page.evaluate(() => document.activeElement?.id)) === "gl-q", "botão Glossário abre com o foco na pesquisa");
    await page.keyboard.press("Escape");

    // Verificação prática e progresso
    check(!(await page.locator("#bloco-4 .a-body").isVisible()), "resposta escondida por omissão");
    await page.locator("#bloco-4 details.answer summary").click();
    check(await page.locator("#bloco-4 .a-body").isVisible(), "“Ver resposta” mostra a resposta");
    await page.locator("#done-btn").click();
    check(/guardado neste browser/.test(await text(page, "#toast")), "aviso confirma que ficou guardado", await text(page, "#toast"));
    const saved = await stored(page);
    check(JSON.stringify(Object.keys(saved)) === '["completed","lastVisited","updatedAt"]' && saved.completed.join() === "1" && saved.lastVisited === 1 && !Number.isNaN(Date.parse(saved.updatedAt)), `${KEY} = { completed, lastVisited, updatedAt }`, saved);
    await page.reload({ waitUntil: "networkidle" });
    check((await page.locator("#done-btn").getAttribute("aria-pressed")) === "true", "conclusão mantém-se depois de recarregar");
    await page.locator(".crumbs a").click();
    await page.locator("#pg-done").waitFor();
    check((await frames(page)) === 0, "sair da lição destrói o diagrama (0 rAF pendentes)", await frames(page));
    check((await text(page, "#pg-done")) === "1" && (await page.locator(".lesson-row.done").count()) === 1 && !(await page.locator(".welcome").count()), "índice: 1/10, visto na Lição 1, sem boas-vindas");
    check((await text(page, "#pg-continue")) === `Continuar · Lição ${PUBLISHED[1]} →`, `Lição 1 feita → “Continuar · Lição ${PUBLISHED[1]}”`, await text(page, "#pg-continue"));
    await page.goBack();
    await ready(page);
    await page.locator("#done-btn").click();
    await goTo(page, `#/${SLUG}`, course.title);
    check((await text(page, "#pg-done")) === "0" && (await text(page, "#pg-continue")) === "Continuar · Lição 1 →", "desmarcar → 0/10 e “Continuar · Lição 1”");
    await page.evaluate(([key, completed]) => localStorage.setItem(key, JSON.stringify({ completed, lastVisited: 1, updatedAt: null })), [KEY, PUBLISHED]);
    await page.reload({ waitUntil: "networkidle" });
    check((await text(page, "#pg-continue")) === "Rever a Lição 1 →" && (await text(page, "#pg-done")) === String(PUBLISHED.length), "tudo o que está publicado feito → “Rever a Lição 1”", await text(page, "#pg-continue"));
    await page.evaluate((key) => localStorage.setItem(key, '{"completed":"x","lastVisited":'), KEY);
    await page.reload({ waitUntil: "networkidle" });
    check((await text(page, "#pg-done")) === "0", "progresso corrompido no localStorage não parte a página");
    await page.evaluate(([key, completed]) => localStorage.setItem(key, JSON.stringify({ completed, lastVisited: 5, updatedAt: null })), [KEY, PUBLISHED.slice(0, 5)]);
    await page.reload({ waitUntil: "networkidle" });
    check((await text(page, "#pg-done")) === "5" && (await text(page, "#pg-continue")) === "Continuar · Lição 6 →", "Lições 1–5 feitas → 5/10 e “Continuar · Lição 6”", await text(page, "#pg-continue"));
    await page.evaluate(([key, completed]) => localStorage.setItem(key, JSON.stringify({ completed, lastVisited: 10, updatedAt: null })), [KEY, PUBLISHED]);
    await page.reload({ waitUntil: "networkidle" });
    check((await text(page, "#pg-done")) === "10" && (await text(page, "#pg-continue")) === "Rever a Lição 10 →", "tudo o que está publicado feito → 10/10 e “Rever a Lição 10”", await text(page, "#pg-continue"));
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ completed: [1, 2], lastVisited: 3, updatedAt: null })), KEY);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload({ waitUntil: "networkidle" });
    await screenshot(page, "index-com-progresso", width);
  });

  await scenario("Lição 1, movimento reduzido", width, { url: `${app}#/${SLUG}/licao/1`, ...still }, async (page) => {
    await ready(page);
    const before = await dots(page);
    await page.waitForTimeout(300);
    check(before === (await dots(page)) && before.includes(",") && (await frames(page)) === 0, "prefers-reduced-motion: pontos visíveis mas parados");
    await screenshot(page, "licao-01", width);
    await page.locator("#open-glossary").click();
    await page.locator("#gl-q").fill("tensao");
    await screenshot(page, "glossario", width, {});
    await page.keyboard.press("Escape");
  });

  for (const lesson of published.filter((l) => flowChecks[l.diagramId])) {
    const { number, diagramId, diagramModule } = lesson;
    const url = `${app}#/${SLUG}/licao/${number}`;
    await scenario(`Lição ${number}: ${diagramId}`, width, { url }, async (page) => {
      await ready(page);
      check((await heading(page)).replaceAll("\u00a0", " ") === lesson.title && (await page.locator(".block").count()) === 4 && (await page.locator(".keyterm").count()) === 3 && (await page.locator(".link-card").count()) === 2, "título, 4 blocos, 3 termos-chave e 2 ligações");
      check((await page.locator("#next-lesson").getAttribute("href")) === `#/${SLUG}/licao/${number + 1}`, `“Seguinte” leva à Lição ${number + 1}`);
      const clipped = await clippedTexts(page);
      check(!clipped.length, "nenhum texto sai da sua caixa", clipped);
      const moving = await offsets(page);
      await page.waitForTimeout(200);
      check(moving !== (await offsets(page)) && (await frames(page)) === 1, "pontos de corrente animados com um só rAF");
      check(!(await audioStates(page)).length && !(await page.locator("[data-sound]").count()), "sem som e sem AudioContext");

      await flowChecks[diagramId](page);
      await page.waitForTimeout(500);
      check((await text(page, "[data-live]")).length > 20, "aria-live anuncia o resultado", await text(page, "[data-live]"));
      await click(page, "[data-diagram] .diag-note .term");
      check(await glossaryOpen(page), "termos dentro do diagrama abrem o glossário");
      await page.keyboard.press("Escape");

      const extremes = await sweepFlow(page);
      check(!extremes.bad.length && extremes.states > 5, `sem NaN, Infinity nem −0 em ${extremes.states} estados`, extremes.bad);
      check(extremes.overflow <= 0, "sem scroll horizontal em nenhum desses estados", `${extremes.overflow}px`);

      const life = await lifecycleOf(page, diagramModule);
      check(life.sameInstance && life.framesBefore === 1 && life.bare, "mount() repetido devolve a mesma instância; as opções são facultativas", life);
      check(life.empty && life.framesAfter === 0 && life.deaf, "destroy() ×2 limpa DOM, rAF, listeners e temporizador", life);
      check(life.grids === 1 && life.framesRemounted === 1 && life.framesEnd === 1 && life.audio === 0, "destroy() + mount() ×3 → uma só instância, sem áudio", life);

      check(!(await page.locator("#bloco-4 .a-body").isVisible()), "resposta escondida por omissão");
      await checkExercise(page, lesson);
      await restOfLessonWorks(page);
      check((await stored(page)).completed.join() === String(number), "progresso guardado para esta lição");
      await page.reload({ waitUntil: "networkidle" }); // volta a uma instância montada pelo motor
      await ready(page);
      check((await frames(page)) === 1, "depois de recarregar, o diagrama volta a montar");
      await page.locator(".crumbs a").click();
      await page.locator("#pg-done").waitFor();
      check((await frames(page)) === 0, "sair da lição destrói o diagrama");
    });
    await scenario(`Lição ${number}, movimento reduzido`, width, { url, ...still }, async (page) => {
      await ready(page);
      const before = await offsets(page);
      await page.waitForTimeout(300);
      check(before === (await offsets(page)) && (await page.locator("[data-flow]").count()) > 0 && (await frames(page)) === 0, "prefers-reduced-motion: pontos visíveis mas parados, 0 rAF");
      await screenshot(page, lessonShot(lesson), width, { fullPage: true }, courseShots);
    });
  }
  await scenario("Lição 5 sem diagrama", width, { url: `${app}#/${SLUG}/licao/5`, ...still, routes: { "**/breadboard-xray.js*": (route) => route.fulfill({ contentType: "text/javascript", body: 'export function mount() { throw new Error("falha simulada"); }' }) } }, async (page) => {
    await fallback(page);
    await checkMiniExercise(page, published[4]);
    await page.locator("#exercicio [data-show]").nth(3).click();
    check(await page.locator(".diagram-fallback").isVisible() && (await page.evaluate(() => { const top = document.querySelector(".diagram-fallback").getBoundingClientRect().top; return top >= 0 && top < innerHeight; })), "se o diagrama falhar, o mini-exercício fica completo e “Ver no diagrama” leva à descrição em texto");
  });

  for (const lesson of published.filter((l) => loopChecks[l.diagramId])) {
    await scenario(`Lição ${lesson.number} · ${lesson.diagramId}`, width, { url: app }, async (page) => {
      await page.locator(`.lesson-row[data-lesson="${lesson.number}"]`).click();
      await ready(page);
      check((await page.evaluate(() => location.hash)) === `#/${SLUG}/licao/${lesson.number}` && (await heading(page)).replaceAll("\u00a0", " ") === lesson.title, "índice → lição por hash");
      check((await page.locator(".block").count()) === 4 && (await page.locator(".keyterm .term").count()) >= 3 && (await page.locator(".link-card").count()) === 2, "4 blocos, 3 termos-chave e 2 ligações");
      const next = published.find((l) => l.number === lesson.number + 1);
      check((await page.locator("#next-lesson").evaluate((el) => el.tagName)) === (next ? "A" : "DIV"), next ? `“Seguinte” leva à Lição ${next.number}` : "“Seguinte” não é navegável: a próxima lição está “Em breve”");
      await loopChecks[lesson.diagramId](page);
      await page.waitForTimeout(500);
      check((await text(page, "[data-live]")).length > 20, "aria-live anuncia o resultado", await text(page, "[data-live]"));
      const extremes = await sweepLoop(page);
      check(!extremes.bad.length && extremes.states >= 16, `${extremes.states} estados extremos sem NaN, Infinity nem undefined`, extremes);
      await checkLifecycle(page, lesson);
      await page.reload({ waitUntil: "networkidle" }); // volta a uma instância montada pelo motor
      await ready(page);
      check(!(await page.locator("#bloco-4 .a-body").isVisible()), "resposta escondida por omissão");
      await checkExercise(page, lesson);
      await page.locator("#bloco-4 details.answer summary").click();
      check(await page.locator("#bloco-4 .a-body").isVisible(), "“Ver resposta” mostra a resposta");
      const broken = await page.locator("#app").evaluate((el) => el.innerText.match(/\[\[|\]\]|\*\*/)?.[0] ?? null);
      check(broken === null, "sem marcação por interpretar no texto", broken);
      const clipped = await clippedTexts(page);
      check(!clipped.length, "nenhum texto sai da sua caixa", clipped);
      await page.locator("#done-btn").click();
      check((await stored(page)).completed.join() === String(lesson.number), "“Marcar como concluída” guarda a lição");
      if (next) {
        await page.locator("#next-lesson").click();
        await page.locator("#app h1", { hasText: next.title }).waitFor();
        await ready(page);
      }
      await goTo(page, `#/${SLUG}`, course.title);
      check((await frames(page)) === 0, "sair da lição destrói o diagrama (0 rAF pendentes)", await frames(page));
    });
    await scenario(`Lição ${lesson.number}, movimento reduzido`, width, { url: `${app}#/${SLUG}/licao/${lesson.number}`, ...still }, async (page) => {
      await ready(page);
      await page.waitForTimeout(100);
      check((await frames(page)) === 0, "prefers-reduced-motion: sem animação");
      await screenshot(page, lessonShot(lesson), width, { fullPage: true }, courseShots);
      const first = page.locator("[data-diagram] button.toggle").first();
      const before = await page.locator("[data-diagram] svg").innerHTML();
      await first.click();
      if ((await page.locator("[data-diagram] svg").innerHTML()) === before) await page.locator("[data-diagram] button.toggle").nth(1).click();
      check((await page.locator("[data-diagram] svg").innerHTML()) !== before && (await frames(page)) === 0, "os controlos continuam a atualizar o desenho, sem animar");
    });
    const own = `/courses/${SLUG}/${lesson.diagramModule}`;
    let missing = true;
    await scenario(`Lição ${lesson.number}: diagrama indisponível (404)`, width, {
      url: `${app}#/${SLUG}/licao/${lesson.number}`, ...still,
      expected: [(m) => /Failed to load resource.*404/.test(m.text()) && new URL(m.location().url).pathname === own],
      routes: { [`**${own}*`]: (route) => (missing ? route.fulfill({ status: 404, body: "404" }) : route.continue()) },
    }, async (page) => {
      await fallback(page);
      check((await text(page, ".fb-alt")).length > 200, "fallback com a descrição em texto");
      await checkExercise(page, lesson);
      missing = false;
      await page.locator("[data-retry]").click();
      await ready(page);
      check((await main(page)).length > 0, "“Tentar outra vez” recupera o diagrama");
    });
  }

  await scenario("sem rede depois de carregar", width, { url: app }, async (page, context) => {
    await page.waitForTimeout(500); // pré-carregamento em segundo plano
    await page.waitForLoadState("networkidle");
    await context.setOffline(true);
    await page.locator("#pg-continue").click();
    await ready(page);
    const icons = await page.locator(".lc-icon img").evaluateAll((images) => Promise.all(images.map((i) => i.decode().then(() => true, () => false))));
    check((await text(page, "[data-i]")) === "19,1 mA" && icons.every(Boolean), "Lição 1 e diagrama abrem sem rede");
    for (const lesson of published.slice(1)) {
      await page.locator("#next-lesson").click();
      await page.waitForFunction((hash) => location.hash === hash, `#/${SLUG}/licao/${lesson.number}`);
      await page.locator("#app h1", { hasText: lesson.title.replace("9 V", "9\u00a0V") }).waitFor();
      await ready(page);
      const loaded = await page.locator(".lc-icon img").evaluateAll((images) => Promise.all(images.map((i) => i.decode().then(() => true, () => false))));
      check(loaded.length === 2 && loaded.every(Boolean), `Lição ${lesson.number}, ícones e ${lesson.diagramId} abrem sem rede`);
    }
  });

  const withLesson = (changes) => async (route) => {
    const json = structuredClone(course);
    Object.assign(json.lessons[0], changes);
    await route.fulfill({ json });
  };
  await scenario("diagrama sem id", width, { url: `${app}#/${SLUG}/licao/1`, ...still, routes: { "**/course.json": withLesson({ diagramId: null }) } }, async (page) => {
    await fallback(page);
    check(/uma pilha, que dá a tensão \(Voltage\)/.test(await text(page, ".fb-alt")) && (await page.locator("[data-retry]").count()) === 0, "id em falta → descrição em texto");
    await restOfLessonWorks(page);
  });
  let broken = true;
  const flakyModule = (route) => (broken ? route.fulfill({ contentType: "text/javascript", body: 'export function mount() { throw new Error("falha simulada"); }' }) : route.continue());
  await scenario("diagrama que falha em mount()", width, { url: `${app}#/${SLUG}/licao/1`, ...still, routes: { "**/ohm-loop.js*": flakyModule } }, async (page) => {
    await fallback(page);
    check(/ohm-loop/.test(await text(page, ".diagram-fallback")), "mount() lança erro → fallback com o nome do componente");
    await screenshot(page, "licao-01-erro-diagrama", width);
    await restOfLessonWorks(page);
  });
  // O 404 é registado pelo próprio browser. Só é aceite para este ficheiro: qualquer outro 404 conta como falha.
  const modulePath = `/courses/${SLUG}/${published[0].diagramModule}`;
  const missingModule = (m) => /Failed to load resource.*404/.test(m.text()) && m.location().url.startsWith(origin) && new URL(m.location().url).pathname === modulePath;
  await scenario("módulo do diagrama indisponível (404)", width, { url: `${app}#/${SLUG}/licao/1`, expected: [missingModule], routes: { "**/ohm-loop.js*": (route) => (broken ? route.fulfill({ status: 404, body: "404" }) : route.continue()) } }, async (page) => {
    await fallback(page);
    await restOfLessonWorks(page);
    broken = false;
    await page.locator("[data-retry]").click();
    await ready(page);
    check((await text(page, "[data-i]")) === "19,1 mA", "“Tentar outra vez” recupera o diagrama");
  });

  await scenario("caminhos e slugs inválidos", width, { url: app }, async (page) => {
    const result = await page.evaluate(async ({ slug, paths, slugs }) => {
      const { courseFile } = await import("/engine/core/data.js");
      const accepted = (...args) => { try { return courseFile(...args); } catch { return null; } };
      return {
        valid: ["course.json", "lessons/01-tensao.json", "diagrams/ohm-loop.js"].map((p) => accepted(slug, p)),
        paths: Object.entries(paths).filter(([, p]) => accepted(slug, p) !== null).map(([name]) => name),
        slugs: slugs.filter((s) => accepted(s, "course.json") !== null),
      };
    }, { slug: SLUG, paths: badPaths, slugs: badSlugs });
    check(result.valid.join() === ["course.json", "lessons/01-tensao.json", "diagrams/ohm-loop.js"].map((p) => `${origin}/courses/${SLUG}/${p}`).join(), "courseFile() aceita caminhos relativos limpos", result.valid);
    check(!result.paths.length, `courseFile() recusa ${Object.keys(badPaths).length} caminhos inválidos: ${Object.keys(badPaths).join("  ")}`, result.paths);
    check(!result.slugs.length, `courseFile() recusa ${badSlugs.length} slugs inválidos`, result.slugs);
  });
  // De ponta a ponta: um course.json hostil não faz o browser pedir nada fora do curso.
  const outside = `scripts/fixtures/courses/${FIXTURE}/diagrams/counter.js`;
  for (const diagramModule of [`../../${outside}`, `..%2f..%2f${outside}`, "https://example.com/x.js"]) {
    await scenario(`diagramModule hostil: ${diagramModule}`, width, { url: `${app}#/${SLUG}/licao/1`, ...still, routes: { "**/course.json": withLesson({ diagramModule }) } }, async (page) => {
      const requests = [];
      page.on("request", (request) => requests.push(request.url()));
      await page.reload({ waitUntil: "networkidle" });
      await fallback(page);
      await page.locator("[data-retry]").click();
      await fallback(page);
      const strays = requests.filter((url) => !/^\/(engine|assets|courses)\//.test(new URL(url).pathname) || /counter\.js|%2f/i.test(url));
      check(requests.length > 5 && !strays.length, "fallback mostrado, sem nenhum pedido fora do curso", strays);
      await restOfLessonWorks(page);
    });
  }
  await scenario("file da lição hostil", width, { url: app, ...still, routes: { "**/course.json": withLesson({ file: "..%2f..%2fpackage.json" }) } }, async (page) => {
    await page.waitForTimeout(500); // o pré-carregamento também não pode partir
    await goTo(page, `#/${SLUG}/licao/1`, "Não foi possível carregar esta página");
    check((await page.locator("[data-retry]").count()) === 1, "lição com caminho inválido → página de erro tratada");
  });

  for (const [label, init] of [["bloqueado", blockStorage], ["cheio", fullStorage]]) {
    await scenario(`localStorage ${label}`, width, { url: app, init: [init] }, async (page) => {
      check(/só nesta sessão/.test(await text(page, "#pg-storage")), "o índice avisa que o progresso fica só nesta sessão");
      await page.locator("#pg-continue").click();
      await ready(page);
      await page.locator("#done-btn").click();
      check(/só nesta sessão e não é guardado/.test(await text(page, "#toast")), "aviso honesto ao concluir", await text(page, "#toast"));
      await goTo(page, `#/${SLUG}`, course.title);
      check((await text(page, "#pg-done")) === "1", "o progresso em memória mantém-se durante a sessão");
      await page.reload({ waitUntil: "networkidle" });
      check((await text(page, "#pg-done")) === "0", "depois de recarregar volta a 0, tal como avisado");
    });
  }

  // `exercise` escrito à mão pode vir com erros. A lição abre sempre; só o exercício é que pode desaparecer.
  const step = { title: "Passo", text: "Texto." };
  const invalidExercises = {
    "não é um objeto": "texto", "é uma lista": [step], "é 0": 0, "sem title": { steps: [step] }, "title vazio": { title: " ", steps: [step] },
    "sem steps": { title: "X" }, "steps é null": { title: "X", steps: null }, "steps não é lista": { title: "X", steps: "um" }, "steps é objeto": { title: "X", steps: { 0: step } }, "steps vazio": { title: "X", steps: [] },
    "passo null": { title: "X", steps: [step, null] }, "passo é texto": { title: "X", steps: ["um"] }, "passo vazio": { title: "X", steps: [step, {}] }, "text do passo é objeto": { title: "X", steps: [{ title: "A", text: {} }] },
    "materials é texto": { title: "X", steps: [step], materials: "fios" }, "materials é objeto": { title: "X", steps: [step], materials: { length: 1 } }, "material null": { title: "X", steps: [step], materials: ["fios", null] },
    "answer é objeto": { title: "X", steps: [step], answer: {} }, "safety é lista": { title: "X", steps: [step], safety: ["a"] }, "minutes é texto": { title: "X", steps: [step], minutes: "20" }, "minutes negativo": { title: "X", steps: [step], minutes: -5 }, "show é objeto": { title: "X", steps: [{ ...step, show: {} }] }, "title do passo é objeto": { title: "X", steps: [{ title: {}, text: "A" }] },
    "shortTitle é objeto": { title: "X", steps: [step], shortTitle: {} },
  };
  let served; // o `exercise` que a lição de teste recebe
  const LESSON_FILE = "lessons/licao-exercicio.json";
  const exerciseRoutes = {
    [`**/${LESSON_FILE}*`]: (route) => route.fulfill({ json: { ...readJson(`scripts/fixtures/courses/${FIXTURE}/${LESSON_FILE}`), exercise: served } }),
    [`**/${FIXTURE}/course.json*`]: (route) => {
      const json = readJson(`scripts/fixtures/courses/${FIXTURE}/course.json`);
      json.lessons[0].minutes = 0;
      return route.fulfill({ json });
    },
  };
  const openWith = async (page, exercise) => {
    served = exercise;
    await page.reload({ waitUntil: "networkidle" });
    await page.locator('[data-diagram-card][data-state="ready"]').waitFor({ timeout: 2000 }).catch(() => {});
    return page.evaluate(() => {
      const app = document.getElementById("app"), all = (selector) => [...app.querySelectorAll(selector)];
      const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT), stray = [];
      while (walker.nextNode()) if (walker.currentNode.data.trim() === "0" && !walker.currentNode.parentElement.closest("[data-diagram]")) stray.push(walker.currentNode.parentElement.className || walker.currentNode.parentElement.tagName);
      return {
        title: app.querySelector("h1").textContent, blocks: all(".block").length, shortcuts: all(".toc button").length, exercises: all(".block-extra").length,
        diagram: Boolean(app.querySelector('[data-state="ready"]')), stray,
        empty: all(".block-extra :is(b, p, li, h2, h3, small, button, summary, .a-body), .toc button, .meta-row > *").filter((el) => !el.textContent.trim()).map((el) => el.outerHTML),
        parts: all(".block-extra :is(.ex-materials, .ex-safety, small, details)").map((el) => el.className || el.tagName),
        labels: all("[data-show]").map((el) => el.getAttribute("aria-label")),
      };
    });
  };
  const ignored = (m) => m.type() === "warning" && m.text().startsWith("Mini-exercício ignorado em ");
  const lessonUrl = `${fixtureApp}#/${FIXTURE}/licao/1`;
  await scenario("mini-exercício inválido", width, { url: lessonUrl, ...still, routes: exerciseRoutes, expected: [ignored] }, async (page) => {
    const warnings = [];
    page.on("console", (m) => { if (ignored(m)) warnings.push(m.text()); });
    for (const [name, exercise] of Object.entries(invalidExercises)) {
      warnings.length = 0;
      const seen = await openWith(page, exercise);
      check(seen.title === "Contador" && seen.blocks === 4 && seen.diagram && seen.exercises === 0 && seen.shortcuts === 4 && !seen.stray.length, `${name} → a lição abre, sem exercício nem atalho`, seen);
      check(warnings.length === 1 && warnings[0].includes(`${FIXTURE}/${LESSON_FILE}`) && /: .{8,}/.test(warnings[0]), `${name} → um aviso com o ficheiro e o motivo`, warnings);
    }
    await restOfLessonWorks(page);
  });
  served = undefined; // este cenário não aceita avisos: não pode herdar o último exercício inválido
  await scenario("mini-exercício com partes vazias", width, { url: lessonUrl, ...still, routes: exerciseRoutes }, async (page) => {
    for (const [name, exercise] of Object.entries({ "sem exercise": undefined, "exercise null": null })) {
      const seen = await openWith(page, exercise);
      check(seen.blocks === 4 && seen.exercises === 0 && seen.shortcuts === 4 && !seen.stray.length, `${name} → lição normal, sem aviso`, seen);
    }
    const blank = { title: "X", shortTitle: "", minutes: 0, intro: "", materials: [], safety: "", answer: [], steps: [{ ...step, minutes: 0, show: "" }] };
    for (const [name, exercise] of Object.entries({
      "materials: []": { title: "X", steps: [step], materials: [] }, "minutes: 0": { title: "X", steps: [step], minutes: 0 }, "minutes: 0 num passo": { title: "X", steps: [{ ...step, minutes: 0 }] },
      "answer: []": { title: "X", steps: [step], answer: [] }, 'answer: [""]': { title: "X", steps: [step], answer: [""] }, "tudo vazio": blank, "tudo null": { ...blank, shortTitle: null, minutes: null, intro: null, materials: null, safety: null, answer: null },
    })) {
      const seen = await openWith(page, exercise);
      check(seen.exercises === 1 && seen.shortcuts === 5 && !seen.stray.length && !seen.empty.length && !seen.parts.length && !seen.labels.length, `${name} → sem “0” solto nem caixas vazias`, seen);
    }
    const untitled = await openWith(page, { title: "X", steps: [{ ...step, show: "3" }, { text: "Só texto.", show: 0 }, { title: "", text: "Título vazio.", minutes: 2, show: "7" }, { title: "Só título" }] });
    check(untitled.labels.join(" | ") === "Ver no diagrama: Passo | Ver no diagrama: passo 2 | Ver no diagrama: passo 3" && !untitled.empty.length && !untitled.stray.length, "passo sem title → sem <b> vazio, e o botão diz o número do passo", untitled);
    check((await page.locator(".ex-steps b").count()) === 2 && (await page.locator(".ex-steps li").count()) === 4 && /^2.min$/.test(await text(page, ".ex-steps small")), "os passos com título, só com texto ou só com título aparecem todos");
    await page.getByRole("button", { name: "Ver no diagrama: passo 3" }).click();
    check((await text(page, "#counter")) === "7", "o botão de um passo sem título funciona");
    await page.getByRole("button", { name: "Ver no diagrama: passo 2" }).click();
    check((await text(page, "#counter")) === "0", "show: 0 é um valor válido e chega ao diagrama");
  });

  await scenario("zeros no índice e no glossário", width, { url: `${fixtureApp}#/${FIXTURE}`, ...still, routes: {
    [`**/${FIXTURE}/course.json*`]: (route) => {
      const json = readJson(`scripts/fixtures/courses/${FIXTURE}/course.json`);
      Object.assign(json.lessons[0], { minutes: 0, synthesis: 0 });
      Object.assign(json.lessons[1], { minutes: 12, synthesis: 1 });
      return route.fulfill({ json });
    },
    [`**/${FIXTURE}/glossary.json*`]: (route) => {
      const { terms: [term] } = readJson(`scripts/fixtures/courses/${FIXTURE}/glossary.json`);
      return route.fulfill({ json: { terms: [{ ...term, lesson: 0 }, { ...term, id: "other-term", en: "Zeta", lesson: 3 }] } });
    },
  } }, async (page) => {
    const meta = async (n) => (await plain(page, `.lesson-row[data-lesson="${n}"] .l-meta`)).trim();
    check((await meta(1)) === "", "índice: minutes: 0 e synthesis: 0 não mostram “0”", await meta(1));
    check((await meta(2)) === "Síntese 112 min" && (await page.locator('.lesson-row[data-lesson="2"] .synth').count()) === 1, "índice: os valores normais continuam a aparecer", await meta(2));
    await page.locator("#open-glossary").click();
    const entry = page.locator("#gl-sample-term");
    check((await entry.locator(".gl-lesson").count()) === 0 && (await entry.evaluate((el) => el.lastChild.textContent.trim())) === "", "glossário: lesson: 0 não mostra “0”", await entry.textContent());
    check((await text(page, "#gl-other-term .gl-lesson")) === "Tratado na Lição 3", "glossário: a lição normal continua a aparecer");
    await page.keyboard.press("Escape");
  });

  await scenario("§7.12: curso novo só com registo no manifesto", width, { url: fixtureApp }, async (page) => {
    check((await heading(page)) === course.title, "o curso por omissão mantém-se");
    await page.locator(`.course-list a[href="#/${FIXTURE}"]`).click();
    await page.locator("#app h1", { hasText: "Curso <mínimo>" }).waitFor();
    check((await heading(page)) === 'Curso <mínimo> & "seguro"' && (await page.locator("#app img").count()) === 0, "o curso novo abre e o texto dos dados aparece escapado");
    check((await page.locator(".lessons a").count()) === 3 && (await page.locator(".lesson-row.soon").count()) === 1, "3 lições publicadas e 1 “Em breve”");
    await page.locator(".lesson-row.soon").click();
    check((await page.evaluate(() => location.hash)) === `#/${FIXTURE}` && (await page.locator(".lesson-row.soon a, .lesson-row.soon button").count()) === 0, "uma lição “Em breve” numa fase aberta não navega");
    await goTo(page, `#/${FIXTURE}/licao/4`, "Em breve");
    check((await page.locator(".block").count()) === 0 && (await stored(page, `micro-cursos:${FIXTURE}:progress`)) === null, "…e o seu endereço mostra “Em breve” sem contar como visita");
    await goTo(page, `#/${FIXTURE}`, "Curso <mínimo>");
    await page.locator('.lesson-row[data-lesson="1"]').click();
    await ready(page);
    await page.locator("#counter").click();
    check((await text(page, "#counter")) === "1", "o diagrama do curso novo monta e reage");
    const extra = page.locator("#exercicio");
    check((await extra.locator(".ex-steps li").count()) === 2 && (await extra.locator("ul, .ex-safety, small, details, img").count()) === 0 && (await text(page, "#exercicio-titulo")) === "Exercício <b>mínimo</b>" && /onerror=alert/.test(await extra.textContent()), "mini-exercício só com título e passos: sem partes vazias e com o texto escapado");
    await extra.locator("[data-show]").click();
    check((await extra.locator("[data-show]").count()) === 1 && (await text(page, "#counter")) === "7", "“Ver no diagrama” chega ao diagrama do curso novo");
    await page.locator("#open-glossary").click();
    check((await page.locator(".gl-item").count()) === 1 && (await text(page, ".gl-en")) === "(Sample <Term>)", "glossário próprio do curso novo");
    await page.keyboard.press("Escape");
    await page.locator("#done-btn").click();
    check((await stored(page, `micro-cursos:${FIXTURE}:progress`)).completed.join() === "1" && (await stored(page)) === null, "progresso separado por curso");
    await page.locator("#next-lesson").click();
    await fallback(page);
    check((await heading(page)) === "Sem diagrama registado", "“Seguinte” navega quando a lição está publicada; sem id → fallback");
    await checkNoExercise(page);
    await page.locator("#next-lesson").click();
    await page.locator("#app h1", { hasText: "falha ao montar" }).waitFor();
    await fallback(page);
    check(!/conteúdo parcial/.test(await text(page, "#app")), "mount() que falha não deixa conteúdo parcial");
    await restOfLessonWorks(page);
  });
}

/* ---------- Nomenclatura e rótulos, com a página como o aluno a vê ---------- */

const NAMING_TOOLS = `window.readableText = ${readableText}; window.labelCollisions = ${labelCollisions};`;
const naming = async (page, where, selector) => {
  const lines = await page.locator(selector).evaluate((el) => window.readableText(el));
  const problems = lines.flatMap(misnamed);
  check(lines.length > 2 && !problems.length, `${where}: ${lines.length} textos, todos em “português (English)”`, problems);
  const nested = lines.flatMap(nestedParentheses);
  check(!nested.length, `${where}: sem parêntesis dentro de parêntesis`, nested);
};
await scenario("nomenclatura", 1440, { url: app, init: [NAMING_TOOLS], ...still }, async (page) => {
  await page.locator("details").evaluateAll((all) => all.forEach((el) => { el.open = true; }));
  await naming(page, "índice", "body");
  for (const n of [11, 40]) { await goTo(page, `#/${SLUG}/licao/${n}`, "Em breve"); await naming(page, `Lição ${n}, “Em breve”`, "#app"); }
  for (const lesson of published) {
    await goTo(page, `#/${SLUG}/licao/${lesson.number}`, lesson.title.replace("9 V", "9\u00a0V"));
    await ready(page);
    await page.locator("#app details").evaluateAll((all) => all.forEach((el) => { el.open = true; }));
    await naming(page, `Lição ${lesson.number}, respostas abertas`, "body");
    // Notas, valores, botões, legendas e textos para leitores de ecrã, em todos os estados.
    const states = await page.evaluate(async () => {
      const element = document.querySelector("[data-diagram]"), seen = new Set();
      const ranges = [...element.querySelectorAll("input[type=range]")], buttons = [...element.querySelectorAll("button:not([data-reset]):not([data-sound])")];
      let count = 0;
      const read = () => { count++; window.readableText(element).forEach((line) => seen.add(line)); };
      const extremes = () => {
        for (let combo = 0; combo < 3 ** ranges.length; combo++) {
          ranges.forEach((range, i) => { range.value = [range.min, (Number(range.min) + Number(range.max)) / 2, range.max][Math.floor(combo / 3 ** i) % 3]; range.dispatchEvent(new Event("input", { bubbles: true })); });
          read();
        }
      };
      for (const button of [null, ...buttons]) { button?.click(); extremes(); }
      for (const range of ranges.slice(0, 2)) { for (range.value = range.min; ; range.stepUp()) { range.dispatchEvent(new Event("input", { bubbles: true })); read(); if (range.value === range.max) break; } } // cada tira, cada valor
      for (const button of element.querySelectorAll("button:not([data-sound])")) { button.click(); await new Promise((done) => setTimeout(done, 600)); read(); } // aria-live
      element.querySelectorAll("[data-kill]").forEach((el) => { el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); read(); });
      window.dispatchEvent(new PointerEvent("pointerup"));
      return { count, lines: [...seen] };
    });
    const problems = [...new Set(states.lines.flatMap(misnamed))];
    check(states.count > 5 && !problems.length, `${lesson.diagramId}: ${states.lines.length} textos em ${states.count} estados`, problems);
    const nested = [...new Set(states.lines.flatMap(nestedParentheses))];
    check(!nested.length, `${lesson.diagramId}: sem parêntesis dentro de parêntesis em nenhum estado`, nested);
  }
  await page.locator("#open-glossary").click();
  // “VCO = Voltage-Controlled Oscillator” é o significado da sigla, só no glossário.
  await page.locator(".gl-long").evaluateAll((all) => all.forEach((el) => el.remove()));
  await naming(page, "glossário", "#glossary");
});

for (const width of [390, 820, 1180, 1440]) {
  await scenario("rótulos dos diagramas", width, { url: app, init: [NAMING_TOOLS], ...still }, async (page) => {
    for (const lesson of published) {
      await goTo(page, `#/${SLUG}/licao/${lesson.number}`, lesson.title.replace("9 V", "9\u00a0V"));
      await ready(page);
      const problems = await page.evaluate(() => {
        const element = document.querySelector("[data-diagram]"), found = new Set();
        const look = () => {
          for (const svg of element.querySelectorAll("svg")) if (svg.querySelector("text")) window.labelCollisions(svg).forEach((problem) => found.add(problem));
          for (const el of element.querySelectorAll("*")) if (!(el instanceof SVGElement) && !el.matches(".sr-only") && el.clientWidth && el.scrollWidth > el.clientWidth + 1) found.add(`cortado: ${el.textContent.trim().slice(0, 60)}`);
          if (document.documentElement.scrollWidth > innerWidth) found.add("scroll horizontal");
        };
        look();
        for (const button of element.querySelectorAll("button:not([data-sound])")) {
          button.click();
          look();
          for (const end of ["min", "max"]) { element.querySelectorAll("input[type=range]").forEach((range) => { range.value = range[end]; range.dispatchEvent(new Event("input", { bubbles: true })); }); look(); }
        }
        return [...found];
      });
      check(!problems.length, `${lesson.diagramId}: nenhum rótulo cortado, sobreposto ou fora do desenho`, problems);
    }
  });
}

await browser.close();
close();
console.log(failures ? `\nFALHOU: ${failures} verificação(ões)` : "\nOK: todas as verificações passaram");
process.exit(failures ? 1 : 0);
