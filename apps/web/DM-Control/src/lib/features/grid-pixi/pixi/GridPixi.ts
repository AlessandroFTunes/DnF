import { Application, Assets, Container, Graphics, Sprite, type FederatedPointerEvent, type Texture } from 'pixi.js';
import type { Grid } from '@dnf/core/grid';
import { exists, hitTest, removeFrom, simplify, snapPoint, snapToken } from './acerto';
import { paintDrawings, paintGrid, paintOverlay, paintPreview } from './camadas';
import { FogLayer } from './fog';
import { TokenLayer } from './tokens';
import { newId, type Dirty, type GridPixiOptions, type Point, type Selection, type Tool } from './tipos';

const MIN_SCALE = 0.05;
const MAX_SCALE = 8;
const ALL: Dirty[] = ['grid', 'drawings', 'tokens', 'overlay', 'fog'];
const WALL_TOOLS: Tool[] = ['wall', 'door', 'window'];

/** Token ou luz sendo arrastado, com a distância do ponteiro ao centro dele. */
type Drag = { kind: 'token' | 'light'; id: string; dx: number; dy: number };

/**
 * Renderer da grid com PixiJS, só do DM-Control (roda no navegador). O Pixi cria um `<canvas>` HTML e o põe dentro
 * do `host`; a `Grid.Scene` (JSON) é desenhada nele e o que o mestre faz volta como `onChange(scene)`. Medidas em
 * pixels do mapa; a câmera (pan/zoom) é só do renderer.
 *
 * Camadas, de baixo para cima: mapa, grade, desenhos, tokens, escuridão (luz), fog e (só mestre) paredes e luzes.
 * A visão do jogador (`role: 'player'`) não mostra o que é `hidden` nem as paredes, e cobre fog e escuridão por
 * inteiro (o mestre vê tudo esmaecido). Cada mudança marca a camada e ela é redesenhada no próximo quadro.
 */
export class GridPixi {
	private scene: Grid.Scene;
	private tool: Tool = 'select';
	private pen = { color: '#ffffff', width: 4 };
	private snap = true;
	private selected: Selection | null = null;
	private destroyed = false;
	private dirty = new Set<Dirty>();
	private frame = 0;

	private readonly world = new Container();
	private readonly gridG = new Graphics();
	private readonly drawingsC = new Container();
	private readonly overlayG = new Graphics();
	private readonly previewG = new Graphics();
	private readonly tokens: TokenLayer;
	private readonly fog: FogLayer;

	private pan: { startX: number; startY: number; posX: number; posY: number } | null = null;
	private drag: Drag | null = null;
	private draft: { tool: Tool; points: Point[] } | null = null;
	private erasing = false;

	private constructor(
		private readonly app: Application,
		private readonly options: GridPixiOptions,
		private readonly map: { w: number; h: number },
		mapTexture: Texture
	) {
		this.scene = options.scene;
		const mapSprite = new Sprite(mapTexture);
		mapSprite.width = map.w;
		mapSprite.height = map.h;

		this.tokens = new TokenLayer({ gm: this.isGM, resolveUrl: options.resolveUrl, onDown: this.onTokenDown });
		this.fog = new FogLayer(map, this.isGM);
		this.world.addChild(mapSprite, this.gridG, this.drawingsC, this.tokens.view, this.fog.shade, this.fog.fog, this.overlayG, this.previewG);
		for (const layer of [this.overlayG, this.previewG, this.drawingsC]) layer.eventMode = 'none';
		app.stage.addChild(this.world);

		app.stage.eventMode = 'static';
		app.stage.hitArea = app.screen;
		app.stage.on('pointerdown', this.onDown);
		app.stage.on('pointermove', this.onMove);
		app.stage.on('pointerup', this.onUp);
		app.stage.on('pointerupoutside', this.onUp);
		app.canvas.addEventListener('wheel', this.onWheel, { passive: false });
		app.canvas.addEventListener('contextmenu', this.onContextMenu);

		this.fit();
		this.touch(...ALL);
	}

