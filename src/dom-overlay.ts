import { applyShape, buildPath, groupRows, rectsToRows, Row, Shape } from "./geometry";

export interface OverlayOptions {
	shape: Shape;
	radius: number;
}

/** A stack of rows to outline, with the right edge that `rect` shape fills to. */
interface Measured {
	rows: Row[];
	fullRight: number;
	/** An element inside the pane the selection belongs to. */
	anchor: Element;
}

const SELECTION_EVENTS = ["selectionchange", "mouseup", "keyup", "input", "select"] as const;

/** Styles a <textarea> needs to copy so its text wraps the same way in the hidden mirror. */
const MIRROR_PROPS = [
	"box-sizing",
	"padding-top",
	"padding-right",
	"padding-bottom",
	"padding-left",
	"border-top-width",
	"border-right-width",
	"border-bottom-width",
	"border-left-width",
	"border-top-style",
	"border-right-style",
	"border-bottom-style",
	"border-left-style",
	"font-family",
	"font-size",
	"font-weight",
	"font-style",
	"font-variant",
	"letter-spacing",
	"line-height",
	"text-align",
	"text-transform",
	"tab-size",
	"word-spacing",
	"direction",
	"line-break",
	"text-rendering",
] as const;

/**
 * Draws the same outline for selections the editor layer cannot reach:
 * reading view (no CodeMirror), and table cells of gogoga Table (a <textarea>, or a nested editor).
 * It reads the browser's own selection and draws on a fixed overlay, one per window.
 */
export class DomSelectionOverlay {
	private readonly doc: Document;
	private readonly host: HTMLElement;
	private frame = 0;

	constructor(
		private readonly win: Window,
		private readonly getOptions: () => OverlayOptions,
	) {
		this.doc = win.document;
		this.host = this.doc.body.createDiv({ cls: "outline-selection-dom" });
		for (const type of SELECTION_EVENTS) this.doc.addEventListener(type, this.schedule, true);
		this.doc.addEventListener("scroll", this.schedule, true);
		this.doc.addEventListener("mousemove", this.onMove, true);
		this.win.addEventListener("resize", this.schedule);
	}

	destroy(): void {
		this.win.cancelAnimationFrame(this.frame);
		for (const type of SELECTION_EVENTS) this.doc.removeEventListener(type, this.schedule, true);
		this.doc.removeEventListener("scroll", this.schedule, true);
		this.doc.removeEventListener("mousemove", this.onMove, true);
		this.win.removeEventListener("resize", this.schedule);
		this.host.remove();
	}

	private readonly schedule = (): void => {
		if (this.frame) return;
		this.frame = this.win.requestAnimationFrame(() => {
			this.frame = 0;
			this.draw();
		});
	};

	/** Dragging a selection does not always fire selectionchange per frame. */
	private readonly onMove = (ev: MouseEvent): void => {
		if (ev.buttons & 1) this.schedule();
	};

	draw(): void {
		this.host.empty();
		const clip = this.host.createDiv({ cls: "outline-selection-clip" });
		const inner = clip.createDiv({ cls: "outline-selection-clip-inner" });

		const active = this.doc.activeElement;
		// tagName / nodeType instead of instanceof, so it also works in popout windows on older Obsidian versions
		const measured =
			active?.tagName === "TEXTAREA" && active.closest(".ggt")
				? this.measureTextarea(active as HTMLTextAreaElement)
				: this.measureRange();
		if (measured.length === 0) return;

		// The overlay is fixed to the window, so keep it inside the pane the selection belongs to
		const pane = measured[0].anchor.closest(".view-content") ?? measured[0].anchor.closest(".workspace-leaf-content");
		if (pane) {
			const p = pane.getBoundingClientRect();
			const vars = {
				"--outline-selection-clip-left": `${p.left}px`,
				"--outline-selection-clip-top": `${p.top}px`,
				"--outline-selection-clip-width": `${p.width}px`,
				"--outline-selection-clip-height": `${p.height}px`,
			};
			clip.setCssProps(vars);
			inner.setCssProps(vars);
		}

		const { shape, radius } = this.getOptions();
		for (const { rows, fullRight } of measured) {
			for (const group of groupRows(applyShape(rows, shape, fullRight))) {
				const wrapper = inner.createDiv({ cls: "outline-selection-box" });
				const svg = wrapper.createSvg("svg", { cls: "outline-selection-svg" });
				svg.createSvg("path", { attr: { d: buildPath(group, radius) } });
			}
		}
	}

