---
name: ilustracao
description: Desenhar ou refazer as ilustrações isométricas da landing do DM-Control (criaturas do "Em alta nas mesas", o dado do aviso de login) como SVG gerado por código. Use quando pedirem uma criatura nova, uma ilustração para a landing ou para trocar um emoji por desenho.
---

# Ilustração isométrica (DM-Control)

Cópia da skill `ilustracao` do erp (`~/projects/erp/.claude/skills/ilustracao/SKILL.md`): o estilo, os pesos,
os tons, a sombra em retícula e o processo são os mesmos; leia lá. O que muda aqui:

- **Saída:** `apps/web/DM-Control/src/lib/assets/criaturas/<nome>.svg`.
- **Duas camadas:** o SVG pinta a silhueta em `var(--papel)` e a tinta por cima em `var(--tinta)`, porque os
  cartões da landing são escuros e coloridos. Por isso ele entra inline (`import x from '#lib/assets/criaturas/x.svg?raw'`
  e `{@html x}`), e os ids levam o nome da cena. Quem usa define `--papel` (claro) e `--tinta` (escuro).
- **Tons escuros fora do corpo** (morcegos, por exemplo) somem no cartão escuro: use `tom.forte`.
- **`criatura.ts`:** peças comuns: `tubo` (membro, cauda, língua), `dentes`, `bola` (esfera com meia-lua de sombra),
  `mancha`/`naBola` (olhos e órbitas na face de uma esfera), `deFrente` (plano de pé virado para quem vê).
- **Render** sem `rsvg-convert` (usa o `magick`): `bun .claude/skills/ilustracao/render.ts <cena> --out <scratchpad>`.
  A folha mostra a cena sobre branco e no cartão (papel creme, tinta escura).

Nunca edite o SVG gerado: mude a cena e rode de novo.
