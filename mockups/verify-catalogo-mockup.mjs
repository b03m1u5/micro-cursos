#!/usr/bin/env node
// Verificação headless de mockups/micro-curso-catalogo-mockup.html, aberto por file:// (sem servidor).
// Uso:  PLAYWRIGHT_CORE=/caminho/playwright-core CHROMIUM_PATH=/caminho/chrome-headless-shell node mockups/verify-catalogo-mockup.mjs
// Sai com código 1 se alguma verificação falhar. Reescreve só as suas capturas em mockups/screenshots/.
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const executablePath = process.env.CHROMIUM_PATH?.replace(/^~(?=\/)/, os.homedir());

const here = path.dirname(fileURLToPath(import.meta.url));
const URL_BASE = pathToFileURL(path.join(here, "micro-curso-catalogo-mockup.html")).href;
const shot = (name) => path.join(here, "screenshots", `${name}.png`);
const COURSES = [["eletronica", "a"], ["fotografia", "b"], ["pao", "c"]];
const WIDTHS = [[1440, 900, "desktop"], [390, 844, "mobile"]];

let failures = 0, passes = 0;
function check(condition, message, got) {
  if (condition) { passes++; console.log(`  ✓ ${message}`); } else { failures++; console.log(`  ✗ ${message}${got === undefined ? "" : ` (obtido: ${JSON.stringify(got)})`}`); }
}

const browser = await chromium.launch(executablePath ? { executablePath } : {});
console.log(`Chromium ${browser.version()}\n${URL_BASE}`);

