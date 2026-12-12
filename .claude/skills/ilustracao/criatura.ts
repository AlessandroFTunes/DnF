// Peças comuns às criaturas da landing do DM-Control: tubo (membro, cauda, língua), dentes, bola sombreada e
// pontos na face de uma esfera que olha para quem vê.
import {
  esfera,
  fill,
  linha,
  P,
  peso,
  placa,
  plano,
  stroke,
  tom,
  type Mapa,
  type P2,
  type P3,
} from "./iso.ts";

export const somar = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

const r2 = Math.SQRT1_2;
const r6 = 1 / Math.sqrt(6);
const r3 = 1 / Math.sqrt(3);
/** Direções da tela no plano: `direita` e `cima` aparecem sem encurtar; `olho` aponta para quem vê. */
export const tela = {
  direita: [r2, -r2, 0] as P3,
  cima: [-r6, -r6, 2 * r6] as P3,
  olho: [r3, r3, r3] as P3,
};

/** Plano de pé, de frente para quem vê (asas, morcegos, barbatanas). */
export const deFrente = (o: P3): Mapa => plano(o, tela.direita, [0, 0, 1]);

/** Membro, cauda ou língua: um traço grosso com contorno. */
export function tubo(ps: P3[], largura: number, t: number = tom.papel) {
  linha(ps, largura + peso.contorno * 2, tom.tinta);
  linha(ps, largura, t);
}

/** Fileira de dentes num plano: triângulos de `largura`, apontando para `alto` (negativo = para baixo). */
export function dentes(m: Mapa, u0: number, u1: number, w0: number, alto: number, largura: number) {
  for (let u = u0; u + largura <= u1 + 1e-6; u += largura)
    placa([m(u, w0), m(u + largura / 2, w0 + alto), m(u + largura, w0)], tom.papel, {
      contorno: peso.painel,
    });
}

/** Ponto na esfera (centro `c`, raio `r`) em `(a, b)` do disco visto de frente: a = direita, b = cima. */
export function naBola(c: P3, r: number, a: number, b: number): P3 {
  const z = Math.sqrt(Math.max(0, 1 - a * a - b * b));
  return [0, 1, 2].map(
    (i) => c[i] + r * (a * tela.direita[i] + b * tela.cima[i] + z * tela.olho[i]),
  ) as P3;
}

const anel = (a: number, b: number, raio: number, n = 28, sx = 1): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return [a + raio * sx * Math.cos(t), b + raio * Math.sin(t)];
  });

/** Mancha na face de uma bola: olho, órbita, pupila. `sx` achata na horizontal. */
export function mancha(
  c: P3,
  r: number,
  a: number,
  b: number,
  raio: number,
  t: number,
  w = peso.painel,
  sx = 1,
) {
  const ps = anel(a, b, raio, 28, sx).map(([u, v]) => P(naBola(c, r, u, v)));
  fill(ps, t);
  if (w) stroke(ps, w, true);
}

/** Esfera com a meia-lua de sombra para baixo e à direita, como as faces direitas do kit. */
export function bola(c: P3, r: number, t: number = tom.papel, lua: number = tom.palido) {
  esfera(c, r, t);
  const fora = Array.from({ length: 25 }, (_, i) => {
    const a = ((-135 + (180 * i) / 24) * Math.PI) / 180;
    return [Math.cos(a) * 0.995, Math.sin(a) * 0.995] as P2;
  });
  const dentro = Array.from({ length: 25 }, (_, i) => {
    const a = ((45 - (180 * i) / 24) * Math.PI) / 180;
    return [-0.2 + Math.cos(a) * 0.78, 0.2 + Math.sin(a) * 0.78] as P2;
  }).filter(([a, b]) => a * a + b * b < 0.99);
  fill(
    [...fora, ...dentro].map(([a, b]) => P(naBola(c, r, a, b))),
    lua,
  );
  borda(c, r);
}

/** Contorno de esfera sem preenchimento, para fechar a borda depois de pintar dentro. */
export function borda(c: P3, r: number, w = peso.contorno) {
  const ps = anel(0, 0, 1, 48).map(([a, b]) => P(naBola(c, r, a * 0.999, b * 0.999)));
  stroke(ps, w, true);
}