	/** Cria o app Pixi, põe o `<canvas>` no `host` e carrega a imagem do mapa. */
	static async create(options: GridPixiOptions): Promise<GridPixi> {
		const app = new Application();
		await app.init({
			resizeTo: options.host,
			background: '#0b0b10',
			antialias: true,
			autoDensity: true,
			resolution: window.devicePixelRatio || 1
		});
		options.host.appendChild(app.canvas);
		try {
			const texture = await Assets.load<Texture>(options.mapUrl);
			return new GridPixi(app, options, { w: texture.width, h: texture.height }, texture);
		} catch (error) {
			app.destroy(true, { children: true });
			throw error;
		}
	}

	//---------------------------------------------------------------------------------
	// API pública

	/** Troca a cena inteira (mestre sincronizando a visão do jogador, ou grade recalibrada). */
	// fallow-ignore-next-line unused-class-member -- usado pela instância do import dinâmico (GridPixiCanvas)
	setScene(scene: Grid.Scene) {
		this.scene = scene;
		if (this.selected && !exists(scene, this.selected)) this.select(null);
		this.touch(...ALL);
	}

	setTool(tool: Tool) {
		this.tool = tool;
		this.draft = null;
		this.previewG.clear();
		this.app.canvas.style.cursor = tool === 'select' ? 'default' : 'crosshair';
	}

	setStyle(style: { color?: string; width?: number }) {
		if (style.color) this.pen.color = style.color;
		if (style.width) this.pen.width = style.width;
	}

	setSnap(snap: boolean) {
		this.snap = snap;
	}

	select(selection: Selection | null) {
		this.selected = selection;
		this.options.onSelect?.(selection);
		this.touch('tokens', 'overlay');
	}

	/** Altera a cena por fora (calibrar grade, ligar fog/luz…) e redesenha tudo. */
	edit(mutate: (scene: Grid.Scene) => void) {
		mutate(this.scene);
		this.changed(...ALL);
	}

	updateToken(id: string, patch: Partial<Omit<Grid.Token, 'id'>>) {
		const token = this.scene.tokens.find((t) => t.id === id);
		if (!token) return;
		Object.assign(token, patch);
		this.changed('tokens', 'fog');
	}

	updateLight(id: string, patch: Partial<Omit<Grid.Light, 'id'>>) {
		const light = this.scene.lights.find((l) => l.id === id);
		if (!light) return;
		Object.assign(light, patch);
		this.changed('overlay', 'fog');
	}

	removeSelected() {
		if (!this.selected) return;
		this.remove(this.selected);
		this.select(null);
	}

	/** Apaga as áreas reveladas/escondidas à mão e volta o fog ao começo. */
	resetFog() {
		this.scene.fog.revealed = [];
		this.scene.fog.hidden = [];
		this.changed('fog');
	}

	/** Revela o mapa inteiro. */
	revealAll() {
		const { w, h } = this.map;
		this.scene.fog.revealed = [
			[
				[0, 0],
				[w, 0],
				[w, h],
				[0, h]
			]
		];
		this.scene.fog.hidden = [];
		this.changed('fog');
	}

	/** Enquadra o mapa inteiro na tela. */
	fit() {
		const { w, h } = this.map;
		const { width, height } = this.app.screen;
		const scale = Math.min(width / w, height / h) * 0.95;
		this.world.scale.set(scale);
		this.world.position.set((width - w * scale) / 2, (height - h * scale) / 2);
	}

	// fallow-ignore-next-line unused-class-member -- usado pela instância do import dinâmico (GridEditorCorpo)
	zoomBy(factor: number) {
		const { width, height } = this.app.screen;
		this.zoomAt(factor, width / 2, height / 2);
	}

	destroy() {
		if (this.destroyed) return;
		this.destroyed = true;
		cancelAnimationFrame(this.frame);
		this.app.canvas.removeEventListener('wheel', this.onWheel);
		this.app.canvas.removeEventListener('contextmenu', this.onContextMenu);
		this.app.destroy(true, { children: true });
	}

	//---------------------------------------------------------------------------------
	// Desenho

	private get isGM() {
		return this.options.role === 'gm';
	}

	/** Marca as camadas para redesenhar no próximo quadro (várias mudanças no mesmo quadro desenham uma vez). */
	private touch(...parts: Dirty[]) {
		for (const part of parts) this.dirty.add(part);
		if (this.frame || this.destroyed) return;
		this.frame = requestAnimationFrame(() => {
			this.frame = 0;
			this.paint();
		});
	}

