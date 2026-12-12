import { Assets, Container, Graphics, Sprite, Text, type FederatedPointerEvent, type Texture } from 'pixi.js';
import type { Grid } from '@dnf/core/grid';
import { tokenRadius } from './acerto';
import type { Selection } from './tipos';

interface TokenOptions {
	gm: boolean;
	/** Caminho do NAS da imagem do token -> URL do navegador. */
	resolveUrl?: (path: string) => string;
	/** O mestre apertou o token (para arrastar). */
	onDown: (id: string, e: FederatedPointerEvent) => void;
}

/**
 * Camada dos tokens. Cada token tem um `Container` que só é refeito quando o que aparece muda (cor, nome, imagem,
 * tamanho, seleção…); mover só troca a posição.
 */
export class TokenLayer {
	readonly view = new Container();
	private readonly entries = new Map<string, { view: Container; sig: string }>();

	constructor(private readonly options: TokenOptions) {}

	paint(scene: Grid.Scene, selected: Selection | null) {
		const seen = new Set<string>();
		for (const token of scene.tokens) {
			if (token.hidden && !this.options.gm) continue;
			seen.add(token.id);
			const radius = tokenRadius(token, scene.cell);
			const isSelected = selected?.kind === 'token' && selected.id === token.id;
			const sig = [radius, token.color, token.name, token.hidden, token.image, isSelected, token.player].join('|');
			const entry = this.entries.get(token.id) ?? this.add(token.id);
			if (entry.sig !== sig) {
				entry.sig = sig;
				this.build(entry.view, token, radius, isSelected);
			}
			entry.view.position.set(token.x, token.y);
		}
		for (const [id, entry] of this.entries) {
			if (seen.has(id)) continue;
			entry.view.destroy({ children: true });
			this.entries.delete(id);
		}
	}

	private add(id: string) {
		const entry = { view: new Container(), sig: '' };
		entry.view.eventMode = this.options.gm ? 'static' : 'none';
		entry.view.cursor = 'grab';
		entry.view.on('pointerdown', (e: FederatedPointerEvent) => this.options.onDown(id, e));
		this.view.addChild(entry.view);
		this.entries.set(id, entry);
		return entry;
	}

	private build(view: Container, token: Grid.Token, radius: number, selected: boolean) {
		for (const child of view.removeChildren()) child.destroy();
		const border = selected ? '#f5c542' : token.player ? '#7ee787' : '#000000';
		const body = new Graphics();
		body.circle(0, 0, radius).fill({ color: token.color, alpha: token.hidden ? 0.45 : 1 });
		body.circle(0, 0, radius).stroke({ width: selected ? 4 : 2, color: border });
		view.addChild(body);
		if (token.image) this.addImage(view, this.options.resolveUrl?.(token.image) ?? token.image, radius);
		else view.addChild(initials(token.name, radius));
	}

	/** A imagem chega depois (carrega pela rede); recortada em círculo, entre o fundo e a borda. */
	private addImage(view: Container, url: string, radius: number) {
		Assets.load<Texture>(url).then(
			(texture) => {
				if (view.destroyed) return;
				const sprite = new Sprite(texture);
				sprite.anchor.set(0.5);
				sprite.width = sprite.height = radius * 2;
				const mask = new Graphics().circle(0, 0, radius).fill(0xffffff);
				view.addChildAt(mask, 1);
				view.addChildAt(sprite, 1);
				sprite.mask = mask;
			},
			() => {}
		);
	}
}

function initials(name: string, radius: number) {
	const text = new Text({
		text: name.slice(0, 2).toUpperCase(),
		style: { fill: '#ffffff', fontSize: Math.max(12, radius * 0.9), fontWeight: 'bold', stroke: { color: '#000', width: 3 } }
	});
	text.anchor.set(0.5);
	return text;
}
