import {
  M,
  caixa,
  cilindro,
  face,
  hachura,
  peso,
  quad,
  rect,
  reflexo,
  sombra,
  tom,
  traco,
} from "../iso.ts";

export default function cena() {
  sombra(rect(0, 0, 60, 40), 30);
  caixa([0, 0, 0], [60, 40, 30], M.leve);
  const frente = face.esquerda(40);
  quad(frente, 8, 8, 30, 22, tom.escuro);
  hachura(face.direita(60), 6, 34, 6, 24, 3, "u", peso.detalhe, tom.forte);
  reflexo(frente, 36, 54, 25, tom.medio);
  traco(
    frente,
    [
      [40, 12],
      [44, 16],
      [52, 8],
    ],
    peso.painel,
  );
  cilindro([46, 20, 30], 7, 10, M.medio);
}
