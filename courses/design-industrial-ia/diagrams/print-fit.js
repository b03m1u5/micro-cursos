/* Diagrama "print-fit": rodar uma peça em L na mesa da impressora e acertar a folga de um pino (Lição 7). */
import { KIT_STYLE, defineDiagram, press, toggle } from "./lib/kit.js";
import { labels, plain, rich } from "./lib/terms.js";

/* Peça em L, em mm e no sentido contrário ao dos ponteiros: braço vertical de 60 e braço horizontal de 50, com 10 de espessura. */
const L = [[0, 0], [50, 0], [50, 10], [10, 10], [10, 60], [0, 60]];
const SCALE = 2.9, BED = 270, CENTRE = 142, LAYER = 8;
const PIN = 10, GAP_SCALE = 34; // px por mm de folga, muito aumentado

/* Roda a peça e assenta-a na mesa, centrada. */
function place(degrees) {
  const a = (degrees * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const turned = L.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos]);
  const xs = turned.map(([x]) => x), low = Math.min(...turned.map(([, y]) => y)), middle = (Math.min(...xs) + Math.max(...xs)) / 2;
  return turned.map(([x, y]) => [x - middle, y - low]);
}
const to = ([x, y]) => [CENTRE + x * SCALE, BED - y * SCALE];
const path = (points) => `M${points.map((p) => to(p).map((n) => n.toFixed(1)).join(" ")).join("L")}Z`;

/* Faces viradas para baixo a mais de 45° da vertical e que não assentam na mesa; e quanto assenta. */
function analyse(points) {
  const air = [];
  let contact = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length], dx = q[0] - p[0], dy = q[1] - p[1], length = Math.hypot(dx, dy);
    if (p[1] < 0.01 && q[1] < 0.01) { contact += length; return; }
    const down = dx / length; // componente da normal que aponta para baixo
    if (down > Math.sin((45.5 * Math.PI) / 180)) air.push({ p, q, length });
  });
  return { air, contact };
}

/* Altura da primeira coisa que está por baixo de um ponto: a peça ou a mesa. */
function below(points, x, y) {
  let top = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    if ((p[0] - x) * (q[0] - x) >= 0) return;
    const at = p[1] + ((x - p[0]) / (q[0] - p[0])) * (q[1] - p[1]);
    if (at < y - 0.5 && at > top) top = at;
  });
  return top;
}

const template = (id) => `
<style>${KIT_STYLE}
  .pf-part { fill: var(--accent-soft); stroke: var(--ink); stroke-width: 3; stroke-linejoin: round; } .pf-layers { stroke: var(--accent); stroke-width: 1.3; stroke-opacity: .55; fill: none; }
  .pf-support { stroke: var(--ink-3); stroke-width: 2.5; stroke-dasharray: 3 3; } .pf-air { stroke: var(--warn); stroke-width: 6; stroke-linecap: round; fill: none; }
  .pf-crack { stroke: var(--warn); stroke-width: 4; fill: none; stroke-linejoin: round; stroke-linecap: round; }
  .pf-block { fill: var(--surface-2); stroke: var(--ink); stroke-width: 3; } .pf-pin { fill: var(--accent-soft); stroke: var(--accent); stroke-width: 3; }
</style>
<div class="diagram-grid">
  <div class="diagram-stage"><svg class="kit-svg" viewBox="0 0 480 330" role="img" aria-label="À esquerda, uma peça em L na mesa da impressora. À direita, um pino dentro de um furo.">
    <defs><clipPath id="${id}-clip"><path data-clip/></clipPath></defs>
    <path data-table d="M6 ${BED + 3} H290" style="stroke:var(--ink-3)" stroke-width="5"/><text class="kit-s" data-bed x="148" y="${BED + 30}" text-anchor="middle"></text>
    <path class="pf-support" data-support/><path class="pf-part" data-part/><g clip-path="url(#${id}-clip)"><path class="pf-layers" data-layers/></g>
    <path class="pf-air" data-air/><path class="pf-crack" data-crack/>
    <path d="M306 20 V306" style="stroke:var(--rule)" stroke-width="2"/>
    <text class="kit-s" x="394" y="58" text-anchor="middle">furo</text><text class="kit-m" data-hole-text x="394" y="82" text-anchor="middle"></text>
    <path class="pf-block" data-block/><rect class="pf-pin" x="364" y="112" width="60" height="118"/>
    <text class="kit-s" x="394" y="258" text-anchor="middle">pino</text><text class="kit-m" x="394" y="282" text-anchor="middle">10 mm</text>
  </svg></div>
  <div class="diagram-controls">
    <div class="readout"><div class="r-label">Pronta a imprimir?</div><div class="r-big" data-big></div><div class="r-formula" data-formula></div></div>
    <div class="control"><label for="${id}-a"><span>Rodar a peça</span><output data-a-out></output></label><input data-a id="${id}-a" type="range" min="0" max="180" step="15" value="0"></div>
    <div class="toggle-row">${toggle("data-flat", "Deitar de lado")}</div>
    <div class="control"><label for="${id}-c"><span>[[clearance]]</span><output data-c-out></output></label><input data-c id="${id}-c" type="range" min="0" max="0.8" step="0.05" value="0.1"></div>
    <div class="diag-note" data-note></div><div class="sr-only" data-live aria-live="polite"></div>
  </div>
</div>`;

