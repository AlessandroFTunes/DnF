import {
  cilindro,
  gray,
  P,
  put,
  esfera,
  face,
  linha,
  M,
  peso,
  placa,
  quad,
  rect,
  reflexo,
  sombra,
  tom,
  type P3,
} from "../iso.ts";
import { bola, mancha, tubo } from "../criatura.ts";

// Cubo gelatinoso: o cubo de vidro com o que ele engoliu dentro (crânio, espada, moedas) e bolhas subindo.
const S = 60;

function fundo() {
  // paredes de trás vistas por dentro: chão, parede x = 0 e parede y = 0
  quad(face.topo(0), 0, 0, S, S, tom.palido, peso.painel);
  quad(face.direita(0), 0, 0, S, S, tom.palido, peso.painel);
  quad(face.esquerda(0), 0, 0, S, S, tom.medio, peso.painel);
}

function engolidos() {
  // moedas no fundo
  cilindro([16, 40, 0], 4.5, 1.6, M.medio, peso.painel);
  cilindro([22, 46, 0], 4.5, 1.6, M.medio, peso.painel);
  cilindro([22, 46, 1.6], 4.5, 1.6, M.medio, peso.painel);
  // espada atravessada, a lâmina subindo
  const cabo: P3 = [44, 16, 8];
  const ponta: P3 = [18, 8, 54];
  tubo([cabo, ponta], 4.5, tom.papel);
  linha([cabo, ponta], peso.detalhe, tom.medio);
  linha(
    [
      [38, 22, 15],
      [50, 10, 11],
    ],
    4.5,
    tom.tinta,
  );
  tubo([[46.5, 15.5, 4], [43, 17, 13]], 2.6, tom.forte);
  // crânio meio afundado
  const c: P3 = [32, 34, 17];
  bola(c, 14, tom.papel, tom.palido);
  mancha(c, 14, -0.34, 0.06, 0.24, tom.escuro, 0);
  mancha(c, 14, 0.34, 0.06, 0.24, tom.escuro, 0);
  mancha(c, 14, 0, -0.3, 0.09, tom.escuro, 0);
  for (const a of [-0.3, -0.1, 0.1, 0.3]) mancha(c, 14, a, -0.62, 0.07, tom.escuro, 0, 0.8);
  // bolhas subindo
  esfera([14, 22, 36], 2.4, tom.papel, false, peso.detalhe);
  esfera([18, 18, 46], 1.6, tom.papel, false, peso.detalhe);
  esfera([46, 40, 40], 3, tom.papel, false, peso.detalhe);
  esfera([42, 44, 52], 1.8, tom.papel, false, peso.detalhe);
}

function vidro() {
  const topo = face.topo(S);
  const frente = face.esquerda(S);
  const lado = face.direita(S);
  // a frente do cubo: um véu de gelatina por cima do que tem dentro, e o contorno
  for (const ps of [
    [[0, S, 0], [S, S, 0], [S, S, S], [0, S, S]],
    [[S, 0, 0], [S, S, 0], [S, S, S], [S, 0, S]],
  ] as P3[][])
    put(`<path d="M${ps.map((p) => P(p).map((n) => n.toFixed(1)).join(" ")).join("L")}Z" fill="${gray(tom.medio)}" fill-opacity=".3"/>`);
  placa([[0, S, 0], [S, S, 0], [S, S, S], [0, S, S]], 0, { vidro: true });
  placa([[S, 0, 0], [S, S, 0], [S, S, S], [S, 0, S]], 0, { vidro: true });
  placa([[0, 0, S], [S, 0, S], [S, S, S], [0, S, S]], 0, { vidro: true });
  reflexo(frente, 6, 30, S - 6, tom.papel);
  reflexo(lado, 8, 26, S - 6, tom.papel);
  reflexo(topo, 10, 34, 8, tom.papel);
}

export default function cena() {
  sombra(rect(0, 0, S, S), S);
  fundo();
  engolidos();
  vidro();
}
