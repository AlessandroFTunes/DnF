import { caixa, face, hachura, peso, placa, quad, rect, sombra, tom, type Mat, type P3 } from "../iso.ts";
import { esfera, linha } from "../iso.ts";

// Troll: curvado, braços até o chão, nariz comprido, e o porrete erguido no ombro.
const pele: Mat = { topo: tom.palido, esquerda: tom.medio, direita: tom.forte };

export default function cena() {
  sombra(rect(-12, 0, 54, 26), 40);
  // braço de trás, os nós dos dedos no chão
  caixa([-10, 6, 12], [9, 10, 26], pele);
  caixa([-12, 5, 0], [13, 13, 12], pele);
  // pernas curtas e grossas
  caixa([5, 5, 0], [11, 12, 15], pele);
  caixa([26, 5, 0], [11, 12, 15], pele);
  // tronco curvado: a corcunda atrás e acima
  caixa([0, 0, 14], [42, 22, 24], pele);
  caixa([3, -2, 34], [36, 18, 10], pele);
  // tanga de pele
  quad(face.esquerda(22), 4, 14, 38, 21, tom.forte);
  hachura(face.esquerda(22), 4, 38, 14, 21, 3, "w", peso.detalhe, tom.tinta);
  // cabeça baixa, à frente da corcunda
  const cab: P3 = [11, 15, 29];
  caixa(cab, [20, 17, 16], pele);
  const cara = face.esquerda(cab[1] + 17);
  quad(cara, 14, 38, 18.5, 41, tom.escuro, 0);
  quad(cara, 23.5, 38, 28, 41, tom.escuro, 0);
  // nariz comprido caindo
  caixa([19, 32, 29], [4, 6, 11], pele, peso.painel);
  // presas de baixo
  placa([[14, 32.2, 29], [15.5, 32.2, 35], [17, 32.2, 29]], tom.papel, { contorno: peso.painel });
  placa([[25, 32.2, 29], [26.5, 32.2, 35], [28, 32.2, 29]], tom.papel, { contorno: peso.painel });
  // cabelo espetado
  for (let i = 0; i < 5; i++)
    placa(
      [[12 + i * 4, cab[1] + 6, 45], [10 + i * 4, cab[1] + 4, 51 + (i % 2) * 3], [15 + i * 4, cab[1] + 8, 45]],
      tom.forte,
      { contorno: peso.painel },
    );
  // braço da frente segurando o porrete erguido
  caixa([42, 6, 20], [9, 10, 18], pele);
  caixa([41, 5, 36], [12, 12, 9], pele);
  // o porrete: um tronco que engrossa até a ponta
  const pe: P3 = [47, 11, 38];
  const ponta: P3 = [40, 0, 70];
  const at = (t: number): P3 => [pe[0] + (ponta[0] - pe[0]) * t, pe[1] + (ponta[1] - pe[1]) * t, pe[2] + (ponta[2] - pe[2]) * t];
  [0, 0.25, 0.5, 0.75].forEach((t) => linha([at(t), at(t + 0.25)], 6 + t * 10 + 3, tom.tinta));
  [0, 0.25, 0.5, 0.75].forEach((t) => linha([at(t), at(t + 0.25)], 6 + t * 10, tom.medio));
  esfera(ponta, 7.5, tom.medio, false);
}
