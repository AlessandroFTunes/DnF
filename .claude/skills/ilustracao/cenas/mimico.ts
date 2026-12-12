import {
  M,
  caixa,
  face,
  hachura,
  linha,
  peso,
  placa,
  plano,
  quad,
  rect,
  sombra,
  tom,
  type Mapa,
  type P3,
} from "../iso.ts";

// Mímico: o baú abre a boca. A tampa se ergue com os dentes, a língua sai pela frente.
const L = 52; // comprimento (x)
const F = 34; // fundo (y)
const A = 26; // altura do corpo
const T = 5; // espessura da tampa
const ang = (102 * Math.PI) / 180;
const d: P3 = [0, Math.cos(ang), Math.sin(ang)];
const n: P3 = [0, -Math.sin(ang), Math.cos(ang)];

const somar = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

function dentes(m: Mapa, u0: number, u1: number, w0: number, alto: number, largura: number) {
  for (let u = u0; u + largura <= u1 + 1e-6; u += largura)
    placa([m(u, w0), m(u + largura / 2, w0 + alto), m(u + largura, w0)], tom.papel, {
      contorno: peso.painel,
    });
}

function tampa() {
  const h0: P3 = [0, 0, A];
  const h1: P3 = [L, 0, A];
  const dentro = plano(h0, [1, 0, 0], d);
  // ponta (fora) e lado direito da espessura
  placa([somar(h1, d, F), somar(somar(h1, d, F), n, T), somar(h1, n, T), h1], tom.medio, {
    contorno: peso.contorno,
  });
  placa(
    [somar(h0, d, F), somar(h1, d, F), somar(somar(h1, d, F), n, T), somar(somar(h0, d, F), n, T)],
    tom.papel,
  );
  // céu da boca
  quad(dentro, 0, 0, L, F, tom.escuro, peso.contorno);
  hachura(dentro, 3, L - 3, 4, F - 8, 6, "u", peso.detalhe, tom.forte);
  // dentes pendem da borda livre, em direção à dobradiça
  dentes(dentro, 1.5, L - 1.5, F, -9, 7);
  // ferragens da tampa
  quad(dentro, 6, F - 2, 10, F, tom.forte, peso.painel);
  quad(dentro, L - 10, F - 2, L - 6, F, tom.forte, peso.painel);
}

function corpo() {
  caixa([0, 0, 0], [L, F, A], M.medio);
  const frente = face.esquerda(F);
  const lado = face.direita(L);
  // tábuas
  hachura(frente, 0, L, 0, A, 6.5, "u", peso.detalhe, tom.tinta);
  hachura(lado, 0, F, 0, A, 6.5, "u", peso.detalhe, tom.tinta);
  // cintas de ferro
  quad(frente, 6, 0, 11, A, tom.papel);
  quad(frente, L - 11, 0, L - 6, A, tom.papel);
  quad(lado, 5, 0, 10, A, tom.papel);
  quad(lado, F - 10, 0, F - 5, A, tom.papel);
  // boca aberta (o vão do baú)
  quad(face.topo(A), 2.5, 2.5, L - 2.5, F - 2.5, tom.escuro, peso.painel);
  // dentes de baixo, na borda da frente
  dentes(plano([0, F - 2.5, A], [1, 0, 0], [0, 0, 1]), 2.5, L - 2.5, 0, 8, 7);
}

function lingua() {
  // sai do fundo da boca, passa por cima dos dentes e pende pela frente do baú
  const c = L / 2;
  const caminho: P3[] = [
    [c, F / 2, A],
    [c, F - 6, A + 5],
    [c, F - 1, A + 5.5],
    [c, F + 2.5, A + 2],
    [c, F + 3, A - 8],
    [c, F + 2, A - 15],
  ];
  linha(caminho, 13, tom.tinta);
  linha(caminho, 10, tom.forte);
  linha(caminho.slice(1, -1), peso.detalhe, tom.tinta);
}

export default function cena() {
  sombra(rect(0, 0, L, F), A);
  tampa();
  corpo();
  lingua();
}
