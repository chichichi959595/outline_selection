/** A horizontal strip of the selection (one visual line), in editor-content coordinates. */
export interface Row {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

export type Shape = "rect" | "stair";

type Point = [number, number];

const EPS = 0.5;

/**
 * Adjust the measured rows to the chosen shape.
 *
 * - `stair`: every row stays as measured (each line ends where its text ends).
 * - `rect`: the first row starts at the selection start, the last row ends at the selection end,
 *   and everything in between is filled edge to edge.
 */
export function applyShape(rows: Row[], shape: Shape, fullRight: number): Row[] {
	if (shape === "stair" || rows.length === 0) return rows;
	const n = rows.length;
	const left = n > 1 ? Math.min(...rows.slice(1).map((r) => r.left)) : 0;
	return rows.map((r, i) => ({
		left: i === 0 ? r.left : left,
		right: i < n - 1 ? Math.max(fullRight, r.right) : r.right,
		top: r.top,
		bottom: r.bottom,
	}));
}

/**
 * Join consecutive rows that sit at the same height into one.
 * Document lines hidden in a fold are all measured at its "…" placeholder, on the line of the folded heading;
 * stacking them as separate rows would draw the outline through the text.
 */
export function mergeCoincidentRows(rows: Row[]): Row[] {
	const merged: Row[] = [];
	for (const row of rows) {
		const prev = merged[merged.length - 1];
		const overlap = prev ? Math.min(prev.bottom, row.bottom) - Math.max(prev.top, row.top) : 0;
		if (prev && overlap > Math.min(prev.bottom - prev.top, row.bottom - row.top) / 2) {
			prev.left = Math.min(prev.left, row.left);
			prev.right = Math.max(prev.right, row.right);
			prev.top = Math.min(prev.top, row.top);
			prev.bottom = Math.max(prev.bottom, row.bottom);
		} else {
			merged.push({ ...row });
		}
	}
	return merged;
}

/**
 * Split rows into groups that can share one outline.
 * Two neighbouring rows belong together only if they overlap horizontally;
 * otherwise they are separate boxes (the outline would otherwise cross itself).
 */
export function groupRows(rows: Row[]): Row[][] {
	const groups: Row[][] = [];
	let current: Row[] = [];
	for (const row of rows) {
		const prev = current[current.length - 1];
		if (prev && Math.min(prev.right, row.right) - Math.max(prev.left, row.left) <= 1) {
			groups.push(current);
			current = [];
		}
		current.push(row);
	}
	if (current.length) groups.push(current);
	return groups;
}

function dist(a: Point, b: Point): number {
	return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function toward(from: Point, to: Point, d: number): Point {
	const len = dist(from, to) || 1;
	return [from[0] + ((to[0] - from[0]) / len) * d, from[1] + ((to[1] - from[1]) / len) * d];
}

/** The outer corners of a stack of rows, clockwise, without duplicate or collinear points. */
function outline(rows: Row[]): Point[] {
	const r = rows.map((row) => ({ ...row }));
	// Close the gaps between neighbouring rows
	for (let i = 1; i < r.length; i++) {
		const mid = (r[i - 1].bottom + r[i].top) / 2;
		r[i - 1].bottom = mid;
		r[i].top = mid;
	}
	let pts: Point[] = [];
	for (const row of r) pts.push([row.right, row.top], [row.right, row.bottom]);
	for (let i = r.length - 1; i >= 0; i--) pts.push([r[i].left, r[i].bottom], [r[i].left, r[i].top]);

	const prevOf = (list: Point[], i: number) => list[(i + list.length - 1) % list.length];
	const nextOf = (list: Point[], i: number) => list[(i + 1) % list.length];

	pts = pts.filter((p, i) => {
		const q = prevOf(pts, i);
		return Math.abs(p[0] - q[0]) > EPS || Math.abs(p[1] - q[1]) > EPS;
	});
	pts = pts.filter((p, i) => {
		const a = prevOf(pts, i);
		const b = nextOf(pts, i);
		const sameX = Math.abs(a[0] - p[0]) < EPS && Math.abs(b[0] - p[0]) < EPS;
		const sameY = Math.abs(a[1] - p[1]) < EPS && Math.abs(b[1] - p[1]) < EPS;
		return !(sameX || sameY);
	});
	return pts;
}

/** SVG path of the outline of the given rows, with every corner rounded by up to `radius`. */
export function buildPath(rows: Row[], radius: number): string {
	if (rows.length === 0) return "";
	const pts = outline(rows);
	const n = pts.length;
	let d = "";
	for (let i = 0; i < n; i++) {
		const prev = pts[(i + n - 1) % n];
		const cur = pts[i];
		const next = pts[(i + 1) % n];
		// Never round more than half of an adjacent edge
		const rad = Math.min(radius, dist(prev, cur) / 2, dist(cur, next) / 2);
		const a = toward(cur, prev, rad);
		const b = toward(cur, next, rad);
		d += `${i === 0 ? "M" : "L"}${a[0]} ${a[1]}Q${cur[0]} ${cur[1]} ${b[0]} ${b[1]}`;
	}
	return d + "Z";
}

/** A rectangle as the browser reports it (`getClientRects`). */
export interface Box {
	left: number;
	right: number;
	top: number;
	bottom: number;
	width: number;
	height: number;
}

/**
 * Merge the loose rectangles of a DOM selection into one row per visual line.
 * Rectangles on the same line are joined when they touch or are less than `gap` apart,
 * so text in separate columns or table cells stays in separate rows.
 */
export function rectsToRows(rects: Box[], gap = 12): Row[] {
	const items: Row[] = rects
		.filter((r) => r.width > EPS && r.height > EPS)
		.map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom }))
		.sort((a, b) => a.top - b.top || a.left - b.left);
	const lines: Row[] = [];
	for (const r of items) {
		const line = lines.find((l) => {
			const overlap = Math.min(l.bottom, r.bottom) - Math.max(l.top, r.top);
			const minHeight = Math.min(l.bottom - l.top, r.bottom - r.top);
			return overlap > minHeight * 0.5 && r.left - l.right < gap && l.left - r.right < gap;
		});
		if (line) {
			line.left = Math.min(line.left, r.left);
			line.right = Math.max(line.right, r.right);
			line.top = Math.min(line.top, r.top);
			line.bottom = Math.max(line.bottom, r.bottom);
		} else {
			lines.push(r);
		}
	}
	return lines.sort((a, b) => a.top - b.top || a.left - b.left);
}
