#!/usr/bin/env node
// Verificação headless do catálogo, dos temas por curso e do progresso separado, a 1440px e 390px.
// No fim abre todos os cursos de courses/ e todas as suas lições publicadas: é o teste de um curso novo no browser.
// Uso:  PLAYWRIGHT_CORE=/caminho/playwright-core CHROMIUM_PATH=/caminho/chromium node scripts/verify-catalog.mjs
//       SHOTS_DIR=/pasta  também grava capturas nessa pasta. Sem isso, não escreve nada.
// Usa uma porta livre escolhida pelo sistema. Os cursos de scripts/fixtures/courses/ só existem aqui: nunca entram em courses/.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { labelCollisions, nestedParentheses, nomenclature, readableText } from "./nomenclature.mjs";
import { root, startServer } from "./static-server.mjs";
import { LOCAL_FONTS } from "./validate-course.mjs";
import { parseTheme } from "../engine/core/theme.js";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const executablePath = process.env.CHROMIUM_PATH?.replace(/^~(?=\/)/, os.homedir());
const shotsDir = process.env.SHOTS_DIR;
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

const BASE = "eletronica-sintetizadores", PHOTO = "fotografia-analogica", BREAD = "massa-mae";
const FIXTURES = [PHOTO, BREAD];
const keyOf = (slug) => `micro-cursos:${slug}:progress`;
// Tal como a versão anterior da app o deixou no browser. Tem de sobreviver byte a byte.
const OLD_PROGRESS = '{"completed":[1,2,4],"lastVisited":3,"updatedAt":"2026-12-01T10:00:00.000Z"}';

let passes = 0, failures = 0;
function check(condition, message, got) {
  if (condition) passes++; else failures++;
  console.log(`  ${condition ? "✓" : "✗"} ${message}${condition || got === undefined ? "" : ` (obtido: ${JSON.stringify(got)})`}`);
}
const json = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const fixtureDir = "scripts/fixtures/courses";
const entry = (slug, dir) => { const { title, summary } = json(`${dir}/${slug}/course.json`); return { slug, title, summary }; };
const catalog = [entry(BASE, "courses"), ...FIXTURES.map((slug) => entry(slug, fixtureDir))];

// /fixture/ é a mesma app com mais dois cursos registados; engine/ é servido tal como está no disco.
const { origin, close } = await startServer({
  resolve(pathname) {
    if (pathname === "/fixture/courses/index.json") return { json: { courses: catalog } };
    if (FIXTURES.some((slug) => pathname.startsWith(`/fixture/courses/${slug}/`))) return path.join(root, fixtureDir, pathname.slice("/fixture/courses/".length));
    if (pathname.startsWith("/fixture/")) return path.join(root, pathname.slice("/fixture".length));
    return null;
  },
});
const app = `${origin}/fixture/engine/`, production = `${origin}/engine/`;
const browser = await chromium.launch({ executablePath });
console.log(`Chromium ${browser.version()} · ${origin}`);

/* Abre uma página limpa, corre o cenário e confirma sempre: consola, rede e largura. */
async function scenario(name, width, { url = app, routes = {}, storage = {}, init = [], expected = [] }, run) {
  console.log(`\n${name} @ ${width}px`);
  const context = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 844 }, deviceScaleFactor: width > 600 ? 1 : 2, locale: "pt-PT", reducedMotion: "reduce" });
  const page = await context.newPage();
  const problems = [], external = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !expected.some((ok) => ok.test(m.text()))) problems.push(`[${m.type()}] ${m.text()} ${m.location().url}`); });
  page.on("pageerror", (error) => problems.push(`[pageerror] ${error}`));
  page.on("request", (request) => { if (!request.url().startsWith(`${origin}/`) && !/^(?:data|file):/.test(request.url())) external.push(request.url()); });
  await page.addInitScript((items) => { try { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value); } } catch { /* armazenamento bloqueado */ } }, storage);
  for (const script of init) await page.addInitScript(script);
  for (const [pattern, handler] of Object.entries(routes)) await page.route(pattern, handler);
  try {
    await page.goto(url, { waitUntil: "networkidle" });
    await run(page, context);
    await noOverflow(page, "no fim");
  } catch (error) {
    check(false, "cenário completo", String(error).split("\n").slice(0, 4).join(" "));
  }
  check(!problems.length, "0 erros, 0 avisos de consola e 0 pageerror", problems);
  check(!external.length, "0 pedidos externos", external);
  await context.close();
}

