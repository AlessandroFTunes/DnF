import { caixa, face, M, peso, quad, rect, sombra, tom, traco, type Mat, type P3 } from "../iso.ts";

// Golem de pedra: blocos empilhados, a runa acesa no peito, um punho erguido.
const pedra: Mat = { topo: tom.papel, esquerda: tom.medio, direita: tom.forte };

function bloco(o: P3, s: P3, mat: Mat = pedra) {
  caixa(o, s, mat);
  // racha na face da frente
  const f = face.esquerda(o[1] + s[1]);
  const u = o[0] + s[0] * 0.3;
  const w = o[2] + s[2] * 0.7;
  traco(f, [[u, w], [u + s[0] * 0.15, w - s[2] * 0.2], [u + s[0] * 0.08, w - s[2] * 0.4]], peso.detalhe);
}

export default function cena() {
  sombra(rect(-10, 0, 54, 22), 40);
  // braço de trás (esquerdo, x pequeno), o punho no chão
  bloco([-12, 4, 0], [13, 14, 11]);
  bloco([-11, 5, 11], [11, 12, 24]);
  // pernas
  bloco([4, 3, 0], [13, 15, 20]);
  bloco([27, 3, 0], [13, 15, 20]);
  // tronco e peito
  bloco([0, 0, 20], [44, 22, 30]);
  const peito = face.esquerda(22);
  quad(peito, 14, 28, 30, 44, tom.papel);
  // a runa
  traco(peito, [[22, 30], [22, 42]], 2.2, tom.escuro);
  traco(peito, [[17, 39], [22, 34], [27, 39]], 2.2, tom.escuro);
  traco(peito, [[17, 31.5], [27, 31.5]], 2.2, tom.escuro);
  // ombros
  caixa([-6, 2, 46], [12, 18, 8], M.medio);
  // cabeça
  bloco([14, 6, 50], [16, 16, 13]);
  quad(face.esquerda(22), 16.5, 55, 21, 57.5, tom.escuro, 0);
  quad(face.esquerda(22), 23, 55, 27.5, 57.5, tom.escuro, 0);
  // braço da frente (direito), o punho erguido acima do ombro
  caixa([38, 2, 46], [12, 18, 8], M.medio);
  bloco([42, 6, 20], [12, 12, 26]);
  bloco([44, 6, 54], [11, 12, 12]);
  bloco([42, 4, 66], [15, 16, 13]);
}
