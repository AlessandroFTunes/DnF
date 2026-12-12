import { esfera, fill, P, peso, rect, sombra, stroke, tom, type P3 } from "../iso.ts";
import { bola, dentes, mancha, naBola, somar, tubo } from "../criatura.ts";

// Beholder: a bola de um olho só, a boca de dentes e os pedúnculos que se erguem, cada um com um olho.
const R = 30;
const c: P3 = [0, 0, R + 10];

function pedunculo(a: number, b: number, alto: number, curva: number) {
  const base = naBola(c, R, a * 0.8, b * 0.8);
  const meio = somar(somar(base, [a * 6, -a * 6, alto * 0.5]), [curva, -curva, 0]);
  const ponta = somar(base, [a * 14 + curva * 2, -a * 14 - curva * 2, alto]);
  tubo([base, meio, ponta], 2.6);
  esfera(ponta, 4.4, tom.papel, false, peso.painel);
  mancha(ponta, 4.4, 0.05, -0.05, 0.45, tom.escuro, 0);
}

export default function cena() {
  sombra(rect(-R * 0.45, -R * 0.45, R * 0.45, R * 0.45), 16);
  // pedúnculos de trás, antes da bola
  pedunculo(-0.55, 0.75, 30, -4);
  pedunculo(0.1, 0.95, 36, 3);
  pedunculo(0.6, 0.72, 28, 5);
  bola(c, R, tom.papel, tom.medio);
  // escamas em retícula fina no alto da bola
  for (const [a, b] of [
    [-0.55, 0.45],
    [-0.25, 0.62],
    [0.15, 0.66],
    [0.48, 0.5],
    [-0.72, 0.12],
    [0.74, 0.1],
  ])
    mancha(c, R, a, b, 0.07, tom.medio, peso.detalhe);
  // o olho central
  mancha(c, R, -0.02, 0.12, 0.36, tom.papel, peso.contorno, 1.25);
  mancha(c, R, -0.02, 0.12, 0.22, tom.escuro, peso.painel);
  mancha(c, R, -0.02, 0.12, 0.08, tom.papel, 0, 0.45);
  // pálpebra de cima
  const palpebra = Array.from({ length: 13 }, (_, i) => {
    const t = Math.PI * (i / 12);
    return P(naBola(c, R, -0.02 + Math.cos(t) * 0.5, 0.2 + Math.sin(t) * 0.22));
  });
  stroke(palpebra, peso.painel);
  // a boca larga
  const boca = Array.from({ length: 17 }, (_, i) => {
    const t = Math.PI * (1 + i / 16);
    return [Math.cos(t) * 0.62, -0.36 + Math.sin(t) * 0.3] as [number, number];
  });
  const contorno = [...boca, ...[...boca].reverse().map(([a, b]) => [a, b + 0.06 + (0.62 - Math.abs(a)) * 0.08] as [number, number])];
  fill(contorno.map(([a, b]) => P(naBola(c, R, a, b))), tom.escuro);
  stroke(contorno.map(([a, b]) => P(naBola(c, R, a, b))), peso.painel, true);
  dentes(
    (u, w) => naBola(c, R, -0.5 + u, -0.33 + w),
    0,
    1,
    0,
    -0.12,
    0.125,
  );
  // pedúnculos da frente
  pedunculo(-0.85, 0.35, 22, -6);
  pedunculo(0.85, 0.3, 24, 6);
}
