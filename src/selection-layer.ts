import { EditorSelection, Extension, Facet, StateEffect, Text } from "@codemirror/state";
import { BlockType, EditorView, layer, LayerMarker, ViewPlugin } from "@codemirror/view";
import { clampOutsideBlocks, findFencedBlocks, Span } from "./blocks";
import { applyShape, buildPath, groupRows, mergeCoincidentRows, Row, Shape } from "./geometry";

export interface LayerOptions {
	shape: Shape;
	radius: number;
}

export const DEFAULT_LAYER_OPTIONS: LayerOptions = { shape: "rect", radius: 4 };

/** The plugin settings the editor needs; changing them redraws the outline. */
export const layerOptions = Facet.define<LayerOptions, LayerOptions>({
	combine: (values) => values[values.length - 1] ?? DEFAULT_LAYER_OPTIONS,
});

/**
 * Live Preview shows and hides markdown symbols a moment after the selection changes,
 * which moves the text. This effect asks the layer to measure again once the layout has settled.
 */
const remeasure = StateEffect.define<null>();

const remeasureAfterLayout = ViewPlugin.fromClass(
	class {
		private frame = 0;

		constructor(private readonly view: EditorView) {}

		private get win(): Window {
			return this.view.dom.win;
		}

		update(update: { selectionSet: boolean; docChanged: boolean }): void {
			if (!update.selectionSet && !update.docChanged) return;
			this.win.cancelAnimationFrame(this.frame);
			this.frame = this.win.requestAnimationFrame(() => {
				this.frame = this.win.requestAnimationFrame(() => this.view.dispatch({ effects: remeasure.of(null) }));
			});
		}

		destroy(): void {
			this.win.cancelAnimationFrame(this.frame);
		}
	},
);

class OutlineMarker implements LayerMarker {
	constructor(private readonly path: string) {}

	eq(other: OutlineMarker): boolean {
		return this.path === other.path;
	}

	draw(): HTMLElement {
		const wrapper = createDiv({ cls: "outline-selection-box" });
		const svg = wrapper.createSvg("svg", { cls: "outline-selection-svg" });
		svg.createSvg("path", { attr: { d: this.path } });
		return wrapper;
	}

	update(dom: HTMLElement, prev: OutlineMarker): boolean {
		if (prev.path !== this.path) dom.querySelector("path")?.setAttribute("d", this.path);
		return true;
	}
}

/** Rendered diagrams are all or nothing: the outline never covers part of one (see clampOutsideBlocks). */
const mermaidCache = new WeakMap<Text, Span[]>();

function mermaidBlocks(doc: Text): Span[] {
	let blocks = mermaidCache.get(doc);
	if (!blocks) {
		function* lines() {
			for (let i = 1; i <= doc.lines; i++) {
				const line = doc.line(i);
				yield { from: line.from, to: line.to, text: line.text };
			}
		}
		blocks = findFencedBlocks(lines(), "mermaid");
		mermaidCache.set(doc, blocks);
	}
	return blocks;
}

