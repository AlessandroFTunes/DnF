import { face, hachura, M, peso, placa, prisma, sombra, tom, traco, type P2, type P3, type Ring } from "../iso.ts";
import { deFrente } from "../criatura.ts";

// Vampiro: o caixão com a tampa se erguendo de lado e os morcegos saindo do escuro de dentro.
const caixao: Ring = [
  [0, 9],
  [18, 0],
  [70, 5],
  [70, 19],
  [18, 24],
  [0, 15],
];
const A = 14;

function cruz(m: (u: number, w: number) => P3) {
  placa([m(-2, -9), m(2, -9), m(2, 9), m(-2, 9)], tom.papel, { contorno: peso.painel });
  placa([m(-7, 1), m(7, 1), m(7, 5), m(-7, 5)], tom.papel, { contorno: peso.painel });
}

function morcego(o: P3, k: number) {
  const m = deFrente(o);
  const asa: P2[] = [
    [0, 1.2],
    [3, 4],
    [8, 5.5],
    [14, 3],
    [11, 1],
    [9, -1.5],
    [6, -0.5],
    [3, -2.5],
    [0, -1.2],
  ];
  const lado = (s: number) => asa.map(([u, w]) => m(u * s * k, w * k));
  placa([...lado(1), ...lado(-1).reverse()], tom.forte, { contorno: peso.painel });
  placa([m(-1.6 * k, 1 * k), m(-1 * k, 3.4 * k), m(0, 1.6 * k), m(1 * k, 3.4 * k), m(1.6 * k, 1 * k), m(0, -2 * k)], tom.forte, { contorno: peso.detalhe });
}

export default function cena() {
  sombra(caixao, A);
  prisma(caixao, 0, A, M.medio);
  // forro e o escuro de dentro
  prisma(
    caixao.map(([x, y]) => [x * 0.9 + 3.5, y * 0.75 + 3] as P2),
    A - 0.01,
    A,
    M.chapado(tom.escuro),
    peso.painel,
  );
  hachura(face.esquerda(24), 22, 68, 2, A - 2, 4, "u", peso.detalhe, tom.tinta);
  // a tampa tirada, encostada na frente do caixão
  const tampa = (x: number, y: number, fundo = 0): P3 => [
    x - 2,
    38 - y * 0.5 - fundo * 0.87,
    y * 0.87 - fundo * 0.5 + 0.5,
  ];
  caixao.forEach((a, i) => {
    const b = caixao[(i + 1) % caixao.length];
    placa([tampa(...a), tampa(...b), tampa(...b, 4), tampa(...a, 4)], tom.medio, { contorno: peso.painel });
  });
  placa(caixao.map(([x, y]) => tampa(x, y)), tom.papel);
  traco((u, w) => tampa(u, w), [[4, 10], [18, 3], [64, 7]], peso.detalhe, tom.medio);
  cruz((u, w) => tampa(42 + w, 12 - u));
  // os morcegos
  morcego([40, 8, 30], 1.35);
  morcego([22, 2, 46], 1);
  morcego([54, -4, 52], 0.8);
}
