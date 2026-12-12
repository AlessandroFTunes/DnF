/**
 * Grid com PixiJS: o renderizador do mapa de combate, só no navegador do DM-Control. A feature `grid` (lista, editor
 * e visão do jogador) usa o `GridPixiCanvas` e controla o desenho pela instância `GridPixi` que ele entrega.
 */
export { default as GridPixiCanvas } from './Componentes/GridPixiCanvas.svelte';
export type { GridPixi } from './pixi/GridPixi';
export type { Selection, Tool } from './pixi/tipos';
