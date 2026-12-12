import { circle, fill, P, peso, sombra, stroke, tom, traco, type P3 } from "../iso.ts";
import { tela } from "../criatura.ts";

// Dado de 20 faces, com o 20 na face que olha para quem vê. Tom de cada face pela luz de cima e da esquerda.
const s = 24;
const f = (1 + Math.sqrt(5)) / 2;
const brutos: P3[] = [
  [0, 1, f], [0, 1, -f], [0, -1, f], [0, -1, -f],
  [1, f, 0], [1, -f, 0], [-1, f, 0], [-1, -f, 0],
  [f, 0, 1], [f, 0, -1], [-f, 0, 1], [-f, 0, -1],
];
const base = f * s;
const v = brutos.map(([x, y, z]) => [x * s, y * s, z * s + base] as P3);

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P3): P3 => {
  const n = Math.hypot(...a);
  return [a[0] / n, a[1] / n, a[2] / n];
};

const faces: [number, number, number][] = [];
for (let i = 0; i < 12; i++)
  for (let j = i + 1; j < 12; j++)
    for (let k = j + 1; k < 12; k++) {
      const d = (a: number, b: number) => Math.hypot(...sub(v[a], v[b]));
      if ([d(i, j), d(j, k), d(i, k)].every((x) => Math.abs(x - 2 * s) < 1e-6)) faces.push([i, j, k]);
    }

const centro: P3 = [0, 0, base];
const luz = unit([-0.35, 0.45, 0.85]);
const tons = [tom.papel, tom.palido, tom.medio, tom.forte];

// algarismos em blocos, numa caixa de 1 × 1.6
const digito: Record<string, [number, number][]> = {
  "2": [[0, 1.6], [1, 1.6], [1, 0.8], [0, 0.8], [0, 0], [1, 0]],
  "0": [[0, 0], [1, 0], [1, 1.6], [0, 1.6], [0, 0]],
};

export default function cena() {
  sombra(circle(0, 0, s * 1.25, 20), s * 2);
  const vis = faces
    .map((idx) => {
      const [a, b, c] = idx.map((i) => v[i]);
      const meio: P3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      let n = unit(cross(sub(b, a), sub(c, a)));
      if (dot(n, sub(meio, centro)) < 0) n = [-n[0], -n[1], -n[2]];
      return { pts: [a, b, c], meio, n };
    })
    .filter((x) => dot(x.n, tela.olho) > 1e-6)
    .sort((p, q) => dot(p.meio, tela.olho) - dot(q.meio, tela.olho));
  for (const fc of vis) {
    const l = dot(fc.n, luz);
    const t = tons[Math.max(0, Math.min(3, Math.round((1 - l) * 2.2 - 0.4)))];
    const ps = fc.pts.map(P);
    fill(ps, t);
    stroke(ps, peso.contorno, true);
  }
  // o 20 na face da frente
  const frente = vis[vis.length - 1];
  const m = (u: number, w: number): P3 => [
    frente.meio[0] + tela.direita[0] * u + tela.cima[0] * w,
    frente.meio[1] + tela.direita[1] * u + tela.cima[1] * w,
    frente.meio[2] + tela.direita[2] * u + tela.cima[2] * w,
  ];
  const k = 4.2;
  [["2", -1.25], ["0", 0.25]].forEach(([d, x]) =>
    traco(
      m,
      digito[d as string].map(([u, w]) => [(u + (x as number)) * k, (w - 0.95) * k]),
      2.2,
      tom.escuro,
    ),
  );
}
