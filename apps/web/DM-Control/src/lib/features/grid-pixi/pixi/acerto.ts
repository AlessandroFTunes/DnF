import { distanceToSegment, type Grid } from '@dnf/core/grid';
import type { Point, Selection } from './tipos';

/** Raio do token em pixels do mapa (o lado dele é `size` células). */
export const tokenRadius = (token: Grid.Token, cell: Grid.Scene['cell']) => (token.size * cell.size) / 2;

/** Ponto alinhado ao cruzamento mais próximo da grade. */
export function snapPoint(p: Point, cell: Grid.Scene['cell']): Point {
	const { size, offsetX, offsetY } = cell;
	return [offsetX + Math.round((p[0] - offsetX) / size) * size, offsetY + Math.round((p[1] - offsetY) / size) * size];
}

/** Centro do token alinhado à grade (token de tamanho par encosta nos cantos; ímpar, no meio da célula). */
export function snapToken(p: Point, tokenSize: number, cell: Grid.Scene['cell']): Point {
	const { size, offsetX, offsetY } = cell;
	const half = (tokenSize * size) / 2;
	return [
		offsetX + Math.round((p[0] - half - offsetX) / size) * size + half,
		offsetY + Math.round((p[1] - half - offsetY) / size) * size + half
	];
}

/**
 * O que está sob o ponto: token, luz, parede ou desenho, nessa ordem. `scale` é o zoom da câmera (a tolerância fica
 * igual na tela); `gm` decide se desenhos escondidos contam.
 */
export function hitTest(scene: Grid.Scene, p: Point, scale: number, gm: boolean): Selection | null {
	const tol = 10 / scale;
	for (const token of [...scene.tokens].reverse()) {
		if (Math.hypot(p[0] - token.x, p[1] - token.y) <= tokenRadius(token, scene.cell)) return { kind: 'token', id: token.id };
	}
	for (const light of scene.lights) {
		if (Math.hypot(p[0] - light.x, p[1] - light.y) <= 12 / scale + 4) return { kind: 'light', id: light.id };
	}
	for (const wall of scene.walls) {
		if (distanceToSegment(p, wall) <= tol) return { kind: 'wall', id: wall.id };
	}
	for (const d of [...scene.drawings].reverse()) {
		if (d.hidden && !gm) continue;
		if (hitsDrawing(p, d, tol)) return { kind: 'drawing', id: d.id };
	}
	return null;
}

/** Se o item selecionado ainda existe na cena. */
export function exists(scene: Grid.Scene, sel: Selection): boolean {
	const list = { token: scene.tokens, light: scene.lights, wall: scene.walls, drawing: scene.drawings }[sel.kind];
	return list.some((item) => item.id === sel.id);
}

/** Tira o item da cena. */
export function removeFrom(scene: Grid.Scene, sel: Selection) {
	if (sel.kind === 'token') scene.tokens = scene.tokens.filter((i) => i.id !== sel.id);
	else if (sel.kind === 'light') scene.lights = scene.lights.filter((i) => i.id !== sel.id);
	else if (sel.kind === 'wall') scene.walls = scene.walls.filter((i) => i.id !== sel.id);
	else scene.drawings = scene.drawings.filter((i) => i.id !== sel.id);
}

/** Tira pontos quase iguais do traço da caneta (menos JSON e desenho igual). */
export function simplify(points: Point[], min = 2): Point[] {
	const out: Point[] = [points[0]!];
	for (const p of points.slice(1)) {
		const last = out[out.length - 1]!;
		if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= min) out.push(p);
	}
	const end = points[points.length - 1]!;
	if (out[out.length - 1] !== end) out.push(end);
	return out.slice(0, 5000);
}

function hitsDrawing(p: Point, d: Grid.Drawing, tol: number): boolean {
	const reach = tol + d.width / 2;
	const first = d.points[0]!;
	const last = d.points[d.points.length - 1]!;
	switch (d.tool) {
		case 'pen':
		case 'line': {
			if (d.points.length === 1) return Math.hypot(p[0] - first[0], p[1] - first[1]) <= reach;
			for (let i = 1; i < d.points.length; i++) {
				if (distanceToSegment(p, { a: d.points[i - 1]!, b: d.points[i]! }) <= reach) return true;
			}
			return false;
		}
		case 'rect': {
			const [x1, x2] = [Math.min(first[0], last[0]), Math.max(first[0], last[0])];
			const [y1, y2] = [Math.min(first[1], last[1]), Math.max(first[1], last[1])];
			const edges: [Point, Point][] = [
				[[x1, y1], [x2, y1]],
				[[x2, y1], [x2, y2]],
				[[x2, y2], [x1, y2]],
				[[x1, y2], [x1, y1]]
			];
			return edges.some(([a, b]) => distanceToSegment(p, { a, b }) <= reach);
		}
		case 'ellipse': {
			const rx = Math.abs(last[0] - first[0]) / 2 || 1;
			const ry = Math.abs(last[1] - first[1]) / 2 || 1;
			const nx = (p[0] - (first[0] + last[0]) / 2) / rx;
			const ny = (p[1] - (first[1] + last[1]) / 2) / ry;
			return Math.abs(Math.hypot(nx, ny) - 1) * Math.min(rx, ry) <= reach;
		}
		case 'text': {
			const size = Math.max(16, d.width * 5);
			const width = (d.text?.length ?? 1) * size * 0.6;
			return p[0] >= first[0] && p[0] <= first[0] + width && p[1] >= first[1] && p[1] <= first[1] + size * 1.3;
		}
	}
}