	/** A <textarea> cell: its selected text has no DOM range, so measure it on a hidden copy of the box. */
	private measureTextarea(ta: HTMLTextAreaElement): Measured[] {
		const { selectionStart: start, selectionEnd: end, value } = ta;
		if (start === end) return [];

		const box = ta.getBoundingClientRect();
		const cs = this.win.getComputedStyle(ta);
		const mirror = this.doc.body.createDiv();
		// Only custom properties go through setCssProps; styles.css maps each one onto the real property
		const vars: Record<string, string> = {
			"--outline-selection-mirror-left": `${box.left}px`,
			"--outline-selection-mirror-top": `${box.top - ta.scrollTop}px`,
			"--outline-selection-mirror-width": `${box.width}px`,
			"--outline-selection-mirror-word-break": cs.wordBreak,
		};
		for (const prop of MIRROR_PROPS) vars[`--outline-selection-mirror-${prop}`] = cs.getPropertyValue(prop);
		mirror.addClass("outline-selection-mirror");
		mirror.setCssProps(vars);
		mirror.appendText(value.slice(0, start));
		const selected = mirror.createSpan({ text: value.slice(start, end) });
		mirror.appendText(value.slice(end));
		const rows = rectsToRows(Array.from(selected.getClientRects()));
		mirror.remove();

		const fullRight = box.right - (parseFloat(cs.paddingRight) || 0) - (parseFloat(cs.borderRightWidth) || 0);
		return rows.length ? [{ rows, fullRight, anchor: ta }] : [];
	}

	/** The browser's own selection in reading view or in a gogoga cell editor, one stack of rows per table cell. */
	private measureRange(): Measured[] {
		const sel = this.doc.getSelection();
		if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return [];
		const range = sel.getRangeAt(0);
		const node = range.commonAncestorContainer;
		const root = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
		if (!root) return [];
		// The main editor draws its own outline
		if (!root.closest(".ggt-input-cm") && !root.closest(".markdown-reading-view")) return [];

		// A selection that stays inside one table is outlined cell by cell.
		// One that runs out of the table is a single shape, like in the editor, and a table row counts as one line.
		const inTable = !!root.closest("table, .ggt, .ggt-input-cm");
		const parts = new Map<Element, DOMRect[]>();
		// A rendered diagram is all or nothing: counted only when the selection covers all of it
		const diagrams = new Set<Element>();
		const walker = this.doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			const text = n as Text;
			const parent = text.parentElement;
			if (!parent || !text.data.trim() || !range.intersectsNode(text) || parent.closest("script, style")) continue;

			const diagram = parent.closest(".mermaid, .block-language-mermaid");
			if (diagram) {
				const whole =
					range.comparePoint(diagram, 0) <= 0 && range.comparePoint(diagram, diagram.childNodes.length) >= 0;
				if (!whole || diagrams.has(diagram)) continue;
				diagrams.add(diagram);
				const key = parent.closest(".markdown-preview-sizer") ?? this.doc.body;
				const list = parts.get(key) ?? [];
				list.push(diagram.getBoundingClientRect());
				parts.set(key, list);
				continue;
			}

			const part = this.doc.createRange();
			part.selectNodeContents(text);
			if (text === range.startContainer) part.setStart(text, range.startOffset);
			if (text === range.endContainer) part.setEnd(text, range.endOffset);

			const key =
				(inTable ? parent.closest("td, th, .ggt-cell, .ggt-input-cm") : null) ??
				parent.closest(".markdown-preview-sizer") ??
				this.doc.body;
			const list = parts.get(key) ?? [];
			list.push(...Array.from(part.getClientRects()));
			parts.set(key, list);
		}

		const measured: Measured[] = [];
		for (const [key, rects] of parts) {
			const rows = rectsToRows(rects, inTable ? undefined : Infinity);
			if (rows.length === 0) continue;
			const fullRight =
				key === this.doc.body
					? Math.max(...rows.map((r) => r.right))
					: key.getBoundingClientRect().right - (parseFloat(this.win.getComputedStyle(key).paddingRight) || 0);
			measured.push({ rows, fullRight, anchor: root });
		}
		return measured;
	}
}
