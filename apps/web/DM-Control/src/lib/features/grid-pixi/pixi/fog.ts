import { Sprite, Texture } from 'pixi.js';
import { blockers, visibilityPolygon, type Grid } from '@dnf/core/grid';
import type { Point } from './tipos';

const MAX_SIDE = 2048;

/**
 * Fog e iluminação. Cada um é desenhado num `<canvas>` HTML (Canvas 2D: sobreposição e gradientes são mais simples
 * e firmes que máscaras) que o Pixi usa como fonte da textura de um `Sprite` (`Texture.from(canvas)`). A cada
 * redesenho o canvas muda e a textura é avisada (`source.update()`).
 * O mestre vê os dois esmaecidos; o jogador, por inteiro.
 */
export class FogLayer {
	readonly fog: Sprite;
	readonly shade: Sprite;
	private readonly fogCanvas = document.createElement('canvas');
	private readonly shadeCanvas = document.createElement('canvas');
	private readonly scale: number;

	constructor(
		private readonly map: { w: number; h: number },
		private readonly gm: boolean
	) {
		this.scale = Math.min(1, MAX_SIDE / Math.max(map.w, map.h));
		for (const canvas of [this.fogCanvas, this.shadeCanvas]) {
			canvas.width = Math.max(1, Math.round(map.w * this.scale));
			canvas.height = Math.max(1, Math.round(map.h * this.scale));
		}
		this.fog = sprite(this.fogCanvas, map);
		this.shade = sprite(this.shadeCanvas, map);
	}

	paint(scene: Grid.Scene) {
		const { fog, lighting } = scene;
		this.fog.visible = fog.enabled;
		this.shade.visible = lighting.enabled;
		this.fog.alpha = this.shade.alpha = this.gm ? 0.45 : 1;

		const feet = (ft: number) => (ft / scene.cell.feet) * scene.cell.size;
		const walls = lighting.enabled || fog.enabled ? blockers(scene.walls) : [];
		const viewers = scene.tokens.filter((t) => t.player);
		const lights = [
			...scene.lights.map((l) => ({ x: l.x, y: l.y, bright: l.bright, dim: l.dim })),
			...scene.tokens.flatMap((t) => (t.light ? [{ x: t.x, y: t.y, bright: t.light.bright, dim: t.light.dim }] : []))
		]
			.filter((s) => s.bright + s.dim > 0)
			.map((s) => ({ ...s, reach: feet(s.bright + s.dim), poly: visibilityPolygon([s.x, s.y], feet(s.bright + s.dim), walls) }));

		if (lighting.enabled) {
			const ctx = this.begin(this.shadeCanvas);
			ctx.fillStyle = `rgba(0,0,0,${1 - lighting.ambient})`;
			ctx.fillRect(0, 0, this.map.w, this.map.h);
			ctx.globalCompositeOperation = 'destination-out';
			for (const s of lights) clipped(ctx, s.poly, () => glow(ctx, s.x, s.y, feet(s.bright), s.reach));
			for (const t of viewers) {
				if (t.vision <= 0) continue;
				const range = feet(t.vision);
				clipped(ctx, visibilityPolygon([t.x, t.y], range, walls), () => glow(ctx, t.x, t.y, range * 0.8, range));
			}
			this.shade.texture.source.update();
		}

		if (fog.enabled) {
			const ctx = this.begin(this.fogCanvas);
			ctx.fillStyle = '#000';
			ctx.fillRect(0, 0, this.map.w, this.map.h);
			ctx.globalCompositeOperation = 'destination-out';
			for (const poly of fog.revealed) fillPoly(ctx, poly);
			if (lighting.enabled) {
				// Dinâmico: o jogador revela o que vê (linha de visão) e que está iluminado ou ao alcance da visão dele.
				for (const t of viewers) {
					const range = t.vision > 0 ? feet(t.vision) : 0;
					const far = Math.max(range, ...lights.map((s) => Math.hypot(s.x - t.x, s.y - t.y) + s.reach), 1);
					clipped(ctx, visibilityPolygon([t.x, t.y], far, walls), () => {
						if (range > 0) fillCircle(ctx, t.x, t.y, range);
						for (const s of lights) clipped(ctx, s.poly, () => fillCircle(ctx, s.x, s.y, s.reach));
					});
				}
			}
			ctx.globalCompositeOperation = 'source-over';
			for (const poly of fog.hidden) fillPoly(ctx, poly);
			this.fog.texture.source.update();
		}
	}

	/** Limpa o canvas e passa a desenhar em pixels do mapa (o canvas pode ser menor que o mapa). */
	private begin(canvas: HTMLCanvasElement) {
		const ctx = canvas.getContext('2d')!;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalCompositeOperation = 'source-over';
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
		return ctx;
	}
}

function sprite(canvas: HTMLCanvasElement, map: { w: number; h: number }) {
	const s = new Sprite(Texture.from(canvas));
	s.width = map.w;
	s.height = map.h;
	s.eventMode = 'none';
	return s;
}

function polyPath(ctx: CanvasRenderingContext2D, poly: readonly Point[]) {
	ctx.beginPath();
	poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
	ctx.closePath();
}

/** Desenha só dentro do polígono. */
function clipped(ctx: CanvasRenderingContext2D, poly: readonly Point[], draw: () => void) {
	ctx.save();
	polyPath(ctx, poly);
	ctx.clip();
	draw();
	ctx.restore();
}

function fillPoly(ctx: CanvasRenderingContext2D, poly: readonly Point[]) {
	polyPath(ctx, poly);
	ctx.fill();
}

function fillCircle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
	ctx.beginPath();
	ctx.arc(x, y, r, 0, Math.PI * 2);
	ctx.fill();
}

/** Luz cheia até `inner` e esmaecendo até `outer` (apaga a escuridão por baixo). */
function glow(ctx: CanvasRenderingContext2D, x: number, y: number, inner: number, outer: number) {
	const gradient = ctx.createRadialGradient(x, y, Math.min(inner, outer), x, y, Math.max(outer, 1));
	gradient.addColorStop(0, 'rgba(0,0,0,1)');
	gradient.addColorStop(1, 'rgba(0,0,0,0.15)');
	ctx.fillStyle = gradient;
	fillCircle(ctx, x, y, Math.max(outer, 1));
}
