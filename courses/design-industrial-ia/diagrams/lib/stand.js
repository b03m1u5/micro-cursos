/* O suporte de telemóvel do curso, visto de lado, em milímetros e com o y para cima. É a mesma receita que foi testada
   em build123d: base, espessura, ranhura, encosto, ângulo e aba. Não é um diagrama: não exporta mount(). */

export const PHONE = { length: 150, thickness: 8 };
export const STAND = { base: 80, thickness: 5, slot: 12, back: 90, angle: 70, lip: 12 };

/* Devolve o perfil do suporte, o do telemóvel e o centro de gravidade do telemóvel. */
export function stand(options = {}) {
  const { base, thickness: t, slot, back, angle, lip } = { ...STAND, ...options };
  const a = (angle * Math.PI) / 180, along = [Math.cos(a), Math.sin(a)], front = [-Math.sin(a), Math.cos(a)];
  const foot = [t + slot, t]; // onde a face da frente do encosto encontra a base
  const at = (u, v) => [foot[0] + along[0] * u + front[0] * v, foot[1] + along[1] * u + front[1] * v];
  const { length, thickness } = PHONE;
  const weight = at(length / 2, thickness / 2);
  return {
    profile: [[0, 0], [base, 0], [base, t], [foot[0] + t / Math.sin(a), t], at(back, -t), at(back, 0), foot, [t, t], [t, t + lip], [0, t + lip]],
    phone: [at(0, 0), at(length, 0), at(length, thickness), at(0, thickness)],
    weight,
    stable: weight[0] < base,
    height: Math.max(at(back, 0)[1], t + lip),
  };
}

/* Os vértices que levam raio: as pontas da base, do encosto e da aba. */
export const TIPS = [1, 2, 4, 5, 8, 9];

/* Caminho SVG de um polígono, com os cantos indicados arredondados com raio r. `to` passa de mm para px. */
export function outline(points, to, r = 0, corners = []) {
  const move = (from, towards, distance) => {
    const d = Math.hypot(towards[0] - from[0], towards[1] - from[1]);
    return [from[0] + ((towards[0] - from[0]) * distance) / d, from[1] + ((towards[1] - from[1]) * distance) / d];
  };
  const text = (p) => to(p).map((n) => n.toFixed(1)).join(" ");
  return `${points.map((point, i) => {
    const join = i ? "L" : "M";
    if (!r || !corners.includes(i)) return `${join}${text(point)}`;
    const before = points.at(i - 1), after = points[(i + 1) % points.length];
    return `${join}${text(move(point, before, r))} Q${text(point)} ${text(move(point, after, r))}`;
  }).join(" ")} Z`;
}

/* Linha de cota com setas simples, na horizontal. */
export const dimensionLine = (x1, x2, y) => `M${x1} ${y - 6} V${y + 6} M${x2} ${y - 6} V${y + 6} M${x1} ${y} H${x2}`;
