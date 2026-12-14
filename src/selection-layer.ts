import { EditorSelection, Extension, Facet, StateEffect } from "@codemirror/state";
import { EditorView, layer, LayerMarker, ViewPlugin } from "@codemirror/view";
import { applyShape, buildPath, groupRows, Row, Shape } from "./geometry";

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
		const line = doc.lineAt(pos);
		let start = pos;
		for (;;) {
			const visualEnd = view.moveToLineBoundary(EditorSelection.cursor(start, 1), true).head;
			const end = Math.min(visualEnd, rangeTo, line.to);
			const startCoords = view.coordsAtPos(start, 1);
			const endCoords = end > start ? view.coordsAtPos(end, -1) : startCoords;
			// A selection that stops at the very start of a line has not touched that line
			const untouched = end === start && start === rangeTo && start === line.from && rangeTo > rangeFrom;
			if (startCoords && endCoords && !untouched) {
				const centre = (startCoords.top + startCoords.bottom) / 2 - originY;
				const height = Math.max(view.defaultLineHeight, startCoords.bottom - startCoords.top);
				const left = startCoords.left - originX;
				rows.push({
					left,
					// An empty stretch (a blank line) still gets a small mark
					right: end > start ? Math.max(endCoords.right - originX, left + 1) : left + 6,
					top: centre - height / 2,
					bottom: centre + height / 2,
				});
			}
			if (visualEnd >= line.to || visualEnd >= rangeTo || visualEnd <= start) break;
			start = visualEnd;
		}
		pos = line.to + 1;
	}
	return rows;
}

function contentRight(view: EditorView): number {
	const scroller = view.scrollDOM.getBoundingClientRect();
	const content = view.contentDOM.getBoundingClientRect();
	const padding = parseFloat(getComputedStyle(view.contentDOM).paddingRight) || 0;
	return content.right - padding - (scroller.left - view.scrollDOM.scrollLeft);
}

const outlineLayer = layer({
	above: false,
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
			const rows = applyShape(measureRows(view, range.from, range.to), shape, contentRight(view));
			for (const group of groupRows(rows)) markers.push(new OutlineMarker(buildPath(group, radius)));
		}
		return markers;
	},
});

/** Everything the editor needs, given the current options. */
export function selectionOutline(options: LayerOptions): Extension {
	return [layerOptions.of(options), outlineLayer, remeasureAfterLayout];
}
