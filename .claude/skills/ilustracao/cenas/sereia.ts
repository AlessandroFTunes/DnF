import { esfera, linha, P, peso, placa, stroke, tom, traco, type P2, type P3 } from "../iso.ts";
import { deFrente, tubo } from "../criatura.ts";

// Sereia: a cauda saindo da água em arco, a barbatana no alto, o tridente de pé ao lado.
function onda(r: number, w: number) {
  const ps = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    return P([r * Math.cos(a), r * Math.sin(a), 0]);
  });
  stroke(ps, w, true);
}

function tridente() {
  const base: P3 = [-20, -18, 0];
  const topo: P3 = [-20, -18, 58];
  tubo([base, topo], 2.4, tom.medio);
  const m = deFrente(topo);
  placa([m(-8, 0), m(8, 0), m(8, 2.2), m(-8, 2.2)], tom.medio, { contorno: peso.painel });
  for (const u of [-7, 0, 7])
    placa([m(u - 1.4, 2), m(u, u === 0 ? 16 : 12), m(u + 1.4, 2)], tom.papel, { contorno: peso.painel });
}

function cauda() {
  const m = deFrente([0, 0, 0]);
  const eixo: P2[] = [
    [0, -3],
    [7, 16],
    [9, 33],
    [3, 48],
    [-8, 59],
  ];
  const larg = [22, 19, 15, 11];
  // contornos primeiro, depois os recheios, para as juntas não aparecerem
  eixo.slice(0, -1).forEach((p, i) => linha([m(...p), m(...eixo[i + 1])], larg[i] + 3, tom.tinta));
  eixo.slice(0, -1).forEach((p, i) => linha([m(...p), m(...eixo[i + 1])], larg[i], tom.medio));
  // escamas
  for (let i = 0; i < 3; i++)
    for (const d of [-4, 4]) {
      const [u, w] = eixo[i];
      const [u1, w1] = eixo[i + 1];
      const cu = (u + u1) / 2 + d;
      const cw = (w + w1) / 2;
      traco(m, [[cu - 3, cw + 1.5], [cu, cw - 1.5], [cu + 3, cw + 1.5]], peso.detalhe, tom.tinta);
    }
  // barbatana
  const [tu, tw] = eixo[eixo.length - 1];
  const lobo = (ps: P2[]) => {
    placa(ps.map(([u, w]) => m(tu + u * 1.7, tw + w * 1.7)), tom.palido);
    ps.slice(1, -1).forEach(([u, w]) => traco(m, [[tu, tw], [tu + u * 1.45, tw + w * 1.45]], peso.detalhe, tom.forte));
  };
  lobo([[0, 0], [-10, 3], [-22, 14], [-14, 13], [-6, 9], [-1, 5]]);
  lobo([[0, 0], [5, 7], [10, 20], [3, 14], [-1, 6]]);
}

export default function cena() {
  onda(36, peso.detalhe);
  onda(26, peso.painel);
  tridente();
  // a água revolta onde a cauda entra
  for (const [x, y, r] of [[-10, 8, 2], [8, -10, 1.6], [10, 10, 2.4], [-6, 14, 1.4]] as P3[])
    esfera([x, y, r + 2], r, tom.papel, false, peso.detalhe);
  onda(17, peso.contorno);
  cauda();
}