const text = async (page, selector) => (await page.locator(selector).first().textContent()).replaceAll("\u00a0", " ").trim();
const hash = (page) => page.evaluate(() => location.hash);
const raw = (page, slug) => page.evaluate((key) => localStorage.getItem(key), keyOf(slug));
const heading = (page, title) => page.locator("#app h1", { hasText: title }).waitFor();
const cards = (page) => page.locator(".cc").first().waitFor();
const ready = (page) => page.locator('[data-diagram-card][data-state="ready"]').waitFor();
const cardLink = (page, slug) => page.locator(`.cc[data-course="${slug}"] a.btn`);
const bars = (page) => page.locator(".cc [role=progressbar]").evaluateAll((all) => all.map((bar) => `${bar.getAttribute("aria-valuenow")}/${bar.getAttribute("aria-valuemax")}`).join(" "));
async function noOverflow(page, where) {
  const found = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth - innerWidth,
    outside: [...document.querySelectorAll("body *")].filter((el) => { const box = el.getBoundingClientRect(); return box.width && !el.closest("svg, dialog, .toast, .sr-only") && (box.right > innerWidth + 0.5 || box.left < -0.5); }).map((el) => el.className || el.tagName),
  }));
  check(found.scroll <= 0 && !found.outside.length, `sem overflow horizontal: ${where}`, found);
}
async function shot(page, name, width) {
  if (!shotsDir) return;
  await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(shotsDir, `${name}-${width}.png`), fullPage: true });
}
const look = (page) => page.evaluate(() => {
  const css = (selector) => getComputedStyle(document.querySelector(selector));
  const body = css("body");
  return { background: body.backgroundColor, texture: body.backgroundImage, text: body.fontFamily, title: css("#app h1").fontFamily, label: css(".eyebrow").fontFamily, accent: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() };
});
/* O tipo de letra que o browser desenhou mesmo, e não só o que o CSS pede. */
async function drawnFont(page, selector) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
  const { root: document } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: document.nodeId, selector });
  const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
  await cdp.detach();
  const [font] = fonts.sort((a, b) => b.glyphCount - a.glyphCount);
  return `${font?.familyName}${font?.isCustomFont ? " (incluída)" : ""}`;
}
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

console.log("\nfixtures");
for (const slug of FIXTURES) for (const file of ["kit.js", "terms.js"]) {
  check(fs.readFileSync(path.join(root, fixtureDir, slug, "diagrams/lib", file)).equals(fs.readFileSync(path.join(root, "courses", BASE, "diagrams/lib", file))), `${slug}: diagrams/lib/${file} é igual ao do curso-modelo`);
}
check(json("courses/index.json").courses.every((course) => !FIXTURES.includes(course.slug)) && FIXTURES.every((slug) => !fs.existsSync(path.join(root, "courses", slug))), "as fixtures não estão no catálogo de produção");

