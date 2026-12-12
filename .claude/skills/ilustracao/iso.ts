export type P3 = [number, number, number];
export type P2 = [number, number];
export type Ring = P2[];
export type Mat = { topo: number; esquerda: number; direita: number };
export type Mapa = (u: number, w: number) => P3;

export const tom = { papel: 0, palido: 0.12, medio: 0.28, forte: 0.5, escuro: 0.85, tinta: 1 };
export const M = {
  leve: { topo: tom.papel, esquerda: tom.palido, direita: tom.medio },
  palido: { topo: tom.papel, esquerda: tom.palido, direita: tom.palido },
  medio: { topo: tom.papel, esquerda: tom.medio, direita: tom.forte },
  escuro: { topo: tom.escuro, esquerda: tom.forte, direita: tom.escuro },
  chapado: (t: number): Mat => ({ topo: t, esquerda: t, direita: t }),
};
export const peso = { contorno: 1.5, painel: 0.95, detalhe: 0.65 };
export const reticula = [0.15, 0.3, 0.45];

const k = Math.sqrt(3) / 2;
const state = { s: 1, x: 0, y: 0, out: [] as string[], pts: [] as P2[] };

export function begin(s = 1, x = 0, y = 0) {
  Object.assign(state, { s, x, y, out: [], pts: [] });
}

export function end() {
  return { body: state.out.join("\n"), pts: state.pts };
}

export function P(p: P3): P2 {
  const raw: P2 = [(p[0] - p[1]) * k, (p[0] + p[1]) / 2 - p[2]];
  state.pts.push(raw);
  return [raw[0] * state.s + state.x, raw[1] * state.s + state.y];
}

const num = (n: number) => String(Math.round(n * 10) / 10);
export const gray = (t: number) =>
  `#${Math.round(Math.min(1, Math.max(0, t)) * 255)
    .toString(16)
    .padStart(2, "0")
    .repeat(3)}`;
const path = (ps: P2[], close = true) =>
  ps.map((p, i) => `${i ? "L" : "M"}${num(p[0])} ${num(p[1])}`).join("") + (close ? "Z" : "");

export function put(svg: string) {
  state.out.push(svg);
}

export function fill(ps: P2[], t: number) {
  put(`<path d="${path(ps)}" fill="${gray(t)}" stroke="${gray(t)}" stroke-width=".4"/>`);
}

export function stroke(ps: P2[], w = peso.contorno, close = false, t = tom.tinta) {
  put(`<path d="${path(ps, close)}" fill="none" stroke="${gray(t)}" stroke-width="${w}"/>`);
}

export function dots(ps: P2[], t: number) {
  const nivel = reticula.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a));
  put(`<path d="${path(ps)}" fill="url(#ponto-${Math.round(nivel * 100)})"/>`);
}

export function rect(x0: number, y0: number, x1: number, y1: number): Ring {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

export function circle(cx: number, cy: number, r: number, n = 40): Ring {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as P2;
  });
}

export function rrect(x0: number, y0: number, x1: number, y1: number, r: number, seg = 6): Ring {
  const corners: [number, number, number][] = [
    [x1 - r, y0 + r, -90],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180],
  ];
  return corners.flatMap(([cx, cy, a0]) =>
    Array.from({ length: seg + 1 }, (_, i) => {
      const a = ((a0 + (90 * i) / seg) * Math.PI) / 180;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as P2;
    }),
  );
}

const area = (ring: Ring) =>
  ring.reduce((s, p, i) => {
    const q = ring[(i + 1) % ring.length];
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0) / 2;

export function hull(ps: P2[]): P2[] {
  const s = [...ps].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P2, a: P2, b: P2) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: P2[]) =>
    list.reduce<P2[]>((h, p) => {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
      return h;
    }, []);
  return [...half(s).slice(0, -1), ...half([...s].reverse()).slice(0, -1)];
}

function lado(n: P2, mat: Mat) {
  const w = (1 + (n[0] - n[1]) / (Math.abs(n[0]) + Math.abs(n[1]))) / 2;
  return mat.esquerda + (mat.direita - mat.esquerda) * w;
}

