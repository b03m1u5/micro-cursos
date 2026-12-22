#!/usr/bin/env node
// Verificação headless do motor, da Lição 1 e das Lições 6–10, a 1440px e 390px.
// Uso:  node scripts/verify-engine.mjs
// Requer playwright-core + um Chromium do Playwright instalado.
// Se o playwright-core não estiver resolúvel, define PLAYWRIGHT_CORE=/caminho/para/node_modules/playwright-core
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { root, startServer } from "./static-server.mjs";

const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_CORE || "playwright-core");

const SLUG = "eletronica-sintetizadores";
const KEY = `micro-cursos:${SLUG}:progress`;
const FIXTURE = "curso-minimo";
const PUBLISHED = [1, 6, 7, 8, 9, 10]; // lições que devem estar publicadas
const shots = path.join(root, "engine", "screenshots");
const courseShots = path.join(root, "courses", SLUG, "screenshots"); // capturas das Lições 6–10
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
const terms = readJson(`courses/${SLUG}/glossary.json`).terms;
const published = course.lessons.filter((lesson) => lesson.status === "published");
const phase = (n) => course.lessons.filter((lesson) => lesson.phase === n);

console.log("dados do curso");
check(manifest.courses.filter((c) => c.default).length === 1 && manifest.courses.every((c) => c.slug && c.title && c.summary), "courses/index.json: slug, title, summary e um só default");
check(course.lessons.length === 40 && course.lessons.every((lesson, i) => lesson.number === i + 1), "40 lições numeradas de 1 a 40", course.lessons.map((l) => l.number));
check([1, 2, 3, 4].every((n) => phase(n).length === 10), "4 fases com 10 lições cada");
check(published.map((l) => l.number).join() === PUBLISHED.join(), `publicadas: só as lições ${PUBLISHED.join(", ")}`, published.map((l) => l.number));
check(course.lessons.every((l) => l.status === "published" ? l.file && l.diagramId && l.diagramModule : !l.file && !l.diagramId && !l.diagramModule), "publicadas têm file, diagramId e diagramModule; as restantes não têm nenhum");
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
  const missingInDiagram = [...module.matchAll(/\bterm\("([^"]+)"/g)].map((m) => m[1]).filter((id) => !terms.some((t) => t.id === id));
  check(!missingInDiagram.length, `Lição ${lesson.number}: os termos do diagrama existem no glossário`, missingInDiagram);
  if (lesson.synthesis) {
    const exercise = [blocks.check.scenario].flat().join("\n");
    const minutes = [...exercise.matchAll(/^\*\*\d+\. .*?\((\d+) min\)/gm)].map((m) => Number(m[1]));
    check(/Mini-exercício opcional · 20 min/.test(exercise) && minutes.length >= 3 && minutes.reduce((a, b) => a + b, 0) === 20, `Lição ${lesson.number}: Síntese com mini-exercício opcional, passos que somam 20 min`, minutes);
  }
}
const courseText = filesIn(`courses/${SLUG}`).filter((f) => /\.(json|js)$/.test(f)).map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n");
const badUnits = courseText.match(/\d(?:mA|kΩ|Ω|mAh)(?!\p{L})|\d\.\d+ (?:V|mA|kΩ|Ω)/gu);
check(!badUnits, "números em pt-PT: espaço antes da unidade e vírgula decimal", badUnits);
// Os ids em [[capacitor]] não são texto para o aluno: o motor mostra o nome do glossário.
const brazilian = courseText.replace(/\[\[[a-z0-9-]+/g, "[[").match(/(?<!\p{L})(?:tela|arquivo|usuário|você|capacitor(?!")|elétrons|registrar|contato)(?!\p{L})/giu)?.filter((w) => w !== "Capacitor");
check(!brazilian?.length, "sem formas pt-BR conhecidas", brazilian);

// O motor não pode mencionar nada de um curso concreto: slugs, títulos, ids ou termos.
const engineFiles = filesIn("engine").filter((f) => /\.(js|css|html)$/.test(f));
const words = [
  ...manifest.courses.flatMap((c) => [c.slug, c.title]), ...course.phases.flatMap((p) => [p.title, p.titleEn]),
  ...course.lessons.flatMap((l) => [l.slug, l.title, l.titleEn, l.diagramId, l.diagramModule, l.file]),
  ...terms.flatMap((t) => [t.en, t.pt]), "sintetizador", "sintetizadores", "Sintetizadores", "eletrónica", "pedal", "pilha",
].filter(Boolean);
const leaks = engineFiles.flatMap((file) => {
  const text = fs.readFileSync(path.join(root, file), "utf8");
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
  const clean = await page.evaluate(() => scrollY === 0 && !document.querySelector(".toast.show"));
  check(clean, `captura limpa: ${name}-${width}.png`);
  await page.screenshot({ path: path.join(dir, `${name}-${width}.png`), ...options });
}
// Capturas com movimento reduzido: os pontos ficam parados e as imagens são reprodutíveis.
const still = { reducedMotion: "reduce" };
const lessonTitle = published[0].title;

// Caminhos que um course.json não pode usar, com o motivo.
const badPaths = {
  "vazio": "", "não é texto": 7, "../": "../../package.json", ".. a meio": "diagrams/../../../package.json", "..%2f": "..%2f..%2fpackage.json", "..%2F": "..%2F..%2Fpackage.json",
  "%2e%2e": "%2e%2e/%2e%2e/package.json", "%5c": "..%5c..%5cpackage.json", "\\": "..\\..\\package.json", "?": "diagrams/ohm-loop.js?x=1", "#": "diagrams/ohm-loop.js#x",
  "barra inicial": "/package.json", "//host": "//example.com/x.js", "URL https": "https://example.com/x.js", "data:": "data:text/javascript,export function mount(){}", "quebra de linha": "diagrams/ohm-loop.js\n",
};
const badSlugs = ["", "..", ".", "a/b", "..%2f..", "a\\b", "A", "a?b", "a#b", "https://example.com", `${SLUG}\n`, null];

async function restOfLessonWorks(page) {
  await page.locator('.term[data-term="current"], .term[data-term="sample-term"]').first().click();
  check(await glossaryOpen(page), "o glossário continua a abrir");
  await page.keyboard.press("Escape");
  await page.locator("details.answer summary").click();
  check(await page.locator("details.answer .a-body").isVisible(), "“Ver resposta” continua a funcionar");
  await page.locator("#done-btn").click();
  check((await page.locator("#done-btn").getAttribute("aria-pressed")) === "true", "“Marcar como concluída” continua a funcionar");
}

/* ---------- Lições 6–10: controlos de cada diagrama ---------- */

const main = (page) => text(page, "[data-main]");
const plain = async (page, selector) => (await text(page, selector)).replaceAll("\u00a0", " ");
const expectMain = async (page, expected, message) => check((await main(page)) === expected, `${message} → ${expected}`, await main(page));
const pressed = (page, selector) => page.locator(selector).first().getAttribute("aria-pressed");
const near = async (page, expected, tolerance, message) => {
  const value = Number((await main(page)).replace(" V", "").replace(",", "."));
  check(Math.abs(value - expected) <= tolerance, message, await main(page));
};

const DIAGRAM_CHECKS = {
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
    check((await pressed(page, "[data-gate]")) === "false" && /Release/.test(await text(page, "[data-note]")) && falling !== "4,99 V", "gate desligado → descarga animada", falling);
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
    await expectMain(page, "Serra interna", "sem cabo, normalizado");
    await page.locator('[data-wave="square"]').click();
    await expectMain(page, "Quadrada", "SPDT na outra posição");
    await page.locator("[data-plug]").click();
    check((await main(page)) === "Sinal externo" && /contacto normal aberto/.test(await text(page, "[data-formula]")), "ficha inserida → sinal externo, contacto normal aberto", await main(page));
    await page.locator("[data-external]").click();
    check((await main(page)) === "Silêncio" && /outra ponta/.test(await text(page, "[data-note]")), "cabo solto na outra ponta → silêncio", await main(page));
    await page.waitForTimeout(100);
    check((await frames(page)) === 0, "em silêncio a animação para");
    await page.locator("[data-svg-jack]").click();
    await expectMain(page, "Quadrada", "clicar no jack do desenho retira a ficha");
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
    check(held.join() === "Silêncio,true" && (await main(page)) === "Quadrada" && (await pressed(page, "[data-kill]")) === "false", "botão momentâneo com o rato: só corta enquanto premido", held);
    await page.locator("[data-kill]").focus();
    for (const key of ["Space", "Enter"]) {
      await page.keyboard.down(key);
      const down = await main(page);
      await page.keyboard.up(key);
      check(down === "Silêncio" && (await main(page)) === "Quadrada", `botão momentâneo com ${key}`, down);
    }
    await page.locator("[data-reset]").click();
    await expectMain(page, "Serra interna", "Repor");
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
    check((await main(page)) === "±12,0 V" && /por carril/.test(await formula()), "Eurorack → ±12,0 V, potência por carril", await main(page));
    await page.locator("[data-reset]").click();
    await setRange(page, "[data-load]", 500);
    await setRange(page, "[data-cap]", 0);
    check(/Ripple/.test(await note()), "condensador pequeno e muita corrente → aviso de ripple", await note());
    await page.locator("[data-reset]").click();
    await page.locator("[data-polarity]").click();
    check((await main(page)) === "0,0 V" && /díodo bloqueia/.test(await note()), "polaridade invertida com díodo → 0,0 V, nada se estraga", await note());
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
    check(/Schottky bloqueia/.test(await text(page, "[data-note]")) && (await text(page, "[data-svg-rail]")) === "0,0 V", "pilha invertida → carril a 0,0 V");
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

/* Percorre todas as opções com os sliders nos extremos: nada pode mostrar NaN, Infinity ou undefined. */
const sweep = (page) => page.evaluate(() => {
  const element = document.querySelector("[data-diagram]");
  const ranges = [...element.querySelectorAll("input[type=range]")];
  const buttons = [...element.querySelectorAll("button.toggle:not([data-sound]):not([data-reset])")];
  const bad = new Set();
  let states = 0;
  const inspect = () => {
    states++;
    const found = element.innerHTML.match(/NaN|Infinity|undefined|null|∞/);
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
});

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

async function checkMiniExercise(page) {
  const steps = await page.locator(".scenario .q").allTextContents();
  check(steps.some((step) => step.startsWith("Mini-exercício opcional · 20")) && steps.filter((step) => /^\d\. .*min\)/.test(step)).length === 4, "Síntese 2: mini-exercício opcional de 20 min com 4 passos", steps.map((s) => s.slice(0, 40)));
  check(await page.locator(".scenario .q", { hasText: "Mini-exercício opcional" }).isVisible(), "o mini-exercício está visível sem abrir a resposta");
}

for (const width of [1440, 390]) {
  await scenario("índice, primeira visita", width, { url: app, ...still }, async (page) => {
    check((await page.evaluate(() => location.hash)) === `#/${SLUG}`, "sem hash → curso por omissão do manifesto");
    check((await heading(page)) === course.title && (await page.title()).startsWith(course.title), "título do curso");
    check(await page.locator(".welcome").isVisible(), "boas-vindas visíveis");
    check((await text(page, "#pg-done")) === "0" && /10 lições/.test(await text(page, ".progress-count")), "progresso 0 / 10 lições");
    check((await text(page, "#pg-continue")) === "Começar pela Lição 1 →", "“Começar pela Lição 1”");
    check((await page.locator(".lessons .lesson-row").count()) === 10 && (await page.locator(".lessons a").evaluateAll((links) => links.map((a) => a.dataset.lesson).join())) === PUBLISHED.join(), "Fase 1: 10 lições, só as publicadas são links");
    check((await page.locator(".soon-list li").count()) === 30, "30 títulos “Em breve” nas fases 2–4");
    const soonTitles = await page.locator(".soon-list li span").allTextContents();
    check(soonTitles.join("|") === course.lessons.slice(10).map((l) => l.title).join("|"), "títulos 11–40 iguais aos do course.json");
    check((await page.locator(".soon-list a, .soon-list button, .lesson-row.soon a").count()) === 0, "títulos “Em breve” sem links nem botões");
    await screenshot(page, "index-primeira-visita", width);
    await page.locator("details.phase-soon summary").first().click();
    await page.locator(".soon-list li").first().click();
    await page.locator(".lesson-row.soon").first().click();
    check((await page.evaluate(() => location.hash)) === `#/${SLUG}`, "clicar num título “Em breve” não navega");
    for (const n of [2, 11, 40]) {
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
    check((await page.locator("#next-lesson").evaluate((el) => el.tagName)) === "DIV", "“Seguinte” não é navegável enquanto a Lição 2 está “Em breve”");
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
    check((await read()) === "0,00 mA" && /Sem Voltage/.test(await text(page, "[data-note]")) && (await text(page, "[data-svg-glow]")) === "brilho 0%", "V = 0 → 0,00 mA, lâmpada apagada", await read());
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
    check(/Current: 20,2 miliamperes/.test(await text(page, "[data-live]")), "aria-live anuncia o resultado", await text(page, "[data-live]"));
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
    for (const [query, id] of [["tensao", "voltage"], ["TENSÃO", "voltage"], ["VOLTAGE", "voltage"], ["ohms law", "ohms-law"], ["condensador", "capacitor"], ["Capacitor", "capacitor"], ["op amp", "op-amp"]]) {
      await page.locator("#gl-q").fill(query);
      check((await page.locator(".gl-item").first().getAttribute("id")) === `gl-${id}` && (await page.locator(".gl-item").count()) < terms.length, `pesquisa “${query}” → ${id} em primeiro lugar`);
    }
    await page.locator("#gl-q").fill("<b>zzz</b>");
    check(/<b>zzz<\/b>/.test(await text(page, ".gl-empty")), "pesquisa sem resultados mostra o texto escapado");
    await page.keyboard.press("Escape");
    check(!(await glossaryOpen(page)), "Escape fecha o glossário à primeira, com texto na pesquisa");
    check((await page.evaluate(() => document.activeElement?.dataset.term)) === "voltage", "o foco volta ao termo de origem");
    await page.locator("#open-glossary").click();
    check((await page.evaluate(() => document.activeElement?.id)) === "gl-q", "botão Glossário abre com o foco na pesquisa");
    await page.keyboard.press("Escape");

    // Verificação prática e progresso
    check(!(await page.locator(".a-body").isVisible()), "resposta escondida por omissão");
    await page.locator("details.answer summary").click();
    check(await page.locator(".a-body").isVisible(), "“Ver resposta” mostra a resposta");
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
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ completed: [1], lastVisited: 1, updatedAt: null })), KEY);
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

  for (const lesson of published.filter((l) => DIAGRAM_CHECKS[l.diagramId])) {
    const name = `licao-${String(lesson.number).padStart(2, "0")}`;
    await scenario(`Lição ${lesson.number} · ${lesson.diagramId}`, width, { url: app }, async (page) => {
      await page.locator(`.lesson-row[data-lesson="${lesson.number}"]`).click();
      await ready(page);
      check((await page.evaluate(() => location.hash)) === `#/${SLUG}/licao/${lesson.number}` && (await heading(page)).replaceAll("\u00a0", " ") === lesson.title, "índice → lição por hash");
      check((await page.locator(".block").count()) === 4 && (await page.locator(".keyterm .term").count()) >= 3 && (await page.locator(".link-card").count()) === 2, "4 blocos, 3 termos-chave e 2 ligações");
      const next = published.find((l) => l.number === lesson.number + 1);
      check((await page.locator("#next-lesson").evaluate((el) => el.tagName)) === (next ? "A" : "DIV"), next ? `“Seguinte” leva à Lição ${next.number}` : "“Seguinte” não é navegável: a próxima lição está “Em breve”");
      await DIAGRAM_CHECKS[lesson.diagramId](page);
      await page.waitForTimeout(500);
      check((await text(page, "[data-live]")).length > 20, "aria-live anuncia o resultado", await text(page, "[data-live]"));
      const extremes = await sweep(page);
      check(!extremes.bad.length && extremes.states >= 16, `${extremes.states} estados extremos sem NaN, Infinity nem undefined`, extremes);
      await checkLifecycle(page, lesson);
      await page.reload({ waitUntil: "networkidle" }); // volta a uma instância montada pelo motor
      await ready(page);
      check(!(await page.locator(".a-body").isVisible()), "resposta escondida por omissão");
      if (lesson.synthesis) await checkMiniExercise(page);
      await page.locator("details.answer summary").click();
      check(await page.locator(".a-body").isVisible(), "“Ver resposta” mostra a resposta");
      const broken = await page.locator("#app").evaluate((el) => el.innerText.match(/\[\[|\]\]|\*\*/)?.[0] ?? null);
      check(broken === null, "sem marcação por interpretar no texto", broken);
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
      await screenshot(page, name, width, { fullPage: true }, courseShots);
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
      if (lesson.synthesis) await checkMiniExercise(page);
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
      await goTo(page, `#/${SLUG}/licao/${lesson.number}`, lesson.title);
      await ready(page);
      const decoded = await page.locator(".lc-icon img").evaluateAll((images) => Promise.all(images.map((i) => i.decode().then(() => true, () => false))));
      check(decoded.length === 2 && decoded.every(Boolean), `Lição ${lesson.number}, ícones e diagrama abrem sem rede`);
    }
  });

  const withLesson = (changes) => async (route) => {
    const json = structuredClone(course);
    Object.assign(json.lessons[0], changes);
    await route.fulfill({ json });
  };
  await scenario("diagrama sem id", width, { url: `${app}#/${SLUG}/licao/1`, ...still, routes: { "**/course.json": withLesson({ diagramId: null }) } }, async (page) => {
    await fallback(page);
    check(/uma pilha \(Voltage\)/.test(await text(page, ".fb-alt")) && (await page.locator("[data-retry]").count()) === 0, "id em falta → descrição em texto");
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

  await scenario("§7.12: curso novo só com registo no manifesto", width, { url: fixtureApp }, async (page) => {
    check((await heading(page)) === course.title, "o curso por omissão mantém-se");
    await page.locator(`.course-list a[href="#/${FIXTURE}"]`).click();
    await page.locator("#app h1", { hasText: "Curso <mínimo>" }).waitFor();
    check((await heading(page)) === 'Curso <mínimo> & "seguro"' && (await page.locator("#app img").count()) === 0, "o curso novo abre e o texto dos dados aparece escapado");
    check((await page.locator(".lessons a").count()) === 3 && (await page.locator(".lesson-row.soon").count()) === 1, "3 lições publicadas e 1 “Em breve”");
    await page.locator('.lesson-row[data-lesson="1"]').click();
    await ready(page);
    await page.locator("#counter").click();
    check((await text(page, "#counter")) === "1", "o diagrama do curso novo monta e reage");
    await page.locator("#open-glossary").click();
    check((await page.locator(".gl-item").count()) === 1 && (await text(page, ".gl-en")) === "Sample <Term>", "glossário próprio do curso novo");
    await page.keyboard.press("Escape");
    await page.locator("#done-btn").click();
    check((await stored(page, `micro-cursos:${FIXTURE}:progress`)).completed.join() === "1" && (await stored(page)) === null, "progresso separado por curso");
    await page.locator("#next-lesson").click();
    await fallback(page);
    check((await heading(page)) === "Sem diagrama registado", "“Seguinte” navega quando a lição está publicada; sem id → fallback");
    await page.locator("#next-lesson").click();
    await page.locator("#app h1", { hasText: "falha ao montar" }).waitFor();
    await fallback(page);
    check(!/conteúdo parcial/.test(await text(page, "#app")), "mount() que falha não deixa conteúdo parcial");
    await restOfLessonWorks(page);
  });
}

await browser.close();
close();
console.log(failures ? `\nFALHOU: ${failures} verificação(ões)` : "\nOK: todas as verificações passaram");
process.exit(failures ? 1 : 0);
