import { fill, P, peso, placa, rect, sombra, stroke, tom, traco, type P2, type P3 } from "../iso.ts";

// Dragão vermelho: o busto de perfil, cabeça erguida rugindo, chifres para trás e o ventre em placas.
// Cada peça é uma laje recortada no plano da face esquerda (u = x, w = z) e com espessura para trás (−y):
// a frente pega o tom da esquerda, as bordas de cima o do topo e as da direita o da direita, como no kit.
type Mat3 = { frente: number; topo: number; lado: number };
const pele: Mat3 = { frente: tom.palido, topo: tom.papel, lado: tom.forte };
const osso: Mat3 = { frente: tom.papel, topo: tom.papel, lado: tom.medio };
const boca: Mat3 = { frente: tom.escuro, topo: tom.escuro, lado: tom.escuro };

const em = (y: number) => (u: number, w: number): P3 => [u, y, w];

function laje(ring: P2[], y: number, esp: number, mat: Mat3, contorno = peso.contorno) {
  const frente = em(y);
  const tras = em(y - esp);
  const lados = ring
    .map((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      // normal para fora, num anel no sentido horário (w para cima)
      const n: P2 = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
      return { a, b, n, fundo: a[0] + a[1] + b[0] + b[1] };
    })
    .filter((l) => l.n[0] + l.n[1] > 1e-6)
    .sort((p, q) => p.fundo - q.fundo);
  for (const { a, b, n } of lados) {
    const k = Math.max(0, n[0]) / (Math.max(0, n[0]) + Math.max(0, n[1]) || 1);
    const ps = [P(frente(...a)), P(frente(...b)), P(tras(...b)), P(tras(...a))];
    fill(ps, mat.topo + (mat.lado - mat.topo) * k);
    stroke(ps, contorno, true);
  }
  const ps = ring.map((p) => P(frente(...p)));
  fill(ps, mat.frente);
  stroke(ps, contorno, true);
}

function dentes(y: number, de: P2, ate: P2, n: number, alto: number, presas: number[] = []) {
  const m = em(y);
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 0.8) / n;
    const a: P2 = [de[0] + (ate[0] - de[0]) * t0, de[1] + (ate[1] - de[1]) * t0];
    const b: P2 = [de[0] + (ate[0] - de[0]) * t1, de[1] + (ate[1] - de[1]) * t1];
    const h = presas.includes(i) ? alto * 1.9 : alto;
    placa([m(...a), m((a[0] + b[0]) / 2 - 0.6, (a[1] + b[1]) / 2 + h), m(...b)], tom.papel, {
      contorno: peso.painel,
    });
  }
}

const anel = (ps: number[][]) => ps.map(([u, w]) => [u, w] as P2);

// perfis (u à direita, w para cima); o focinho aponta para −x, que na tela sobe para a esquerda
const pescoco = anel([[34, 52], [58, 72], [78, 60], [92, 38], [100, 16], [104, 0], [62, 0], [58, 14], [50, 28], [41, 40]]);
const ventre: P2[] = [[62, 0], [58, 14], [50, 28], [41, 40], [34, 52]];
const cranio = anel([[0, 64], [2, 72], [14, 79], [30, 84], [46, 90], [58, 88], [66, 80], [62, 68], [50, 62], [32, 63], [14, 61], [4, 60]]);
const mandibula = anel([[50, 62], [52, 55], [44, 49], [30, 43], [16, 37], [9, 35], [11, 41], [24, 48], [38, 55]]);
const goela = anel([[4, 60], [50, 63], [52, 55], [38, 55], [24, 48], [11, 41]]);
const chifre = anel([[48, 86], [60, 96], [76, 106], [98, 112], [84, 100], [72, 92], [62, 80]]);
const chifreFundo = anel([[56, 82], [76, 94], [102, 100], [82, 86], [64, 76]]);
const bochecha = anel([[56, 68], [76, 72], [70, 64], [76, 58], [60, 60]]);
const sobrancelha = anel([[28, 81], [46, 89], [56, 86], [42, 79]]);

export default function cena() {
  sombra(rect(62, -10, 104, 4), 20);
  // fundo: o chifre de lá e a bochecha
  laje(chifreFundo, -10, 4, osso, peso.painel);
  // pescoço, com espinhos nas costas e as placas do ventre
  for (const [a, b] of [[[58, 72], [78, 60]], [[78, 60], [92, 38]], [[92, 38], [100, 16]]] as [P2, P2][]) {
    const meio: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    placa([em(-2)(...a), em(-2)(meio[0] + 11, meio[1] + 9), em(-2)(...b)], tom.medio, { contorno: peso.painel });
  }
  laje(pescoco, 4, 14, pele);
  const m = em(4);
  for (let i = 0; i < ventre.length - 1; i++)
    for (const [t0, t1] of [[0, 0.5], [0.5, 1]]) {
      const [a, b] = [ventre[i], ventre[i + 1]];
      const p = (t: number, d: number): P3 => {
        const u = a[0] + (b[0] - a[0]) * t;
        const w = a[1] + (b[1] - a[1]) * t;
        return m(u + d * 0.75, w + d * 0.62);
      };
      placa([p(t0, 0), p(t1, 0), p(t1, 9), p(t0, 9)], tom.papel, { contorno: peso.painel });
    }
  // escamas do pescoço
  for (const [u, w] of [[66, 52], [78, 40], [86, 24], [72, 30], [92, 8], [80, 12], [68, 16], [60, 40]])
    traco(m, [[u - 3, w + 2], [u, w - 1], [u + 3, w + 2]], peso.detalhe, tom.forte);
  laje(bochecha, 9, 8, pele, peso.painel);
  // a boca aberta: goela, mandíbula com dentes, crânio com dentes
  laje(goela, 6, 3, boca, peso.painel);
  dentes(9.5, [13, 42], [46, 57], 6, 4.5, [0]);
  laje(mandibula, 9, 10, pele);
  laje(cranio, 10, 14, pele);
  dentes(10, [5, 61], [46, 63], 7, -4.5, [1, 5]);
  // narina, olho e a sobrancelha pesada
  const f = em(10);
  traco(f, [[5, 72], [9, 74]], 1.6, tom.escuro);
  laje(sobrancelha, 12, 2, { frente: tom.medio, topo: tom.papel, lado: tom.forte }, peso.painel);
  placa([f(34, 76), f(40, 79.5), f(47, 78), f(41, 75)], tom.escuro, { contorno: peso.painel });
  placa([f(40, 76.5), f(41.5, 78.8), f(42.5, 76.5)], tom.papel, { contorno: 0 });
  // escamas do focinho
  for (const [u, w] of [[18, 70], [26, 74], [22, 66], [32, 70], [52, 76], [56, 70]])
    traco(f, [[u - 2.5, w + 1.5], [u, w - 1], [u + 2.5, w + 1.5]], peso.detalhe, tom.forte);
  // o chifre de cá, por cima de tudo
  laje(chifre, 13, 5, osso, peso.painel);
  traco(em(13), [[60, 90], [66, 87]], peso.detalhe, tom.medio);
  traco(em(13), [[70, 98], [76, 95]], peso.detalhe, tom.medio);
}