	/** Marca para redesenhar e avisa quem usa que a cena mudou. */
	private changed(...parts: Dirty[]) {
		this.touch(...parts);
		this.options.onChange?.(this.scene);
	}

	private paint() {
		if (this.destroyed) return;
		const dirty = this.dirty;
		this.dirty = new Set();
		if (dirty.has('grid')) paintGrid(this.gridG, this.scene.cell, this.map);
		if (dirty.has('drawings')) paintDrawings(this.drawingsC, this.scene.drawings, this.isGM);
		if (dirty.has('tokens')) this.tokens.paint(this.scene, this.selected);
		if (dirty.has('overlay')) {
			if (this.isGM) paintOverlay(this.overlayG, this.scene, this.selected);
			else this.overlayG.clear();
		}
		if (dirty.has('fog')) this.fog.paint(this.scene);
	}

	//---------------------------------------------------------------------------------
	// Mouse

	private local(e: FederatedPointerEvent): Point {
		const p = this.world.toLocal(e.global);
		return [p.x, p.y];
	}

	private snapped(p: Point): Point {
		return this.snap ? snapPoint(p, this.scene.cell) : p;
	}

	private snappedToken(p: Point, size: number): Point {
		return this.snap ? snapToken(p, size, this.scene.cell) : p;
	}

	private hit(p: Point) {
		return hitTest(this.scene, p, this.world.scale.x, this.isGM);
	}

	private onTokenDown = (id: string, e: FederatedPointerEvent) => {
		if (!this.isGM || this.tool !== 'select' || e.button !== 0) return;
		e.stopPropagation();
		const token = this.scene.tokens.find((t) => t.id === id);
		if (!token) return;
		const p = this.local(e);
		this.drag = { kind: 'token', id, dx: token.x - p[0], dy: token.y - p[1] };
		this.select({ kind: 'token', id });
	};

	private onDown = async (e: FederatedPointerEvent) => {
		const p = this.local(e);
		// Botão do meio/direito, ou a visão do jogador: só move a câmera.
		if (e.button === 1 || e.button === 2 || !this.isGM) return this.startPan(e);
		if (e.button !== 0) return;

		switch (this.tool) {
			case 'select':
				return this.selectAt(p, e);
			case 'eraser':
				this.erasing = true;
				return this.eraseAt(p);
			case 'token':
				return this.addToken(p);
			case 'light':
				return this.addLight(p);
			case 'text':
				return this.addText(p);
			default: {
				const start = WALL_TOOLS.includes(this.tool) ? this.snapped(p) : p;
				this.draft = { tool: this.tool, points: [start, start] };
			}
		}
	};

	/** Seleciona o que está sob o ponto (e começa a arrastar a luz, ou abre/fecha a porta); no vazio, move a câmera. */
	private selectAt(p: Point, e: FederatedPointerEvent) {
		const hit = this.hit(p);
		if (!hit) {
			this.select(null);
			return this.startPan(e);
		}
		this.select(hit);
		if (hit.kind === 'light') {
			const light = this.scene.lights.find((l) => l.id === hit.id)!;
			this.drag = { kind: 'light', id: hit.id, dx: light.x - p[0], dy: light.y - p[1] };
		} else if (hit.kind === 'wall') {
			const wall = this.scene.walls.find((w) => w.id === hit.id);
			if (wall?.kind !== 'door') return;
			wall.open = !wall.open;
			this.changed('overlay', 'fog');
		}
	}

	private addToken(p: Point) {
		const [x, y] = this.snappedToken(p, 1);
		const token: Grid.Token = {
			id: newId(),
			name: `Token ${this.scene.tokens.length + 1}`,
			x,
			y,
			size: 1,
			color: this.pen.color === '#ffffff' ? '#d94f4f' : this.pen.color,
			image: null,
			hidden: false,
			player: false,
			vision: 0,
			light: null
		};
		this.scene.tokens.push(token);
		this.changed('tokens', 'fog');
		this.select({ kind: 'token', id: token.id });
	}

	private addLight(p: Point) {
		const light: Grid.Light = { id: newId(), x: p[0], y: p[1], bright: 20, dim: 20, color: '#ffd9a0' };
		this.scene.lights.push(light);
		this.changed('overlay', 'fog');
		this.select({ kind: 'light', id: light.id });
	}

