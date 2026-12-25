#!/usr/bin/env node
// Verificação headless dos mockups (Fase 0).
// Uso:  node scripts/verify-mockups.mjs
// Requer playwright-core + um Chromium do Playwright instalado.
// Se o playwright-core não estiver resolúvel, define PLAYWRIGHT_CORE=/caminho/para/node_modules/playwright-core
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_CORE || "playwright-core");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mock = (f) => { const [file, q] = f.split("?"); return pathToFileURL(path.join(root, "mockups", file)).href + (q ? "?" + q : ""); };
const shots = path.join(root, "mockups", "screenshots");
fs.mkdirSync(shots, { recursive: true });

const pages = [
  { name: "index", file: "index.html" },
  { name: "index-primeira-visita", file: "index.html?estado=primeira-visita" },
  { name: "index-com-progresso", file: "index.html?estado=progresso-demo" },
  { name: "index-erro-diagrama", file: "index.html?estado=erro-diagrama" },
  { name: "licao-01", file: "licao-01.html" },
  { name: "licao-01-erro-diagrama", file: "licao-01.html?estado=erro-diagrama" },
  { name: "licao-01-sem-storage", file: "licao-01.html?sem-storage=1", noShot: true },
];
const widths = [1440, 390];

const browser = await pw.chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
let failures = 0;
const setRange = (page, sel, v) => page.locator(sel).evaluate((el, v) => { el.value = String(v); el.dispatchEvent(new Event("input", { bubbles: true })); }, v);
const fail = (m) => { failures++; console.log("  ✗ " + m); };
const ok = (m) => console.log("  ✓ " + m);
const check = (cond, m, detail) => (cond ? ok(m) : fail(m + (detail !== undefined ? ` (obtido: ${detail})` : "")));
const stats = (page) => page.evaluate(() => ({ ...window.MC_DIAGRAMS["ohm-loop"].stats }));
const dotsSig = (page) => page.evaluate(() => [...document.querySelectorAll(".ol-dots circle")].map((c) => c.getAttribute("cx") + "," + c.getAttribute("cy")).join("|"));
const toastText = (page) => page.locator(".toast").textContent();
const setState = (page, st) => page.evaluate((st) => document.querySelector(`.states button[data-state="${st}"]`).click(), st);
const doneState = (page) => page.locator("#done-btn").getAttribute("aria-pressed");