/** Measure the selection one visual line at a time, in coordinates relative to the scroller's content. */
function measureRows(view: EditorView, from: number, to: number): Row[] {
	const doc = view.state.doc;
	const scroller = view.scrollDOM.getBoundingClientRect();
	const originX = scroller.left - view.scrollDOM.scrollLeft;
	const originY = scroller.top - view.scrollDOM.scrollTop;
	const rows: Row[] = [];

	// Lines outside the rendered viewport cannot be measured
	const rangeFrom = Math.max(from, view.viewport.from);
	const rangeTo = Math.min(to, view.viewport.to);

	for (let pos = rangeFrom; pos <= rangeTo; ) {
		// A block drawn in place of its lines (a table, for instance) counts as one tall row. Its text positions
		// say nothing about its size: gogoga Table reports a single line at the edge of the table for all of them.
		// A selection that stays within the block is measured by position, as it does not cover the block.
		const block = view.lineBlockAt(pos);
		if (block.type === BlockType.WidgetRange && (from < block.from || to > block.to || (from === block.from && to === block.to))) {
			// A selection that stops right before the block has not touched it
			if (block.height >= 1 && to > block.from) {
				const top = view.documentTop + block.top - originY;
				rows.push({ left: contentLeft(view), right: contentRight(view), top, bottom: top + block.height });
			}
			pos = block.to + 1;
			continue;
		}
		const line = doc.lineAt(pos);
		let start = pos;
		for (;;) {
			const visualEnd = view.moveToLineBoundary(EditorSelection.cursor(start, 1), true).head;
			const end = Math.min(visualEnd, rangeTo, line.to);
			const startCoords = view.coordsAtPos(start, 1);
			const endCoords = end > start ? view.coordsAtPos(end, -1) : startCoords;
			// A selection that stops at the very start of a line has not touched that line
			const untouched = end === start && start === rangeTo && start === line.from && rangeTo > rangeFrom;
			// A line Live Preview hides (a comment, for instance) has no height, so it has nothing to outline
			const hidden = !!startCoords && startCoords.bottom - startCoords.top < 1;
			if (startCoords && endCoords && !untouched && !hidden) {
				const centre = (startCoords.top + startCoords.bottom) / 2 - originY;
				const height = Math.max(view.defaultLineHeight, startCoords.bottom - startCoords.top);
				const left = startCoords.left - originX;
				rows.push({
					left,
					right: end > start ? Math.max(endCoords.right - originX, left + 1) : left,
					top: centre - height / 2,
					bottom: centre + height / 2,
				});
			}
			if (visualEnd >= line.to || visualEnd >= rangeTo || visualEnd <= start) break;
			start = visualEnd;
		}
		pos = line.to + 1;
	}
	// An empty stretch (a blank line) still gets a small mark, unless it is hidden in a fold and merged away
	return mergeCoincidentRows(rows).map((r) => (r.right === r.left ? { ...r, right: r.left + 6 } : r));
}

function contentLeft(view: EditorView): number {
	const scroller = view.scrollDOM.getBoundingClientRect();
	const content = view.contentDOM.getBoundingClientRect();
	const padding = parseFloat(getComputedStyle(view.contentDOM).paddingLeft) || 0;
	return content.left + padding - (scroller.left - view.scrollDOM.scrollLeft);
}

function contentRight(view: EditorView): number {
	const scroller = view.scrollDOM.getBoundingClientRect();
	const content = view.contentDOM.getBoundingClientRect();
	const padding = parseFloat(getComputedStyle(view.contentDOM).paddingRight) || 0;
	return content.right - padding - (scroller.left - view.scrollDOM.scrollLeft);
}

const outlineLayer = layer({
	// Above the content, so opaque widgets (a table header, a code block) do not hide the fill
	above: true,
	class: "outline-selection-layer",
	update(update) {
		return (
			update.docChanged ||
			update.selectionSet ||
			update.viewportChanged ||
			update.geometryChanged ||
			update.startState.facet(layerOptions) !== update.state.facet(layerOptions) ||
			update.transactions.some((tr) => tr.effects.some((e) => e.is(remeasure)))
		);
	},
	markers(view) {
		const { shape, radius } = view.state.facet(layerOptions);
		const markers: OutlineMarker[] = [];
		for (const range of view.state.selection.ranges) {
			if (range.empty) continue;
			const span = clampOutsideBlocks(range.from, range.to, mermaidBlocks(view.state.doc));
			if (!span) continue;
			const rows = applyShape(measureRows(view, span.from, span.to), shape, contentRight(view));
			for (const group of groupRows(rows)) markers.push(new OutlineMarker(buildPath(group, radius)));
		}
		return markers;
	},
});

/** Everything the editor needs, given the current options. */
export function selectionOutline(options: LayerOptions): Extension {
	return [layerOptions.of(options), outlineLayer, remeasureAfterLayout];
}