for (const width of [1440, 390]) {
  await scenario("catálogo", width, { storage: { [keyOf(BASE)]: OLD_PROGRESS } }, async (page) => {
    await cards(page);
    check((await hash(page)) === "" && (await text(page, "#app h1")) === "Os teus micro-cursos", "a página inicial é o catálogo");
    check((await page.locator(".cc h3").allTextContents()).join("|") === catalog.map((course) => course.title).join("|"), "lista todos os cursos registados, com Eletrónica em primeiro", await page.locator(".cc h3").allTextContents());
    check((await text(page, ".phase-head .pill")) === "3 cursos", "conta os cursos");
    check((await bars(page)) === "3/10 0/2 0/1", "uma barra por curso, com o progresso antigo de Eletrónica: 3/10, 0/2, 0/1", await bars(page));
    check((await page.locator(".cc-meta .pill:first-child").allTextContents()).join() === "Em curso,Por começar,Por começar", "estado de cada curso");
    check((await page.locator(".cc a.btn").allTextContents()).join("|") === "Continuar o curso →|Começar o curso →|Começar o curso →", "ação de cada curso");
    const samples = await page.locator(".cc-sample").evaluateAll((all) => all.map((el) => { const css = getComputedStyle(el); return `${css.backgroundColor} ${css.fontFamily}`; }));
    check(new Set(samples).size === 3, "cada cartão mostra o fundo e a fonte do seu curso", samples);
    check((await look(page)).background === "rgb(255, 255, 255)", "a página do catálogo usa o tema de base");
    check(!(await page.locator("#all-courses").isVisible()) && !(await page.locator("#open-glossary").isVisible()), "sem “Todos os cursos” nem glossário no catálogo");
    const pictures = await page.locator(".cc img").evaluateAll((all) => all.every((img) => img.complete && img.naturalWidth > 0));
    check(pictures && (await page.locator(".cc img").count()) === 3, "as 3 ilustrações carregam");
    check((await raw(page, BASE)) === OLD_PROGRESS, "abrir o catálogo não toca no progresso guardado", await raw(page, BASE));
    await noOverflow(page, "catálogo");
    await shot(page, "catalogo-3-cursos", width);
    await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
    check((await page.evaluate(() => document.activeElement.getAttribute("href"))) === `#/${BASE}`, "o primeiro cartão alcança-se com o teclado");
    await page.keyboard.press("Enter");
    await heading(page, catalog[0].title);
    check((await hash(page)) === `#/${BASE}`, "Enter abre o índice do curso");
  });

  await scenario("navegação catálogo ↔ índice ↔ lição", width, {}, async (page) => {
    await page.locator(`.cc[data-course="${PHOTO}"]`).scrollIntoViewIfNeeded();
    const sample = await page.locator(`.cc[data-course="${PHOTO}"] .cc-sample`).boundingBox();
    await page.mouse.click(sample.x + 30, sample.y + sample.height / 2); // longe do botão
    await heading(page, "Fotografia Analógica");
    check((await hash(page)) === `#/${PHOTO}` && (await page.locator(".lessons .lesson-row").count()) === 2, "clicar em qualquer ponto do cartão abre o índice de lições do curso");
    check((await page.evaluate(() => document.activeElement.tagName)) === "H1", "o foco passa para o título");
    await page.locator('.lesson-row[data-lesson="1"]').click();
    await ready(page);
    check((await hash(page)) === `#/${PHOTO}/licao/1` && (await page.locator(".block").count()) === 4, "índice → lição, com os 4 blocos");
    await page.goBack(); await heading(page, "Fotografia Analógica");
    check((await hash(page)) === `#/${PHOTO}`, "Retroceder: lição → índice");
    await page.goBack(); await cards(page);
    check((await hash(page)) === "" && (await page.locator(".cc").count()) === 3, "Retroceder: índice → catálogo");
    await page.goForward(); await heading(page, "Fotografia Analógica");
    await page.goForward(); await ready(page);
    check((await hash(page)) === `#/${PHOTO}/licao/1`, "Avançar: catálogo → índice → lição");
    check((await page.locator(".crumbs a").evaluateAll((links) => links.map((a) => `${a.textContent} ${a.hash}`))).join("|") === `Cursos #/|Fotografia Analógica #/${PHOTO}`, "a localização liga ao catálogo e ao índice");
    await page.locator(".lesson-foot a.btn").first().click(); await heading(page, "Fotografia Analógica");
    check((await hash(page)) === `#/${PHOTO}`, "“← Índice” volta ao índice do curso");
    await page.locator("#all-courses").click(); await cards(page);
    check((await hash(page)) === "#/", "“Todos os cursos” volta ao catálogo");
    await cardLink(page, BREAD).click(); await heading(page, "Massa Mãe");
    await page.locator("#brand").click(); await cards(page);
    check((await hash(page)) === "#/", "o logótipo volta ao catálogo");
    for (const wrong of ["#/nao-existe", "#/__proto__", "#/%E0%A4%A"]) {
      await page.evaluate((h) => { location.hash = h; }, wrong); await heading(page, "Página não encontrada");
      await page.locator("#app .message a").click(); await cards(page);
    }
    check(true, "endereços desconhecidos têm um caminho de volta ao catálogo");
  });

  await scenario("links diretos antigos", width, { url: `${app}#/${BASE}/licao/3`, storage: { [keyOf(BASE)]: OLD_PROGRESS } }, async (page) => {
    await ready(page);
    check(/Série \(Series\)/.test(await text(page, "#app h1")), "#/<slug>/licao/<n> abre a lição sem passar pelo catálogo");
    const saved = JSON.parse(await raw(page, BASE));
    check(saved.completed.join() === "1,2,4" && saved.lastVisited === 3, "visitar uma lição mantém as concluídas", saved);
    await page.evaluate((h) => { location.hash = h; }, `#/${BASE}`); await page.locator("#pg-done").waitFor();
    check((await text(page, "#pg-done")) === "3" && (await text(page, "#pg-continue")) === "Continuar · Lição 3 →", "#/<slug> abre o índice com o progresso antigo");
  });

  await scenario("progresso separado por curso", width, { storage: { [keyOf(BASE)]: OLD_PROGRESS } }, async (page) => {
    await cardLink(page, PHOTO).click();
    await page.locator("#pg-continue").click(); await ready(page);
    await page.locator("#done-btn").click();
    check((await raw(page, BASE)) === OLD_PROGRESS, "concluir uma lição de Fotografia não altera um byte do progresso de Eletrónica", await raw(page, BASE));
    check(JSON.parse(await raw(page, PHOTO)).completed.join() === "1" && (await raw(page, BREAD)) === null, "cada curso escreve só na sua chave");
    await page.locator("#all-courses").click(); await cards(page);
    check((await bars(page)) === "3/10 1/2 0/1", "o catálogo atualiza-se: 3/10, 1/2, 0/1", await bars(page));
    await cardLink(page, BREAD).click(); await page.locator("#pg-continue").click(); await ready(page);
    await page.locator("#done-btn").click();
    await page.goto(app); await page.reload(); await cards(page);
    check((await bars(page)) === "3/10 1/2 1/1" && (await page.locator(`.cc[data-course="${BREAD}"] .pill`).first().textContent()) === "Concluído", "mantém-se depois de recarregar; curso completo → “Concluído”", await bars(page));
    const keys = await page.evaluate(() => Object.keys(localStorage).sort());
    check(keys.join() === [BASE, PHOTO, BREAD].map(keyOf).sort().join(), "uma chave micro-cursos:<slug>:progress por curso, sem mais nada", keys);
    await page.evaluate((key) => localStorage.setItem(key, "{estragado"), keyOf(PHOTO)); await page.reload(); await cards(page);
    check((await bars(page)) === "3/10 0/2 1/1", "progresso ilegível num curso não afeta os outros", await bars(page));
  });

  const looks = {};
  for (const slug of [BASE, ...FIXTURES]) {
    await scenario(`tema: ${slug}`, width, { url: `${app}#/${slug}` }, async (page) => {
      await page.locator("#pg-done").waitFor();
      const index = await look(page);
      await noOverflow(page, "índice");
      await shot(page, `tema-${slug}-indice`, width);
      await page.locator('.lesson-row[data-lesson="1"]').click(); await ready(page);
      await page.evaluate(() => document.fonts.ready);
      looks[slug] = { ...(await look(page)), drawn: { title: await drawnFont(page, "#app h1"), text: await drawnFont(page, ".analogy"), label: await drawnFont(page, ".toc button") } };
      check(index.background === looks[slug].background && index.title === looks[slug].title, "o mesmo tema no índice e na lição");
      check((await page.locator(".block h2").first().textContent()) === "Modelo mental" && (await page.locator(".block").count()) === 4, "o mesmo formato: 4 blocos");
      check((await page.locator("#app input[type=radio], #app input[type=checkbox]").count()) === 0, "a verificação não é escolha múltipla");
      check(!(await page.locator("#bloco-4 .a-body").isVisible()) && (await text(page, "#bloco-4 summary")) === "Ver resposta", "a resposta começa escondida atrás de “Ver resposta”");
      await page.locator("#bloco-4 summary").click();
      check(await page.locator("#bloco-4 .a-body").isVisible(), "“Ver resposta” mostra a resposta");
      await noOverflow(page, "lição com a resposta aberta");
      await shot(page, `tema-${slug}-licao`, width);
      console.log(`    ${JSON.stringify(looks[slug])}`);
      await page.locator("#all-courses").click(); await cards(page);
      const back = await look(page);
      check(back.background === "rgb(255, 255, 255)" && back.texture === "none" && /^"IBM Plex Sans"/.test(back.text), "voltar ao catálogo repõe o tema de base", back);
    });
  }
  console.log(`\ntemas comparados @ ${width}px`);
  for (const [key, name] of [["background", "fundo"], ["texture", "textura"], ["text", "fonte do texto"], ["title", "fonte dos títulos"], ["label", "fonte das etiquetas"], ["accent", "cor de destaque"]]) {
    const values = Object.values(looks).map((one) => one[key]);
    check(new Set(values).size === 3, `${name}: diferente nos 3 cursos`, values);
  }
  check(looks[BASE].background === "rgb(255, 255, 255)" && looks[BASE].texture === "none" && looks[BASE].accent === "#0f62fe" && looks[BASE].drawn.title === "IBM Plex Sans (incluída)", "Eletrónica mantém a Opção A: branco, #0f62fe e IBM Plex", looks[BASE]);
  check(looks[BREAD].drawn.label === "IBM Plex Mono (incluída)" && /^"Etiquetas de Teste"/.test(looks[BREAD].label), "a fonte incluída na pasta do curso é a que o browser desenha", looks[BREAD].drawn);
  if (process.platform === "darwin") check(looks[PHOTO].drawn.title === "Futura" && looks[PHOTO].drawn.text === "Avenir Next" && looks[BREAD].drawn.text === "Charter", "as fontes locais do macOS são as que o browser desenha", [looks[PHOTO].drawn, looks[BREAD].drawn]);

  await scenario("estado vazio", width, { routes: { "**/courses/index.json": (route) => route.fulfill({ json: { courses: [] } }) } }, async (page) => {
    await page.locator('[data-state="empty"]').waitFor();
    check((await text(page, ".state h2")) === "Ainda não tens cursos" && (await page.locator(".cc").count()) === 0, "sem cursos → explica como pedir o primeiro");
    await shot(page, "estado-vazio", width);
  });

  let mode = "500";
  const flaky = (route) => (mode === "ok" ? route.continue() : mode === "500" ? route.fulfill({ status: 500, body: "500" }) : mode === "rede" ? route.abort() : route.fulfill({ contentType: "application/json", body: mode }));
  await scenario("estado de erro", width, { routes: { "**/courses/index.json": flaky }, storage: { [keyOf(BASE)]: OLD_PROGRESS }, expected: [/Failed to load resource/] }, async (page) => {
    const error = page.locator('[data-state="error"][role="alert"]');
    await error.waitFor();
    check(/courses\/index\.json/.test(await error.textContent()) && /progresso não se perdeu/.test(await error.textContent()), "a lista não responde → mensagem clara, com o progresso a salvo");
    await shot(page, "estado-erro", width);
    for (const next of ["rede", "{estragado", '{"courses":"x"}', '{"courses":[{"slug":"../x"}]}']) {
      mode = next;
      await error.evaluate((el) => { el.dataset.old = "1"; });
      await page.locator("[data-retry]").click();
      await page.locator('[data-state="error"]:not([data-old])').waitFor();
    }
    check(true, "sem rede, JSON inválido, sem lista ou sem slugs válidos → o mesmo estado de erro");
    mode = "ok";
    await page.locator("[data-retry]").click(); await cards(page);
    check((await bars(page)) === "3/10 0/2 0/1" && (await raw(page, BASE)) === OLD_PROGRESS, "“Tentar outra vez” recupera o catálogo e o progresso está intacto", await bars(page));
  });

  await scenario("um curso com problemas não esconde os outros", width, {
    expected: [/Failed to load resource/],
    routes: { [`**/${PHOTO}/course.json`]: (route) => route.fulfill({ status: 404, body: "404" }), [`**/${BREAD}/course.json`]: (route) => route.fulfill({ json: { ...json(`${fixtureDir}/${BREAD}/course.json`), coverImage: "../../x.svg" } }) },
  }, async (page) => {
    await cards(page);
    check((await page.locator(".cc").count()) === 3 && (await page.locator(".cc.broken").count()) === 2, "os dois cursos ilegíveis aparecem assinalados e Eletrónica continua disponível");
    check((await text(page, `.cc[data-course="${PHOTO}"] h3`)) === "Fotografia Analógica", "o curso ilegível mantém o título do catálogo");
    await cardLink(page, BASE).click(); await heading(page, catalog[0].title);
    check(true, "o curso bom abre");
  });

  const theme = json(`${fixtureDir}/${PHOTO}/theme.json`);
  for (const [name, change] of [["com URL externo", { faces: [{ family: "X", file: "https://fonts.example.com/x.woff2" }] }], ["com CSS no nome da fonte", { fonts: { ...theme.fonts, text: ['x"; } body { display: none', "serif"] } }], ["com cor inválida", { colors: { ...theme.colors, page: "red; background: url(//x.example)" } }]]) {
    await scenario(`tema ${name}`, width, { url: `${app}#/${PHOTO}`, expected: [/^Tema ignorado em fotografia-analogica: /], routes: { [`**/${PHOTO}/theme.json`]: (route) => route.fulfill({ json: { ...theme, ...change } }) } }, async (page) => {
      await heading(page, "Fotografia Analógica");
      check((await look(page)).background === "rgb(255, 255, 255)" && (await page.locator(".lessons .lesson-row").count()) === 2, "o tema é ignorado com um aviso e o curso abre com o tema de base");
    });
  }

  await scenario("localStorage bloqueado", width, { init: [() => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("bloqueado", "SecurityError"); } })] }, async (page) => {
    await cards(page);
    check((await bars(page)) === "0/10 0/2 0/1", "o catálogo funciona sem armazenamento", await bars(page));
  });
}

