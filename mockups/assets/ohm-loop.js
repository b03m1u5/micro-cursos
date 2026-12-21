/* Diagrama "ohm-loop": simulador da malha de Ohm (Lição 1).
   Interface pensada para o futuro registo: mount(el, opts) -> { destroy }.
   Script clássico, sem dependências. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var DEFAULTS = { V: 9, R: 470, closed: true };
  var STATS = { mounted: 0, rafActive: 0, audioOpen: 0 };
  var R_MIN = 100, R_MAX = 10000, R_STEPS = 1000;

  function sliderToR(s) { return R_MIN * Math.pow(R_MAX / R_MIN, s / R_STEPS); }
  function rToSlider(r) { return Math.round(Math.log(r / R_MIN) / Math.log(R_MAX / R_MIN) * R_STEPS); }
  function nice(r) { var p = Math.pow(10, Math.floor(Math.log10(r)) - 1); return Math.round(r / p) * p; } // 2 algarismos significativos
  function fmt(n, d) { return n.toLocaleString("pt-PT", { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function fmtR(r) { return r >= 1000 ? fmt(r / 1000, r % 1000 === 0 ? 0 : 1) + " kΩ" : fmt(r, 0) + " Ω"; }
  function fmtI(mA) { return mA >= 100 ? fmt(mA, 0) : mA >= 10 ? fmt(mA, 1) : fmt(mA, 2); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function mix(c1, c2, t) {
    var a = c1.match(/\w\w/g).map(function (h) { return parseInt(h, 16); });
    var b = c2.match(/\w\w/g).map(function (h) { return parseInt(h, 16); });
    return "rgb(" + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(",") + ")";
  }

  var SVG =
    '<svg viewBox="0 0 600 380" role="img" aria-labelledby="ol-title ol-desc">' +
    '<title id="ol-title">Malha de Ohm: pilha, resistência, lâmpada e interruptor</title>' +
    '<desc id="ol-desc">Circuito fechado com uma pilha à esquerda, uma resistência em cima, uma lâmpada à direita e um interruptor em baixo. Pontos animados mostram a corrente a circular.</desc>' +
    '<defs>' +
    '  <radialGradient id="ol-glow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".95"/><stop offset=".45" stop-color="#ffb84a" stop-opacity=".45"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>' +
    '  <marker id="ol-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" style="fill:var(--accent)"/></marker>' +
    '</defs>' +
    // fio base + "corrente" sobreposta
    '<path id="ol-wire" d="M110 190 L110 80 L490 80 L490 300 L110 300 Z" fill="none" stroke-width="3" stroke-linejoin="round" style="stroke:var(--ink)"/>' +
    '<path class="ol-flow" d="M110 190 L110 80 L490 80 L490 300 L110 300 Z" fill="none" stroke-width="7" stroke-linejoin="round" opacity="0" style="stroke:var(--accent)"/>' +
    '<g class="ol-dots"></g>' +
    // seta de sentido
    '<path d="M180 62 L240 62" stroke-width="2" marker-end="url(#ol-arrow)" style="stroke:var(--accent)"/>' +
    '<text x="176" y="58" text-anchor="end" font-size="12" style="fill:var(--ink-3);font-family:var(--sans)">sentido convencional</text>' +
    // pilha
    '<g class="ol-battery">' +
    '  <rect x="100" y="132" width="20" height="8" rx="2" style="fill:var(--ink)"/>' +
    '  <rect x="76" y="138" width="68" height="112" rx="10" stroke-width="2.5" style="fill:var(--surface);stroke:var(--ink)"/>' +
    '  <rect x="76" y="138" width="68" height="30" rx="10" stroke-width="2.5" style="fill:var(--accent-soft);stroke:var(--ink)"/>' +
    '  <text x="110" y="159" text-anchor="middle" font-size="16" font-weight="700" style="fill:var(--accent-ink);font-family:var(--sans)">+</text>' +
    '  <text class="ol-vtext" x="110" y="204" text-anchor="middle" font-size="17" font-weight="700" style="fill:var(--ink);font-family:var(--sans)">9 V</text>' +
    '  <text x="110" y="238" text-anchor="middle" font-size="16" font-weight="700" style="fill:var(--ink-3);font-family:var(--sans)">−</text>' +
    '  <text x="62" y="196" text-anchor="end" font-size="13" style="fill:var(--ink-3);font-family:var(--sans)">Voltage</text>' +
    '</g>' +
    // resistência
    '<g class="ol-res">' +
    '  <rect x="232" y="64" width="136" height="32" style="fill:var(--surface)"/>' +
    '  <path class="ol-zig" d="M232 80 L248 80 L256 66 L272 94 L288 66 L304 94 L320 66 L336 94 L344 80 L368 80" fill="none" stroke-width="3" stroke-linejoin="round" style="stroke:var(--ink)"/>' +
    '  <text x="300" y="120" text-anchor="middle" font-size="13" style="fill:var(--ink-3);font-family:var(--sans)">Resistance</text>' +
    '  <text class="ol-rtext" x="300" y="139" text-anchor="middle" font-size="17" font-weight="700" style="fill:var(--ink);font-family:var(--sans)">470 Ω</text>' +
    '</g>' +
    // lâmpada (carga)
    '<g class="ol-lamp">' +
    '  <circle class="ol-glow" cx="490" cy="190" r="70" fill="url(#ol-glow)" opacity="0"/>' +
    '  <circle class="ol-bulb" cx="490" cy="190" r="24" fill="#d9d3c7" stroke-width="2.5" style="stroke:var(--ink)"/>' +
    '  <path d="M473 173 L507 207 M507 173 L473 207" stroke-width="2" style="stroke:var(--ink)"/>' +
    '  <text x="456" y="244" text-anchor="end" font-size="13" style="fill:var(--ink-3);font-family:var(--sans)">Load</text>' +
    '  <text class="ol-btext" x="456" y="262" text-anchor="end" font-size="13" font-weight="600" style="fill:var(--ink-2);font-family:var(--sans)">brilho 0%</text>' +
    '</g>' +
    // interruptor
    '<g class="ol-switch" tabindex="-1" style="cursor:pointer">' +
    '  <rect x="250" y="282" width="100" height="40" style="fill:var(--surface)"/>' +
    '  <rect x="250" y="270" width="100" height="60" fill="transparent"/>' +
    '  <circle cx="268" cy="300" r="5" style="fill:var(--ink)"/><circle cx="332" cy="300" r="5" style="fill:var(--ink)"/>' +
    '  <line class="ol-lever" x1="268" y1="300" x2="332" y2="300" stroke-width="3.5" stroke-linecap="round" style="stroke:var(--ink);transform-origin:268px 300px;transition:transform .18s"/>' +
    '  <text class="ol-stext" x="300" y="345" text-anchor="middle" font-size="13" style="fill:var(--ink-3);font-family:var(--sans)">Interruptor: fechado</text>' +
    '</g>' +
    // amperímetro ao centro
    '<g class="ol-meter">' +
    '  <rect x="210" y="160" width="180" height="76" rx="12" style="fill:var(--paper);stroke:var(--rule)"/>' +
    '  <text x="300" y="183" text-anchor="middle" font-size="12" letter-spacing="1.2" style="fill:var(--ink-3);font-family:var(--sans)">CURRENT · I</text>' +
    '  <text class="ol-itext" x="300" y="219" text-anchor="middle" font-size="28" font-weight="700" style="fill:var(--signal);font-family:var(--serif)">19,1 mA</text>' +
    '</g>' +
    '</svg>';

  function mount(root, opts) {
    opts = opts || {};
    var reduced = opts.reducedMotion != null ? opts.reducedMotion : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var stage = root.querySelector("[data-stage]");
    stage.innerHTML = SVG;
    var svg = stage.querySelector("svg");
    var $ = function (s) { return svg.querySelector(s); };
    var wire = $("#ol-wire"), dotsG = $(".ol-dots");
    var L = wire.getTotalLength();
    var N = 22, dots = [];
    for (var i = 0; i < N; i++) {
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("r", "4.5"); c.style.fill = "var(--accent)";
      dotsG.appendChild(c); dots.push(c);
    }
    // a pilha e a resistência são desenhadas por cima dos pontos
    svg.insertBefore(dotsG, $(".ol-battery"));

    var vIn = root.querySelector("[data-v]"), rIn = root.querySelector("[data-r]");
    var vOut = root.querySelector("[data-v-out]"), rOut = root.querySelector("[data-r-out]");
    var iBig = root.querySelector("[data-i]"), formula = root.querySelector("[data-formula]");
    var note = root.querySelector("[data-note]"), live = root.querySelector("[data-live]");
    var swBtn = root.querySelector("[data-switch]"), sndBtn = root.querySelector("[data-sound]"), resetBtn = root.querySelector("[data-reset]");

    var st = { V: DEFAULTS.V, R: DEFAULTS.R, closed: DEFAULTS.closed, sound: false };
    rIn.min = 0; rIn.max = R_STEPS; rIn.step = 1;

    var offset = 0, raf = 0, last = 0, liveT = 0;
    var audio = null, destroyed = false;
    var listeners = [];
    function on(el, type, fn) { el.addEventListener(type, fn); listeners.push([el, type, fn]); }
    STATS.mounted++;

    function current() { return st.closed && st.R > 0 ? st.V / st.R * 1000 : 0; } // mA

    function update() {
      var I = current();
      var b = clamp(Math.sqrt(I / 30), 0, 1); // brilho percetual, satura ~30 mA
      vOut.textContent = fmt(st.V, 1) + " V";
      rOut.textContent = fmtR(st.R);
      vIn.setAttribute("aria-valuetext", fmt(st.V, 1) + " volts");
      rIn.setAttribute("aria-valuetext", fmtR(st.R).replace("kΩ", "quilo-ohms").replace("Ω", "ohms"));
      iBig.textContent = fmtI(I) + " mA";
      formula.textContent = st.closed
        ? "I = V / R = " + fmt(st.V, 1) + " V / " + fmtR(st.R) + " = " + fmtI(I) + " mA"
        : "Circuito aberto → I = 0 mA";
      $(".ol-vtext").textContent = fmt(st.V, st.V % 1 ? 1 : 0) + " V";
      $(".ol-rtext").textContent = fmtR(st.R);
      $(".ol-itext").textContent = fmtI(I) + " mA";
      $(".ol-flow").setAttribute("opacity", String(clamp(I / 60, 0, 0.35)));
      $(".ol-glow").setAttribute("opacity", String(b));
      $(".ol-glow").setAttribute("r", String(40 + 50 * b));
      $(".ol-bulb").setAttribute("fill", I > 60 ? "#fff6d8" : mix("d9d3c7", "ffd36b", b));
      $(".ol-btext").textContent = "brilho " + Math.round(b * 100) + "%";
      $(".ol-zig").setAttribute("stroke-width", String(2 + 3 * (rToSlider(st.R) / R_STEPS)));
      $(".ol-lever").style.transform = st.closed ? "rotate(0deg)" : "rotate(-32deg)";
      $(".ol-stext").textContent = "Interruptor: " + (st.closed ? "fechado" : "aberto");
      swBtn.setAttribute("aria-pressed", String(st.closed));
      swBtn.querySelector("span:last-child").textContent = st.closed ? "Interruptor fechado" : "Interruptor aberto";
      sndBtn.setAttribute("aria-pressed", String(st.sound));
      sndBtn.querySelector("span:last-child").textContent = st.sound ? "Som ligado" : "Som desligado";

      var msg, warn = false;
      if (!st.closed) msg = "Circuito aberto: sem caminho, a Current é 0 mA, por mais Voltage que a pilha tenha.";
      else if (st.V === 0) msg = "Sem Voltage não há nada a empurrar a carga: 0 mA, a lâmpada fica apagada.";
      else if (I > 40) { warn = true; msg = "Current alta (" + fmtI(I) + " mA). Um LED típico aguenta cerca de 20 mA. Na Lição 2 vais ver como escolher a Resistance certa."; }
      else if (I < 2) msg = "Pouca Current: a Resistance é grande para esta Voltage. A lâmpada mal acende.";
      else msg = "Experimenta: duplica a Voltage e a Current duplica. Duplica a Resistance e a Current cai para metade.";
      note.textContent = msg;
      note.classList.toggle("warn", warn);

      clearTimeout(liveT);
      liveT = setTimeout(function () { live.textContent = "Current: " + fmtI(I) + " miliamperes. " + msg; }, 400);

      if (audio) audio.gain.gain.setTargetAtTime(st.sound ? 0.12 * b : 0, audio.ctx.currentTime, 0.05);
      if (reduced) placeDots();
    }

    function placeDots() {
      for (var i = 0; i < N; i++) {
        var p = wire.getPointAtLength(((offset + i * L / N) % L + L) % L);
        dots[i].setAttribute("cx", p.x.toFixed(1)); dots[i].setAttribute("cy", p.y.toFixed(1));
      }
    }
    // sentido do path: M110 190 → cima → direita → baixo → esquerda: corresponde a + (topo da pilha) → carga → −
    function tick(t) {
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
      var speed = clamp(current(), 0, 120) * 3; // px/s: 20 mA → 60 px/s
      offset = (offset + speed * dt) % L;
      placeDots();
      if (!destroyed) raf = requestAnimationFrame(tick);
    }

    function onV() { st.V = +vIn.value; update(); }
    function onR() { st.R = nice(sliderToR(+rIn.value)); update(); }
    function onSwitch() { st.closed = !st.closed; update(); }
    function onReset() {
      st.V = DEFAULTS.V; st.R = DEFAULTS.R; st.closed = DEFAULTS.closed;
      vIn.value = st.V; rIn.value = rToSlider(st.R); update();
    }
    function onSound() {
      st.sound = !st.sound;
      if (st.sound && !audio) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { sndBtn.disabled = true; return; }
        var ctx = new AC(), osc = ctx.createOscillator(), gain = ctx.createGain(), lp = ctx.createBiquadFilter();
        osc.type = "sawtooth"; osc.frequency.value = 110;
        lp.type = "lowpass"; lp.frequency.value = 700;
        gain.gain.value = 0;
        osc.connect(lp); lp.connect(gain); gain.connect(ctx.destination); osc.start();
        audio = { ctx: ctx, osc: osc, gain: gain, lp: lp };
        STATS.audioOpen++;
      }
      if (audio && st.sound && audio.ctx.state === "suspended") audio.ctx.resume();
      update();
    }

    vIn.value = st.V; rIn.value = rToSlider(st.R);
    on(vIn, "input", onV); on(rIn, "input", onR);
    on(swBtn, "click", onSwitch); on($(".ol-switch"), "click", onSwitch);
    on(resetBtn, "click", onReset); on(sndBtn, "click", onSound);
    update();
    if (reduced) placeDots(); else { raf = requestAnimationFrame(tick); STATS.rafActive++; }

    return {
      // Idempotente: liberta listeners, timers, rAF e Web Audio, e repõe os controlos.
      destroy: function () {
        if (destroyed) return;
        destroyed = true;
        if (raf) { cancelAnimationFrame(raf); raf = 0; STATS.rafActive--; }
        clearTimeout(liveT);
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
        listeners = [];
        if (audio) {
          try { audio.gain.gain.value = 0; audio.osc.stop(); audio.osc.disconnect(); audio.lp.disconnect(); audio.gain.disconnect(); } catch (e) {}
          try { audio.ctx.close(); } catch (e) {}
          audio = null; STATS.audioOpen--;
        }
        st.sound = false;
        sndBtn.setAttribute("aria-pressed", "false");
        sndBtn.querySelector("span:last-child").textContent = "Som desligado";
        live.textContent = "";
        stage.innerHTML = "";
        STATS.mounted--;
      },
      _state: st
    };
  }

  window.MC_DIAGRAMS = window.MC_DIAGRAMS || {};
  // STATS: contadores para a verificação automática (instâncias, rAF e áudio ativos).
  window.MC_DIAGRAMS["ohm-loop"] = { mount: mount, stats: STATS };
})();