export const mount = defineDiagram("print-fit", (element, { id, on, announce, number }) => {
  element.innerHTML = labels(template(id));
  const $ = (selector) => element.querySelector(selector);
  const set = (selector, d) => $(selector).setAttribute("d", d);
  let flat = false;

  function update() {
    const angle = Number($("[data-a]").value), gap = Number($("[data-c]").value);
    const points = place(flat ? 0 : angle), { air, contact } = analyse(points);
    $("[data-a]").disabled = flat;
    press($("[data-flat]"), flat);
    $("[data-a-out]").textContent = flat ? "—" : `${number(angle)}°`;
    $("[data-c-out]").textContent = `${number(gap, 2)}\u00a0mm`;
    $("[data-bed]").textContent = flat ? "a peça, a olhar de cima" : "mesa da impressora";
    $("[data-table]").style.display = flat ? "none" : "";
    set("[data-part]", path(points));
    set("[data-clip]", path(points));

    /* De lado, as fatias são paralelas ao ecrã: vê-se só o caminho do plástico, a seguir o contorno. */
    const horizontal = Array.from({ length: Math.ceil(BED / LAYER) }, (_, i) => `M0 ${BED - (i + 0.5) * LAYER} H300`).join("");
    set("[data-layers]", flat ? [2.4, 4.9].map((d) => path([[d, d], [50 - d, d], [50 - d, 10 - d], [10 - d, 10 - d], [10 - d, 60 - d], [d, 60 - d]].map(([x, y]) => [x - 25, y]))).join("") : horizontal);

    const airborne = flat ? [] : air;
    set("[data-air]", airborne.map(({ p, q }) => `M${to(p).join(" ")}L${to(q).join(" ")}`).join(""));
    set("[data-support]", airborne.flatMap(({ p, q }) => {
      const count = Math.max(2, Math.round(Math.abs(q[0] - p[0]) / 3));
      return Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t;
        return `M${to([x, y]).join(" ")}L${to([x, below(points, x, y)]).join(" ")}`;
      });
    }).join(""));

    /* O braço mais a pique é atravessado pelas fatias: parte junto ao canto interior. */
    const tilt = angle % 180, steep = Math.abs(Math.cos((tilt * Math.PI) / 180)) >= Math.SQRT1_2 - 1e-9; // braço de 60 mm a menos de 45° da vertical
    const a = (angle * Math.PI) / 180, corner = points[3], outer = steep ? [-10, 3] : [3, -10];
    const inner = steep ? [0, 3] : [3, 0], turn = ([x, y]) => [corner[0] + x * Math.cos(a) - y * Math.sin(a), corner[1] + x * Math.sin(a) + y * Math.cos(a)];
    const [from, end] = [to(turn(inner)), to(turn(outer))], n = 6;
    set("[data-crack]", flat ? "" : `M${Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, side = i % 2 ? 4 : -4, dx = end[0] - from[0], dy = end[1] - from[1], d = Math.hypot(dx, dy);
      return `${(from[0] + dx * t - (dy / d) * side).toFixed(1)} ${(from[1] + dy * t + (dx / d) * side).toFixed(1)}`;
    }).join("L")}`);

    const side = (gap / 2) * GAP_SCALE, left = 364 - side, right = 424 + side;
    set("[data-block]", `M322 100 H${left.toFixed(1)} V242 H322Z M${right.toFixed(1)} 100 H466 V242 H${right.toFixed(1)}Z`);
    $("[data-hole-text]").textContent = `${number(PIN + gap, 1, 2)}\u00a0mm`;

    const fit = gap < 0.15 ? "não entra" : gap < 0.3 ? "entra justo" : gap <= 0.5 ? "desliza" : "abana";
    const support = airborne.reduce((sum, { length }) => sum + length, 0), loose = !flat && contact < 9;
    const warnings = [!flat, support > 0, loose, fit === "não entra" || fit === "abana"].filter(Boolean).length;
    $("[data-big]").textContent = warnings === 0 ? "Sim" : `${warnings} ${warnings === 1 ? "aviso" : "avisos"}`;
    $("[data-formula]").textContent = `no ar: ${number(support)}\u00a0mm · pino: ${fit}`;
    const print = flat ? "Deitada de lado: nada fica no ar e cada [[layer]] segue os dois braços."
      : support > 0 ? "O traço grosso marca uma [[overhang]]: precisa de [[support-material]]. E um dos braços continua atravessado pelas fatias."
        : loose ? "Assenta só num bico: não se segura à mesa. E parte junto ao canto."
          : "Nada no ar, mas a fenda mostra onde parte: as fatias atravessam esse braço. Deita-a de lado.";
    const pin = { "não entra": "O pino não entra: aumenta a [[clearance]].", "entra justo": "O pino entra justo.", desliza: "O pino desliza.", abana: "O pino já abana." }[fit];
    $("[data-note]").innerHTML = rich(`${print} ${pin}`);
    $("[data-note]").classList.toggle("warn", warnings > 1);
    announce(plain(`${$("[data-big]").textContent}. ${print} ${pin}`));
  }
  on(element, "input", update);
  on($("[data-flat]"), "click", () => { flat = !flat; update(); });
  update();
});