	private async addText(p: Point) {
		const text = ((await (this.options.askText?.() ?? window.prompt('Texto'))) ?? '').trim();
		if (!text) return;
		this.scene.drawings.push({ id: newId(), tool: 'text', points: [p], color: this.pen.color, width: this.pen.width, text, hidden: false });
		this.changed('drawings');
	}

	private startPan(e: FederatedPointerEvent) {
		this.pan = { startX: e.global.x, startY: e.global.y, posX: this.world.x, posY: this.world.y };
	}

	private onMove = (e: FederatedPointerEvent) => {
		if (this.pan) {
			this.world.position.set(this.pan.posX + e.global.x - this.pan.startX, this.pan.posY + e.global.y - this.pan.startY);
			return;
		}
		const p = this.local(e);
		if (this.drag) return this.dragTo(this.drag, p);
		if (this.erasing) return this.eraseAt(p);
		const draft = this.draft;
		if (!draft) return;
		const current = WALL_TOOLS.includes(draft.tool) ? this.snapped(p) : p;
		if (draft.tool === 'pen') draft.points.push(current);
		else draft.points[1] = current;
		paintPreview(this.previewG, draft, this.pen);
	};

	private dragTo(drag: Drag, p: Point) {
		const target: Point = [p[0] + drag.dx, p[1] + drag.dy];
		if (drag.kind === 'token') {
			const token = this.scene.tokens.find((t) => t.id === drag.id);
			if (!token) return;
			[token.x, token.y] = this.snappedToken(target, token.size);
			this.touch('tokens', 'fog');
		} else {
			const light = this.scene.lights.find((l) => l.id === drag.id);
			if (!light) return;
			[light.x, light.y] = target;
			this.touch('overlay', 'fog');
		}
	}

	private onUp = () => {
		if (this.pan) {
			this.pan = null;
		} else if (this.drag) {
			this.drag = null;
			this.options.onChange?.(this.scene);
		} else if (this.erasing) {
			this.erasing = false;
		} else if (this.draft) {
			const draft = this.draft;
			this.draft = null;
			this.previewG.clear();
			this.finish(draft);
		}
	};

	/** O mestre soltou o botão: o traço vira parede, área de fog ou desenho (traço curto demais é ignorado). */
	private finish({ tool, points }: { tool: Tool; points: Point[] }) {
		const a = points[0]!;
		const b = points[points.length - 1]!;
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]) > 4;
		if (tool !== 'pen' && !long) return;
		if (tool === 'wall' || tool === 'door' || tool === 'window') {
			this.scene.walls.push({ id: newId(), a, b, kind: tool, open: false });
			this.changed('overlay', 'fog');
		} else if (tool === 'reveal' || tool === 'conceal') {
			const { fog } = this.scene;
			(tool === 'reveal' ? fog.revealed : fog.hidden).push([a, [b[0], a[1]], b, [a[0], b[1]]]);
			fog.enabled = true;
			this.changed('fog');
		} else if (tool === 'pen' || tool === 'line' || tool === 'rect' || tool === 'ellipse') {
			const drawn = tool === 'pen' ? simplify(points) : [a, b];
			this.scene.drawings.push({ id: newId(), tool, points: drawn, color: this.pen.color, width: this.pen.width, hidden: false });
			this.changed('drawings');
		}
	}

	private onWheel = (e: WheelEvent) => {
		e.preventDefault();
		const rect = this.app.canvas.getBoundingClientRect();
		this.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
	};

	private onContextMenu = (e: Event) => e.preventDefault();

	private zoomAt(factor: number, x: number, y: number) {
		const old = this.world.scale.x;
		const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, old * factor));
		const ratio = next / old;
		this.world.position.set(x - (x - this.world.x) * ratio, y - (y - this.world.y) * ratio);
		this.world.scale.set(next);
	}

	//---------------------------------------------------------------------------------
	// Remoção

	private remove(sel: Selection) {
		removeFrom(this.scene, sel);
		this.changed('tokens', 'overlay', 'drawings', 'fog');
	}

	private eraseAt(p: Point) {
		const hit = this.hit(p);
		if (hit) this.remove(hit);
	}
}