export function prisma(
  ring: Ring,
  z0: number,
  z1: number,
  mat: Mat = M.leve,
  contorno = peso.contorno,
) {
  const r = area(ring) > 0 ? ring : [...ring].reverse();
  const faces = r.map((a, i) => {
    const b = r[(i + 1) % r.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n: P2 = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    return { a, b, n, vis: n[0] + n[1] > 1e-6, depth: a[0] + a[1] + b[0] + b[1] };
  });
  faces
    .filter((f) => f.vis)
    .sort((p, q) => p.depth - q.depth)
    .forEach((f) =>
      fill([P([...f.a, z1]), P([...f.b, z1]), P([...f.b, z0]), P([...f.a, z0])], lado(f.n, mat)),
    );
  const topo = r.map((p) => P([...p, z1]));
  fill(topo, mat.topo);
  stroke(topo, contorno, true);
  faces.forEach((f, i) => {
    if (f.vis) stroke([P([...f.a, z0]), P([...f.b, z0])], contorno);
    const prev = faces[(i - 1 + faces.length) % faces.length];
    const quina =
      Math.acos(Math.max(-1, Math.min(1, prev.n[0] * f.n[0] + prev.n[1] * f.n[1]))) > 0.45;
    if (prev.vis !== f.vis || (prev.vis && f.vis && quina))
      stroke([P([...f.a, z0]), P([...f.a, z1])], contorno);
  });
}

export function caixa(o: P3, s: P3, mat: Mat = M.leve, contorno = peso.contorno) {
  prisma(rect(o[0], o[1], o[0] + s[0], o[1] + s[1]), o[2], o[2] + s[2], mat, contorno);
}

export function cilindro(
  c: P3,
  r: number,
  alto: number,
  mat: Mat = M.leve,
  contorno = peso.contorno,
) {
  prisma(circle(c[0], c[1], r), c[2], c[2] + alto, mat, contorno);
}

export function esfera(c: P3, r: number, t = tom.papel, meia = false, contorno = peso.contorno) {
  const o = P(c);
  const R = r * Math.sqrt(1.5) * state.s;
  const ry = r * Math.SQRT1_2 * state.s;
  const d = meia
    ? `M${num(o[0] - R)} ${num(o[1])}A${num(R)} ${num(R)} 0 0 1 ${num(o[0] + R)} ${num(o[1])}A${num(R)} ${num(ry)} 0 0 1 ${num(o[0] - R)} ${num(o[1])}Z`
    : `M${num(o[0] - R)} ${num(o[1])}A${num(R)} ${num(R)} 0 1 1 ${num(o[0] + R)} ${num(o[1])}A${num(R)} ${num(R)} 0 1 1 ${num(o[0] - R)} ${num(o[1])}Z`;
  P([c[0] - r, c[1] + r, c[2] + r]);
  P([c[0] + r, c[1] - r, c[2] - r]);
  put(`<path d="${d}" fill="${gray(t)}" stroke="${gray(tom.tinta)}" stroke-width="${contorno}"/>`);
}

export function placa(
  ps: P3[],
  t: number,
  opts: { contorno?: number; vidro?: boolean; tubo?: boolean } = {},
) {
  const tela = ps.map(P);
  if (opts.vidro) put(`<path d="${path(tela)}" fill="#fff" fill-opacity=".08"/>`);
  if (!opts.vidro) fill(tela, t);
  const w = opts.contorno ?? peso.contorno;
  stroke(tela, w, true);
  if (opts.tubo) stroke(tela, w * 0.45, true, tom.papel);
}

export function linha(ps: P3[], w = peso.detalhe, t = tom.tinta) {
  stroke(ps.map(P), w, false, t);
}

export const face = {
  esquerda:
    (y: number): Mapa =>
    (u, w) => [u, y, w],
  direita:
    (x: number): Mapa =>
    (u, w) => [x, u, w],
  topo:
    (z: number): Mapa =>
    (u, w) => [u, w, z],
};

export function plano(o: P3, u: P3, w: P3): Mapa {
  return (a, b) => [
    o[0] + u[0] * a + w[0] * b,
    o[1] + u[1] * a + w[1] * b,
    o[2] + u[2] * a + w[2] * b,
  ];
}

export function quad(
  m: Mapa,
  u0: number,
  w0: number,
  u1: number,
  w1: number,
  t: number,
  w = peso.painel,
) {
  const ps = [m(u0, w0), m(u1, w0), m(u1, w1), m(u0, w1)].map(P);
  fill(ps, t);
  if (w) stroke(ps, w, true);
}

export function traco(m: Mapa, uw: P2[], w = peso.detalhe, t = tom.tinta) {
  stroke(
    uw.map(([u, v]) => P(m(u, v))),
    w,
    false,
    t,
  );
}

export function hachura(
  m: Mapa,
  u0: number,
  u1: number,
  w0: number,
  w1: number,
  passo: number,
  dir: "u" | "w",
  w = peso.detalhe,
  t = tom.tinta,
) {
  const n = Math.floor(((dir === "u" ? w1 - w0 : u1 - u0) - 1e-6) / passo);
  Array.from({ length: n }, (_, i) => (dir === "u" ? w0 : u0) + passo * (i + 1)).forEach((c) =>
    traco(
      m,
      dir === "u"
        ? [
            [u0, c],
            [u1, c],
          ]
        : [
            [c, w0],
            [c, w1],
          ],
      w,
      t,
    ),
  );
}

export function grade(
  m: Mapa,
  u0: number,
  u1: number,
  w0: number,
  w1: number,
  passo: number,
  r: number,
  t = tom.tinta,
) {
  for (let u = u0; u <= u1 + 1e-6; u += passo)
    for (let w = w0; w <= w1 + 1e-6; w += passo) {
      const p = P(m(u, w));
      put(`<circle cx="${num(p[0])}" cy="${num(p[1])}" r="${r}" fill="${gray(t)}"/>`);
    }
}

export function sombra(ring: Ring, alto: number, t = 0.15, comprimento = 0.25) {
  const passo = Math.min(alto * comprimento, 8);
  const pe = hull([...ring, ...ring.map(([x, y]) => [x + passo, y] as P2)]);
  dots(
    pe.map(([x, y]) => P([x, y, 0])),
    t,
  );
}

export function reflexo(m: Mapa, u0: number, u1: number, w: number, t = tom.papel) {
  const corte = u0 + (u1 - u0) * 0.72;
  traco(
    m,
    [
      [u0, w],
      [corte, w],
    ],
    1.3,
    t,
  );
  traco(
    m,
    [
      [corte + (u1 - u0) * 0.08, w],
      [u1, w],
    ],
    1.3,
    t,
  );
}

export function relevo(
  m: Mapa,
  tracos: P2[][],
  fundo: P3,
  largura: number,
  t = tom.papel,
  passos = 8,
) {
  for (let i = passos; i >= 0; i--) {
    const d = i / passos;
    const at = ([u, w]: P2) => {
      const p = m(u, w);
      return P([p[0] + fundo[0] * d, p[1] + fundo[1] * d, p[2] + fundo[2] * d]);
    };
    tracos.forEach((ps) => stroke(ps.map(at), largura + peso.contorno * 2));
    tracos.forEach((ps) => stroke(ps.map(at), largura, false, i ? tom.medio : t));
  }
}

export function arco(cu: number, cw: number, r: number, de: number, ate: number, n = 24): P2[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((de + ((ate - de) * i) / n) * Math.PI) / 180;
    return [cu + r * Math.cos(a), cw + r * Math.sin(a)] as P2;
  });
}

export function deslocado(dx: number, dy: number, desenho: () => void) {
  put(`<g transform="translate(${dx} ${dy})">`);
  desenho();
  put(`</g>`);
}

export function defs() {
  const passo = 2.4;
  return reticula
    .map((t) => {
      const r = Math.round(Math.sqrt((t * passo * passo) / Math.PI) * 100) / 100;
      return `<pattern id="ponto-${Math.round(t * 100)}" width="${passo}" height="${passo}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="${passo / 2}" cy="${passo / 2}" r="${r}" fill="#fff"/></pattern>`;
    })
    .join("");
}