await scenario("aberto por file://", 1440, { url: pathToFileURL(path.join(root, "engine/index.html")).href, expected: [/CORS policy|Failed to load resource/] }, async (page) => {
  check(/node scripts\/static-server\.mjs/.test(await text(page, "#app")), "explica que é preciso o servidor local e qual o comando");
});

if (process.platform === "darwin") {
  console.log("\nfontes locais aceites pelo validador");
  const page = await browser.newPage();
  await page.setContent(LOCAL_FONTS.map((name, i) => `<p id="f${i}" style="font-family:'${name}',monospace">Lição</p>`).join(""));
  const missing = [];
  for (const [i, name] of LOCAL_FONTS.entries()) { const drawn = await drawnFont(page, `#f${i}`); if (!drawn.startsWith(name)) missing.push(`${name} → ${drawn}`); }
  check(!missing.length, `as ${LOCAL_FONTS.length} existem neste Mac`, missing);
  await page.close();
}

/* ---------- Cursos de produção ---------- */

const { courses } = json("courses/index.json");
for (const width of [1440, 390]) {
  await scenario("catálogo de produção", width, { url: production }, async (page) => {
    if (!courses.length) return page.locator('[data-state="empty"]').waitFor();
    await cards(page);
    check((await page.locator(".cc").evaluateAll((all) => all.map((el) => el.dataset.course).join())) === courses.map((course) => course.slug).join() && !(await page.locator(".cc.broken").count()), `mostra os cursos de courses/index.json: ${courses.map((course) => course.slug).join(", ")}`);
    await shot(page, "catalogo", width);
  });

  for (const { slug } of courses) {
    const course = json(`courses/${slug}/course.json`), glossary = json(`courses/${slug}/glossary.json`);
    const misnamed = nomenclature(glossary);
    const naming = async (page, where) => {
      const lines = await page.evaluate(() => window.readableText(document.body));
      const problems = lines.flatMap((line) => [...misnamed(line), ...nestedParentheses(line)]);
      check(lines.length > 2 && !problems.length, `${where}: ${lines.length} textos em “português (English)”`, problems);
    };
    const tools = `window.readableText = ${readableText}; window.labelCollisions = ${labelCollisions};`;
    await scenario(`produção: ${slug}`, width, { url: `${production}#/${slug}`, init: [tools] }, async (page) => {
      await page.locator("#pg-done").waitFor();
      const page_ = course.theme === "default" ? "#ffffff" : parseTheme(json(`courses/${slug}/${course.theme}`)).tokens["--page"];
      check((await look(page)).background === rgb(page_), `fundo do tema: ${page_}`);
      await noOverflow(page, "índice"); await naming(page, "índice");
      for (const lesson of course.lessons.filter((one) => one.status === "published")) {
        await page.evaluate((h) => { location.hash = h; }, `#/${slug}/licao/${lesson.number}`);
        await page.waitForFunction((title) => document.querySelector("#app h1")?.textContent.replaceAll("\u00a0", " ") === title, lesson.title);
        await page.locator('[data-diagram-card]:is([data-state="ready"], [data-state="fallback"])').waitFor();
        check((await page.locator("[data-diagram-card]").getAttribute("data-state")) === "ready", `Lição ${lesson.number}: o diagrama ${lesson.diagramId} monta`);
        await page.locator("#app details").evaluateAll((all) => all.forEach((el) => { el.open = true; }));
        // Todos os botões e os extremos de todos os cursores: nem erros, nem valores impossíveis, nem rótulos cortados.
        const bad = await page.evaluate(() => {
          const element = document.querySelector("[data-diagram]"), found = new Set();
          const look = () => {
            const impossible = element.innerText.match(/\bNaN\b|\bInfinity\b|\bundefined\b|\bnull\b|\[\[/);
            if (impossible) found.add(`mostra ${impossible[0]}`);
            for (const svg of element.querySelectorAll("svg")) if (svg.querySelector("text")) window.labelCollisions(svg).forEach((problem) => found.add(problem));
          };
          const extremes = () => { for (const end of ["min", "max"]) { element.querySelectorAll("input[type=range]").forEach((range) => { range.value = range[end]; range.dispatchEvent(new Event("input", { bubbles: true })); }); look(); } };
          look(); extremes();
          for (const button of element.querySelectorAll("button:not([data-sound])")) { button.click(); look(); extremes(); }
          return [...found];
        });
        check(!bad.length, `Lição ${lesson.number}: o diagrama aguenta todos os controlos`, bad);
        await noOverflow(page, `Lição ${lesson.number}`); await naming(page, `Lição ${lesson.number}`);
      }
    });
  }
}

await browser.close();
close();
console.log(failures ? `\nFALHOU: ${failures} de ${passes + failures} verificações` : `\nOK: ${passes} verificações, 0 falhas`);
process.exit(failures ? 1 : 0);
