import {
  caixa,
  cilindro,
  face,
  hachura,
  M,
  peso,
  placa,
  rect,
  sombra,
  tom,
  type P3,
} from "../iso.ts";
import { bola, dentes, mancha, naBola } from "../criatura.ts";

// Lich: o crânio coroado sobre os grimórios. A coroa é o acento; as órbitas, o escuro.
function livro(o: P3, s: P3) {
  const capa = 1.6;
  caixa(o, [s[0], s[1], capa], M.escuro, peso.painel);
  caixa([o[0] + 1.5, o[1], o[2] + capa], [s[0] - 3, s[1] - 1.5, s[2] - capa * 2], M.palido, peso.painel);
  hachura(face.direita(o[0] + s[0] - 1.5), o[1] + 1, o[1] + s[1] - 2.5, o[2] + capa, o[2] + s[2] - capa, 1.6, "u", peso.detalhe, tom.forte);
  hachura(face.esquerda(o[1] + s[1] - 1.5), o[0] + 2.5, o[0] + s[0] - 2.5, o[2] + capa, o[2] + s[2] - capa, 1.6, "u", peso.detalhe, tom.forte);
  caixa([o[0], o[1], o[2] + s[2] - capa], [s[0], s[1], capa], M.escuro, peso.painel);
}

function coroa(c: P3, r: number) {
  const z = c[2] + r * 0.62;
  const raio = r * 0.66;
  const pontas = (frente: boolean) => {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.15;
      const ve = Math.cos(a) + Math.sin(a) > 0;
      if (ve !== frente) continue;
      const p = (da: number, alto: number): P3 => [
        c[0] + Math.cos(a + da) * raio,
        c[1] + Math.sin(a + da) * raio,
        z + 7 + alto,
      ];
      placa([p(-0.26, 0), p(0, i % 2 ? 7 : 11), p(0.26, 0)], frente ? tom.palido : tom.medio, {
        contorno: peso.painel,
      });
    }
  };
  pontas(false);
  cilindro([c[0], c[1], z], raio, 7, { topo: tom.forte, esquerda: tom.palido, direita: tom.medio }, peso.painel);
  pontas(true);
  // pedra da coroa, na frente
  mancha([c[0], c[1], z + 3.5], raio * 0.9, 0, 0, 0.16, tom.escuro, peso.detalhe);
}

export default function cena() {
  sombra(rect(-26, -20, 30, 22), 20);
  livro([-26, -20, 0], [56, 42, 11]);
  livro([-20, -14, 11], [44, 32, 9]);
  const c: P3 = [2, 2, 20 + 22];
  // mandíbula: um bloco estreito sob o crânio
  caixa([c[0] - 8, c[1] - 6, 20], [16, 15, 10], M.leve, peso.painel);
  dentes(face.esquerda(c[1] + 9), c[0] - 7, c[0] + 7, 30, -5, 3.5);
  bola(c, 20, tom.papel, tom.palido);
  // órbitas, nariz e dentes de cima
  mancha(c, 20, -0.33, -0.02, 0.21, tom.escuro, peso.painel, 1.1);
  mancha(c, 20, 0.33, -0.02, 0.21, tom.escuro, peso.painel, 1.1);
  mancha(c, 20, -0.33, -0.02, 0.06, tom.papel, 0);
  mancha(c, 20, 0.33, -0.02, 0.06, tom.papel, 0);
  placa(
    [naBola(c, 20, -0.07, -0.3), naBola(c, 20, 0, -0.18), naBola(c, 20, 0.07, -0.3)],
    tom.escuro,
    { contorno: peso.detalhe },
  );
  dentes((u, w) => naBola(c, 20, -0.4 + u, -0.55 + w), 0, 0.8, 0, -0.18, 0.16);
  coroa(c, 20);
}
