/** A stretch of the document, as character offsets (both ends inclusive of the block's own lines). */
export interface Span {
	from: number;
	to: number;
}

interface LineInfo {
	from: number;
	to: number;
	text: string;
}

const FENCE = /^[\s>]*(`{3,}|~{3,})\s*([\w-]*)/;

/** The fenced code blocks of the given language, from the opening fence line to the closing one. */
export function findFencedBlocks(lines: Iterable<LineInfo>, language: string): Span[] {
	const blocks: Span[] = [];
	let open: { char: string; size: number; from: number; match: boolean } | null = null;
	let last = 0;
	for (const line of lines) {
		last = line.to;
		const m = FENCE.exec(line.text);
		if (!open) {
			if (m) open = { char: m[1][0], size: m[1].length, from: line.from, match: m[2].toLowerCase() === language };
		} else if (m && m[1][0] === open.char && m[1].length >= open.size && !m[2] && /^[\s>]*[`~]+\s*$/.test(line.text)) {
			if (open.match) blocks.push({ from: open.from, to: line.to });
			open = null;
		}
	}
	// An unclosed fence runs to the end of the document
	if (open?.match) blocks.push({ from: open.from, to: last });
	return blocks;
}

/**
 * Treat such blocks (a rendered diagram, for instance) as all or nothing.
 * A selection that runs only partly into a block is cut back to the edge of the block;
 * one that covers the whole block keeps it, and one entirely inside the block (editing its source) is left alone.
 * Returns null when nothing is left.
 */
export function clampOutsideBlocks(from: number, to: number, blocks: Span[]): Span | null {
	let s = from;
	let e = to;
	for (const b of blocks) {
		if (b.to < s || b.from > e) continue;
		const covers = s <= b.from && e >= b.to;
		const inside = s >= b.from && e <= b.to;
		if (covers || inside) continue;
		if (s < b.from) e = b.from - 1;
		else s = b.to + 1;
		if (e < s) return null;
	}
	return { from: s, to: e };
}
