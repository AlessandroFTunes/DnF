import { Container, Graphics, Text } from 'pixi.js';
import type { Grid } from '@dnf/core/grid';
import type { Point, Selection, Tool } from './tipos';

/** Desenho das camadas vetoriais (Graphics): grade, desenhos, paredes/luzes e a prévia do traço. */

const SELECTED = '#f5c542';

export function paintGrid(g: Graphics, cell: Grid.Scene['cell'], map: { w: number; h: number }) {
	g.clear();
	if (!cell.show) return;
	const startX = ((cell.offsetX % cell.size) + cell.size) % cell.size;
	const startY = ((cell.offsetY % cell.size) + cell.size) % cell.size;
	for (let x = startX; x <= map.w; x += cell.size) g.moveTo(x, 0).lineTo(x, map.h);
	for (let y = startY; y <= map.h; y += cell.size) g.moveTo(0, y).lineTo(map.w, y);
	g.stroke({ width: 1, color: cell.color, alpha: 0.3 });
}

/** Desenhos do mestre; os escondidos só aparecem (esmaecidos) para ele. */
export function paintDrawings(layer: Container, drawings: Grid.Drawing[], gm: boolean) {
	for (const child of layer.removeChildren()) child.destroy();
	const g = new Graphics();
	layer.addChild(g);
	for (const d of drawings) {
		if (d.hidden && !gm) continue;
		const alpha = d.hidden ? 0.5 : 1;
		const [p, q] = [d.points[0]!, d.points[d.points.length - 1]!];
		const style = { width: d.width, color: d.color, alpha, cap: 'round', join: 'round' } as const;
		if (d.tool === 'pen') {
			g.moveTo(p[0], p[1]);
			for (const pt of d.points.slice(1)) g.lineTo(pt[0], pt[1]);
			if (d.points.length === 1) g.lineTo(p[0] + 0.01, p[1]);
			g.stroke(style);
		} else if (d.tool === 'line') {
			g.moveTo(p[0], p[1]).lineTo(q[0], q[1]).stroke(style);
		} else if (d.tool === 'rect') {
			g.rect(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])).stroke(style);
		} else if (d.tool === 'ellipse') {
			g.ellipse((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.abs(q[0] - p[0]) / 2, Math.abs(q[1] - p[1]) / 2).stroke(style);
		} else if (d.tool === 'text' && d.text) {
			const label = new Text({
				text: d.text,
				style: { fill: d.color, fontSize: Math.max(16, d.width * 5), fontWeight: 'bold', stroke: { color: '#000', width: 3 } }
			});
			label.position.set(p[0], p[1]);
			label.alpha = alpha;
			layer.addChild(label);
		}
	}
}

const wallColor = (wall: Grid.Wall) =>
	wall.kind === 'window' ? '#5cc8ff' : wall.kind === 'door' ? (wall.open ? '#6be675' : '#ffb347') : '#ff5c5c';

/** Paredes, portas, janelas e luzes: só o mestre vê. */
export function paintOverlay(g: Graphics, scene: Grid.Scene, selected: Selection | null) {
	g.clear();
	for (const wall of scene.walls) {
		const sel = selected?.kind === 'wall' && selected.id === wall.id;
		const color = wallColor(wall);
		g.moveTo(wall.a[0], wall.a[1]).lineTo(wall.b[0], wall.b[1]);
		g.stroke({ width: sel ? 6 : 3, color: sel ? SELECTED : color, alpha: wall.kind === 'door' && wall.open ? 0.5 : 1 });
		g.circle(wall.a[0], wall.a[1], 4).circle(wall.b[0], wall.b[1], 4).fill(color);
	}
	const pxPerFoot = scene.cell.size / scene.cell.feet;
	for (const light of scene.lights) {
		const sel = selected?.kind === 'light' && selected.id === light.id;
		g.circle(light.x, light.y, light.bright * pxPerFoot).fill({ color: light.color, alpha: 0.1 });
		g.circle(light.x, light.y, (light.bright + light.dim) * pxPerFoot).stroke({ width: 1, color: light.color, alpha: 0.5 });
		g.circle(light.x, light.y, 9).fill(light.color).stroke({ width: sel ? 4 : 2, color: sel ? SELECTED : '#000000' });
	}
}

const TOOL_COLORS: Partial<Record<Tool, string>> = {
	reveal: '#6be675',
	conceal: '#ff5c5c',
	wall: '#ff5c5c',
	door: '#ffb347',
	window: '#5cc8ff'
};

/** O traço enquanto o mestre arrasta (some ao soltar). */
export function paintPreview(g: Graphics, draft: { tool: Tool; points: Point[] }, pen: { color: string; width: number }) {
	const { tool, points } = draft;
	const [a, b] = [points[0]!, points[points.length - 1]!];
	const area = tool === 'reveal' || tool === 'conceal';
	const style = { width: area ? 2 : pen.width, color: TOOL_COLORS[tool] ?? pen.color, alpha: 0.9, cap: 'round', join: 'round' } as const;
	g.clear();
	if (tool === 'pen') {
		g.moveTo(a[0], a[1]);
		for (const p of points.slice(1)) g.lineTo(p[0], p[1]);
		g.stroke(style);
	} else if (tool === 'rect' || area) {
		g.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
		if (area) g.fill({ color: style.color, alpha: 0.2 });
		g.stroke(style);
	} else if (tool === 'ellipse') {
		g.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2).stroke(style);
	} else {
		g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke(style);
	}
}