for (const [width, height, label] of WIDTHS) {
  console.log(`\n=== ${label} · ${width}px ===`);
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 600 ? 2 : 1, locale: "pt-PT" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
  const consoleErrors = [], pageErrors = [], external = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) consoleErrors.push(`[${m.type()}] ${m.text()}`); });
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  // Tudo o que não seja o próprio HTML nem data: embutido conta como pedido indevido.
  context.on("request", (r) => { const url = r.url(); if (!url.startsWith("data:") && url.split("#")[0] !== URL_BASE) external.push(url); });

  const text = (selector) => page.locator(selector).textContent();
  const slide = (selector, value) => page.locator(selector).fill(String(value));
  const layout = async (where) => {
    const o = await page.evaluate(() => {
      const w = innerWidth, doc = document.documentElement.scrollWidth;
      // Texto cortado ou elementos para lá da margem, mesmo que não criem scroll
      const out = [...document.querySelectorAll("body *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest("svg, dialog, .toast, .sr-only") && (r.right > w + .5 || r.left < -.5); }).map((e) => e.className || e.tagName);
      return { w, doc, out };
    });
    check(o.doc <= o.w && !o.out.length, `${where}: sem overflow horizontal (scrollWidth ${o.doc} ≤ ${o.w})`, o);
  };
  const usedFont = async (selector) => {
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    return fonts.sort((x, y) => y.glyphCount - x.glyphCount)[0]?.familyName;
  };
  const capture = async (name) => {
    await page.mouse.move(1, height - 1); // sem botões em :hover na captura
    await page.evaluate(() => { document.activeElement?.blur(); document.getElementById("toast").classList.remove("show"); scrollTo(0, 0); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: shot(name), fullPage: true });
  };
  const suffix = width < 600 ? "-mobile" : "";

  // ---------- Catálogo ----------
  await page.goto(URL_BASE);
  await page.evaluate(() => document.fonts.ready);
  console.log("Catálogo");
  check((await page.locator("[data-card]").count()) === 3, "3 cursos no catálogo");
  const titles = await page.locator("[data-card] h3").allTextContents();
  check(titles.join("|") === "Eletrónica e Sintetizadores|Fotografia Analógica|Fermentação e Pão de Massa Mãe", "títulos dos 3 cursos", titles);
  const bars = await page.locator("[data-card] [role=progressbar]").evaluateAll((els) => els.map((e) => `${e.getAttribute("aria-valuenow")}/${e.getAttribute("aria-valuemax")}`));
  check(bars.join(" ") === "2/10 0/8 0/6", "progresso e número de lições por curso: 2/10, 0/8, 0/6", bars);
  const samples = await page.locator(".cc-sample").evaluateAll((els) => els.map((e) => { const s = getComputedStyle(e); return `${s.backgroundColor}|${s.fontFamily}`; }));
  check(new Set(samples).size === 3, "cada cartão mostra o fundo e a fonte do seu curso", samples);
  await layout("catálogo");
  await capture(`catalogo-${label}`);

  // ---------- Vazio e erro, pelos seletores do topo ----------
  console.log("Estado vazio");
  await page.locator(".mockbar").getByRole("link", { name: "Vazio" }).click();
  await page.locator("[data-state=vazio]").waitFor();
  check(await page.locator("[data-state=vazio]").isVisible() && (await page.locator("[data-card]").count()) === 0, "mensagem de 0 cursos visível, sem cartões");
  await layout("vazio");
  await capture(`estado-vazio${suffix}`);
  console.log("Estado de erro");
  await page.locator(".mockbar").getByRole("link", { name: "Erro" }).click();
  await page.locator("[data-state=erro]").waitFor();
  check(await page.locator("[data-state=erro][role=alert]").isVisible(), "mensagem de erro visível, com role=alert");
  await layout("erro");
  await capture(`estado-erro${suffix}`);
  await page.locator("[data-retry]").click();
  await page.locator("[data-card]").first().waitFor({ timeout: 3000 });
  check((await page.locator("[data-card]").count()) === 3, "\"Tentar outra vez\" recupera o catálogo");

  // ---------- Os 3 temas, abertos pelo cartão ----------
  const themes = {};
  for (const [id, letter] of COURSES) {
    console.log(`Curso ${letter.toUpperCase()} · ${id}`);
    await page.locator(`[data-card=${id}] a.btn`).click();
    await page.locator(`html[data-course=${id}] [data-diagram] svg`).first().waitFor();
    const blocks = await page.locator(".block h2").allTextContents();
    check(blocks.length === 4 && blocks[0] === "Modelo mental" && blocks[3] === "Verificação prática", "mesmos 4 blocos, pela mesma ordem", blocks);
    check(await page.locator(".topbar #open-glossary").isVisible() && await page.locator(".topbar #all-courses").isVisible(), "barra superior com glossário e regresso ao menu");
    const terms = await page.locator("#app .term").evaluateAll((els) => els.map((e) => e.textContent));
    check(terms.length > 10 && terms.every((t) => /^.+ \(.+\)$/.test(t)), `${terms.length} termos, todos "português (English)"`, terms.filter((t) => !/^.+ \(.+\)$/.test(t)));
    themes[id] = await page.evaluate(() => {
      const body = getComputedStyle(document.body), of = (s) => getComputedStyle(document.querySelector(s)).fontFamily;
      return { background: body.backgroundColor, texture: body.backgroundImage.slice(0, 32), text: body.fontFamily, title: of("h1"), label: of(".eyebrow") };
    });
    Object.assign(themes[id], { usedTitle: await usedFont("h1"), usedText: await usedFont(".analogy"), usedLabel: await usedFont(".meta-row .pill") });
    await layout("lição");
    await capture(`tema-curso-${letter}${suffix}`);

    // Diagrama
    const big = () => text("[data-big]"), note = () => page.locator("[data-note]");
    if (id === "eletronica") {
      check((await big()) === "2,81 mA", "série, 9 V, 1 kΩ + 2,2 kΩ → 2,81 mA", await big());
      const dash = () => page.locator("[data-topology=serie] .flow").evaluate((e) => e.style.strokeDashoffset);
      const before = await dash(); await page.waitForTimeout(200);
      check(before !== (await dash()), "pontos de corrente em movimento");
      await page.locator("[data-cut]").click();
      check((await big()) === "0,00 mA", "desligar R2 em série para tudo", await big());
      await page.locator("[data-topo=paralelo]").click();
      check((await big()) === "9,00 mA", "em paralelo, R1 continua com 9,00 mA", await big());
      await page.locator("[data-cut]").click();
      check((await big()) === "13,1 mA", "paralelo com as duas → 13,1 mA", await big());
      await slide("#volts", 6);
      check((await big()) === "8,73 mA", "pilha a 6 V → 8,73 mA", await big());
    } else if (id === "fotografia") {
      check((await big()) === "0 EV", "f/8 a 1/125 s → 0 EV", await big());
      await slide("#ap", 2);
      check((await big()) === "+2 EV" && await note().evaluate((e) => e.classList.contains("warn")), "f/4 → +2 EV, com aviso", await big());
      await slide("#sh", 5);
      check((await big()) === "0 EV", "f/4 a 1/500 s → 0 EV outra vez", await big());
      await page.locator("[data-reset]").click();
      check((await text("#ap-out")) === "f/8", "Repor volta a f/8");
    } else {
      check((await big()) === "6 h", "24 °C e 1:2:2 → pico às 6 h", await big());
      await slide("#hours", 6);
      check((await note().getAttribute("data-phase")) === "peak", "às 6 h está no pico");
      await page.locator('[data-ratio="1:1:1"]').click();
      check((await big()) === "4 h 30 min", "1:1:1 → 4 h 30 min", await big());
      await slide("#temp", 18);
      check((await big()) === "7 h 30 min" && (await note().getAttribute("data-phase")) === "up", "18 °C → 7 h 30 min, ainda a subir", await big());
      await slide("#hours", 20);
      check((await note().getAttribute("data-phase")) === "down", "às 20 h já está a descer");
    }
    await layout("lição, depois de mexer no diagrama");

    // Verificação com feedback
    const rights = { eletronica: 1, fotografia: 2, pao: 1 };
    const submit = page.locator("#quiz button[type=submit]");
    await submit.click();
    check(/Falta escolher/.test(await text("#feedback")), "sem escolha, pede uma resposta");
    await page.locator("#opt-0").check(); await submit.click();
    check((await page.locator("#feedback [data-right]").getAttribute("data-right")) === "false", "resposta errada → explica porquê");
    await page.locator(`#opt-${rights[id]}`).check(); await submit.click();
    check((await page.locator("#feedback [data-right]").getAttribute("data-right")) === "true", "resposta certa → confirma");
    await page.locator("details.answer summary").click();
    check(await page.locator(".a-body").isVisible(), "\"Ver resposta\" abre");
    await layout("lição, com feedback e resposta abertos");

    // Glossário
    await page.locator(".analogy .term").first().click();
    check(await page.locator("#glossary").evaluate((d) => d.open), "um termo abre o glossário");
    await page.locator("#gl-q").fill("zzz");
    check(await page.locator(".gl-empty").isVisible(), "pesquisa sem resultados tem mensagem");
    await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
    if (await page.locator("#glossary").evaluate((d) => d.open)) await page.locator("[data-close]").click();

    // Progresso só deste curso
    await page.locator("#done-btn").click();
    check((await page.locator("#done-btn").getAttribute("aria-pressed")) === "true", "marcar como concluída");
    await page.locator("#all-courses").click();
    await page.locator("[data-card]").first().waitFor();
    check(await page.evaluate(() => !document.documentElement.dataset.course), "voltar ao catálogo repõe o tema base");
  }

  console.log("Progresso separado por curso");
  await page.reload();
  const after = await page.locator("[data-card] [role=progressbar]").evaluateAll((els) => els.map((e) => `${e.getAttribute("aria-valuenow")}/${e.getAttribute("aria-valuemax")}`));
  check(after.join(" ") === "3/10 1/8 1/6", "depois de recarregar: 3/10, 1/8, 1/6", after);
  const keys = await page.evaluate(() => Object.keys(localStorage).sort());
  check(keys.length === 3 && keys.every((k) => k.startsWith("micro-cursos-mockup:")), "uma chave por curso, sem tocar no progresso real", keys);
  await page.locator("#reset").click();
  check((await page.locator("[data-card=eletronica] [role=progressbar]").getAttribute("aria-valuenow")) === "2", "\"Repor\" volta a 2/10");

  console.log("Alternar temas pela barra do mockup");
  for (const [id] of COURSES) {
    await page.locator(`.mockbar a[href="#curso-${id}"]`).click();
    await page.locator(`html[data-course=${id}] [data-diagram] svg`).first().waitFor();
    check((await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === themes[id].background, `${id}: tema aplicado sem passar pelo catálogo`);
  }
  await page.goBack();
  check(await page.locator("html[data-course=fotografia]").waitFor({ timeout: 3000 }).then(() => true, () => false), "o botão Retroceder do browser funciona");

  console.log("Temas computados");
  for (const [id] of COURSES) console.log(`  ${id}: ${JSON.stringify(themes[id])}`);
  for (const [key, name] of [["background", "fundo"], ["texture", "textura"], ["text", "fonte do texto"], ["title", "fonte dos títulos"], ["label", "fonte das etiquetas"], ["usedTitle", "fonte realmente desenhada nos títulos"], ["usedText", "fonte realmente desenhada no texto"], ["usedLabel", "fonte realmente desenhada nas etiquetas"]])
    check(new Set(COURSES.map(([id]) => themes[id][key])).size === 3, `${name}: diferente nos 3 cursos`);

  console.log("Consola e rede");
  check(!consoleErrors.length, `${consoleErrors.length} erros ou avisos de consola`, consoleErrors);
  check(!pageErrors.length, `${pageErrors.length} page errors`, pageErrors);
  check(!external.length, `${external.length} pedidos externos`, external);
  await context.close();
}
await browser.close();
console.log(`\n${failures ? "FALHOU" : "OK"}: ${passes} verificações passaram, ${failures} falharam.`);
process.exit(failures ? 1 : 0);