for (const w of widths) {
  for (const p of pages) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w > 600 ? 900 : 844 }, deviceScaleFactor: w > 600 ? 1 : 2 });
    const page = await ctx.newPage();
    const errors = [];
    // Erros E avisos de consola contam como falha (p.ex. termo sem entrada no glossário).
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`[${m.type()}] ${m.text()}`); });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(mock(p.file), { waitUntil: "load" });
    await page.waitForTimeout(300);
    console.log(`${p.name} @ ${w}px`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fontOk = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check(`16px "IBM Plex Sans"`) && [...document.fonts].some((f) => f.family.includes("Plex") && f.status === "loaded"); });
    fontOk ? ok("IBM Plex carregada localmente") : fail("IBM Plex não carregou");
    check((await page.evaluate(() => document.documentElement.dataset.look)) === "a", "estilo A · Manual aplicado");
    overflow > 0 ? fail(`scroll horizontal de ${overflow}px`) : ok("sem scroll horizontal");

    if (p.name === "licao-01") {
      // Interação real com o diagrama: V e R → I = V/R
      const read = () => page.locator("[data-i]").textContent();
      (await read()) === "19,1 mA" ? ok("estado inicial 9 V / 470 Ω = 19,1 mA") : fail("estado inicial: " + (await read()));
      await setRange(page, "[data-v]", 12);
      const iAt12 = await read();
      iAt12 === "25,5 mA" ? ok("V=12 V → " + iAt12) : fail("V=12 V → " + iAt12);
      await setRange(page, "[data-r]", 1000);
      const iMaxR = await read();
      iMaxR === "1,20 mA" ? ok("R=10 kΩ → " + iMaxR) : fail("R=10 kΩ → " + iMaxR);
      await page.locator("[data-switch]").click();
      const iOpen = await read();
      iOpen === "0,00 mA" ? ok("interruptor aberto → " + iOpen) : fail("interruptor aberto → " + iOpen);
      await page.locator("[data-switch]").click(); // fechar outra vez o interruptor
      await setRange(page, "[data-v]", 0);
      const iV0 = await read(), noteV0 = await page.locator("[data-note]").textContent();
      check(iV0 === "0,00 mA" && /Sem Voltage/.test(noteV0), "V=0 V → 0,00 mA e nota \"Sem Voltage\"", iV0);
      await page.locator("[data-reset]").click();
      (await read()) === "19,1 mA" ? ok("Repor volta a 19,1 mA") : fail("Repor: " + (await read()));
      const sound = await page.locator("[data-sound]").getAttribute("aria-pressed");
      sound === "false" ? ok("som desligado por omissão") : fail("som ligado por omissão");
      const a = await page.evaluate(() => [...document.querySelectorAll(".ol-dots circle")].map((c) => c.getAttribute("cx") + "," + c.getAttribute("cy")).join("|"));
      await page.waitForTimeout(400);
      const b = await page.evaluate(() => [...document.querySelectorAll(".ol-dots circle")].map((c) => c.getAttribute("cx") + "," + c.getAttribute("cy")).join("|"));
      a !== b ? ok("pontos de carga animados") : fail("pontos de carga parados");
      // glossário
      await page.locator('.term[data-term="voltage"]').first().click();
      await page.waitForTimeout(350);
      (await page.evaluate(() => document.body.classList.contains("glossary-open"))) ? ok("termo abre o glossário") : fail("glossário não abriu");
      await page.locator("#gl-q").fill("tensao");
      const n = await page.locator(".gl-item").count();
      n >= 1 ? ok(`pesquisa "tensao" (sem acento) → ${n} termos`) : fail("pesquisa PT sem resultados");
      await page.locator("#gl-q").fill("capacitor");
      (await page.locator("#gl-capacitor").count()) === 1 ? ok('pesquisa EN "capacitor" encontra Condensador') : fail("pesquisa EN falhou");
      if (w === 390) await page.screenshot({ path: path.join(shots, `glossario-${w}.png`) });
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      check(!(await page.evaluate(() => document.body.classList.contains("glossary-open"))), "Escape fecha o glossário");
      // Verificação prática: "Ver resposta"
      check(!(await page.locator("details.answer .a-body").isVisible()), "resposta escondida por omissão");
      await page.locator("details.answer summary").click();
      check(await page.locator("details.answer .a-body").isVisible(), "\"Ver resposta\" abre a resposta");

      // Som ligado → entrar em erro-diagrama tem de destruir tudo (rAF, áudio, listeners)
      await page.locator("[data-sound]").click();
      await page.waitForTimeout(150);
      let st = await stats(page);
      check(st.audioOpen === 1 && (await page.locator("[data-sound]").getAttribute("aria-pressed")) === "true", "som liga com um clique (Web Audio ativo)", JSON.stringify(st));
      await setState(page, "erro-diagrama");
      await page.waitForTimeout(150);
      st = await stats(page);
      check(st.mounted === 0 && st.rafActive === 0 && st.audioOpen === 0, "erro-diagrama: destroy() para a animação e o som", JSON.stringify(st));
      check((await page.locator("[data-stage]").innerHTML()) === "", "erro-diagrama: palco do SVG vazio");
      check(await page.locator(".diagram-fallback").isVisible(), "erro-diagrama: fallback visível");
      // O resto da lição continua a funcionar: marcar como concluída fica só na sessão
      await page.locator("#done-btn").click();
      check((await doneState(page)) === "true", "erro-diagrama: \"Marcar como concluída\" funciona (sessão)");
      check(/só nesta sessão/.test(await toastText(page)), "erro-diagrama: toast honesto (não guardado no browser)", await toastText(page));
      check(await page.evaluate(() => localStorage.getItem("micro-cursos:eletronica-sintetizadores:progress") === null || !JSON.parse(localStorage.getItem("micro-cursos:eletronica-sintetizadores:progress")).completed.includes(1)), "erro-diagrama: nada escrito no localStorage");
      // Voltar a Normal: monta de novo, uma só instância, listeners não duplicados
      await setState(page, "real");
      await page.waitForTimeout(150);
      st = await stats(page);
      check(st.mounted === 1 && st.rafActive === 1 && st.audioOpen === 0, "Normal: remonta uma só instância, som desligado", JSON.stringify(st));
      check((await read()) === "19,1 mA" && (await page.locator("[data-sound]").getAttribute("aria-pressed")) === "false", "Normal: diagrama volta ao estado inicial");
      const d1 = await dotsSig(page); await page.waitForTimeout(300);
      check(d1 !== (await dotsSig(page)), "Normal: animação retomada");
      // destroy()+mount() repetidos: idempotente
      await page.evaluate(() => { for (let i = 0; i < 3; i++) { window.MC_LESSON.destroyDiagrams(); window.MC_LESSON.destroyDiagrams(); window.MC_LESSON.mountDiagrams(); window.MC_LESSON.mountDiagrams(); } });
      st = await stats(page);
      check(st.mounted === 1 && st.rafActive === 1, "destroy()+mount() ×3 (com chamadas repetidas) → 1 instância", JSON.stringify(st));
      await page.locator("[data-switch]").click();
      check((await read()) === "0,00 mA", "um clique no interruptor alterna uma só vez (sem listeners duplicados)", await read());
      await page.locator("[data-reset]").click();
      await setRange(page, "[data-v]", 6);
      check((await read()) === "12,8 mA", "slider após remontagem: 6 V / 470 Ω = 12,8 mA", await read());
      // escapeHtml para dados de curso/glossário
      check(await page.evaluate(() => window.MC.escapeHtml('V < 0,7 V & "x"') === "V &lt; 0,7 V &amp; &quot;x&quot;"), "escapeHtml escapa < & \"");
      // progresso
      check((await doneState(page)) === "false", "Normal: progresso real separado do da sessão de erro");
      await page.locator("#done-btn").click();
      check(/guardado neste browser/.test(await toastText(page)), "Normal: toast confirma gravação no browser", await toastText(page));
      await page.goto(mock("index.html"));
      await page.waitForTimeout(200);
      const done = await page.locator("#pg-done").textContent();
      done === "1" ? ok("progresso persistido em localStorage (1/10)") : fail("progresso: " + done);
      await page.evaluate(() => localStorage.clear());
      await page.goto(mock(p.file));
      await page.waitForTimeout(300);
    }
    if (p.name === "licao-01-erro-diagrama") {
      (await page.locator(".diagram-fallback").isVisible()) ? ok("fallback de erro visível") : fail("fallback não visível");
      const st = await stats(page);
      check(st.mounted === 0 && st.rafActive === 0 && st.audioOpen === 0, "nenhum diagrama montado (sem rAF nem áudio)", JSON.stringify(st));
      await page.locator('.term[data-term="current"]').first().click();
      await page.waitForTimeout(300);
      check(await page.evaluate(() => document.body.classList.contains("glossary-open")), "glossário continua a abrir");
      await page.keyboard.press("Escape"); await page.waitForTimeout(250);
      await page.locator("details.answer summary").click();
      check(await page.locator("details.answer .a-body").isVisible(), "\"Ver resposta\" continua a funcionar");
      await page.locator("#done-btn").click();
      check((await doneState(page)) === "true" && /só nesta sessão/.test(await toastText(page)), "marcar como concluída funciona e avisa que é só da sessão");
      await page.locator("#done-btn").click();
      check((await doneState(page)) === "false", "desmarcar também funciona");
      // Recarregar antes da captura: sem scroll (topbar sticky) nem toast a meio do fade
      await page.goto(mock(p.file), { waitUntil: "load" });
      await page.waitForTimeout(300);
      const clean = await page.evaluate(() => ({ y: window.scrollY, toast: !!document.querySelector(".toast.show"), glossary: document.body.classList.contains("glossary-open") }));
      check(clean.y === 0 && !clean.toast && !clean.glossary, "página limpa antes da captura (topo, sem toast nem glossário)", JSON.stringify(clean));
    }
    if (p.name === "licao-01-sem-storage") {
      await page.locator("#done-btn").click();
      check((await doneState(page)) === "true", "sem localStorage: marcar como concluída funciona em memória");
      check(/só nesta sessão/.test(await toastText(page)), "sem localStorage: toast honesto", await toastText(page));
      check(await page.evaluate(() => !window.MC.progress.canPersist()), "sem localStorage: canPersist() = false");
    }
    if (p.name === "index-primeira-visita") {
      check(await page.locator(".welcome").isVisible(), "boas-vindas visíveis");
      check((await page.locator("#pg-done").textContent()) === "0", "0/10 lições");
      check(/Começar pela Lição 1/.test(await page.locator("#pg-continue").textContent()), "botão \"Começar pela Lição 1\"");
      check((await page.locator(".lesson-row.done").count()) === 0, "nenhuma lição marcada");
    }
    if (p.name === "index-com-progresso") {
      check((await page.locator("#pg-done").textContent()) === "3", "3/10 lições");
      check((await page.locator(".lesson-row.done").count()) === 3, "3 vistos na lista");
      check(/Lição 4/.test(await page.locator("#pg-continue").textContent()), "\"Continuar · Lição 4\"");
      check((await page.locator(".lesson-row.current").getAttribute("data-lesson")) === "4", "Lição 4 marcada como a seguir");
      check(!(await page.locator(".welcome").isVisible()) && !(await page.locator(".fallback-demo").isVisible()), "sem boas-vindas nem fallback");
    }
    if (p.name === "index-erro-diagrama") {
      check(await page.locator(".fallback-demo").isVisible(), "pré-visualização do fallback visível");
      check((await page.locator(".lesson-row").count()) === 10, "lista de lições continua completa");
    }
    if (p.name === "index") {
      const rows = await page.locator(".lesson-row").count();
      rows === 10 ? ok("10 lições na Fase 1") : fail(`${rows} lições`);
      const soon = await page.locator(".soon-list li").count();
      soon === 30 ? ok("30 lições 'Em breve'") : fail(`${soon} em breve`);
    }
    errors.length ? fail("erros de consola: " + errors.join(" | ")) : ok("0 erros de consola");
    if (!p.noShot) await page.screenshot({ path: path.join(shots, `${p.name}-${w}.png`), fullPage: true });
    await ctx.close();
  }
}
await browser.close();
console.log(failures ? `\nFALHOU: ${failures} verificação(ões)` : "\nOK: todas as verificações passaram");
process.exit(failures ? 1 : 0);
