import type { Grid, Point } from '@dnf/core/grid';

export type { Point };

/** Ferramentas do mestre no canvas. */
export type Tool =
	| 'select'
	| 'pen'
	| 'line'
	| 'rect'
	| 'ellipse'
	| 'text'
	| 'wall'
	| 'door'
	| 'window'
	| 'light'
	| 'token'
	| 'eraser'
	| 'reveal'
	| 'conceal';

export type Selection = { kind: 'token' | 'light' | 'wall' | 'drawing'; id: string };

export interface GridPixiOptions {
	/** Elemento HTML que recebe o `<canvas>` do Pixi (ele se redimensiona junto). */
	host: HTMLElement;
	role: 'gm' | 'player';
	mapUrl: string;
	scene: Grid.Scene;
	/** Caminho do NAS (token com imagem) -> URL do navegador. */
	resolveUrl?: (path: string) => string;
	onChange?: (scene: Grid.Scene) => void;
	onSelect?: (selection: Selection | null) => void;
	/** Pergunta o texto da ferramenta "texto"; padrão `window.prompt`. */
	askText?: () => string | null | Promise<string | null>;
}

/** Partes da cena que precisam ser redesenhadas no próximo quadro. */
export type Dirty = 'grid' | 'drawings' | 'tokens' | 'overlay' | 'fog';

export const newId = () => crypto.randomUUID().slice(0, 8);
