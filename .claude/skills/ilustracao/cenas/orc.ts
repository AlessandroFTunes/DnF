import { caixa, face, M, peso, placa, quad, rect, sombra, tom, traco, type Mat } from "../iso.ts";

// Orc: o busto de ombreira cravada, a testa pesada e as presas que sobem da mandíbula.
const pele: Mat = { topo: tom.palido, esquerda: tom.medio, direita: tom.forte };

export default function cena() {
  sombra(rect(-14, 0, 58, 30), 22);
  // ombros e peito com ombreiras
  caixa([-10, 2, 0], [54, 26, 16], M.leve);
  caixa([-14, 0, 12], [16, 30, 8], M.escuro);
  caixa([28, 0, 12], [18, 30, 8], M.escuro);
  for (const [x, y] of [[-6, 8], [-6, 20], [37, 8], [37, 20]])
    placa([[x - 3, y, 20], [x, y, 28], [x + 3, y, 20]], tom.papel, { contorno: peso.painel });
  // pescoço e cabeça
  caixa([8, 8, 16], [18, 16, 6], pele);
  caixa([3, 3, 20], [28, 26, 30], pele);
  const cara = face.esquerda(29);
  // moicano
  caixa([14, 3, 50], [6, 24, 7], M.escuro, peso.painel);
  // testa pesada
  caixa([3, 27, 36], [28, 5, 5], pele, peso.painel);
  // olhos sob a testa
  quad(cara, 7, 31, 14, 35, tom.escuro, 0);
  quad(cara, 20, 31, 27, 35, tom.escuro, 0);
  quad(cara, 10, 32.5, 12, 34.5, tom.papel, 0);
  quad(cara, 23, 32.5, 25, 34.5, tom.papel, 0);
  // nariz
  caixa([14.5, 29, 26], [5, 3, 8], pele, peso.painel);
  // mandíbula saliente
  caixa([4, 28, 20], [26, 6, 6], pele, peso.painel);
  traco(face.esquerda(34), [[8, 25], [26, 25]], peso.detalhe, tom.tinta);
  // as presas que se erguem
  const presa = (u: number) =>
    placa([[u - 2.8, 34.5, 25], [u - 1, 34.5, 37], [u + 2.8, 34.5, 25]], tom.papel, { contorno: peso.painel });
  presa(9);
  presa(25);
  // orelhas pontudas
  placa([[3, 15, 40], [-4, 17, 45], [3, 21, 34]], tom.medio, { contorno: peso.painel });
  placa([[31, 14, 40], [41, 12, 48], [31, 22, 32]], tom.forte, { contorno: peso.painel });
}
