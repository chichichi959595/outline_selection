import { Extension } from "@codemirror/state";
import { Plugin } from "obsidian";
import { DomSelectionOverlay } from "./dom-overlay";
import { selectionOutline } from "./selection-layer";
import { DEFAULT_SETTINGS, OutlineSelectionSettings, OutlineSelectionSettingTab } from "./settings";

const ACTIVE_CLASS = "outline-selection-active";
const CSS_VARS = ["--outline-selection-color", "--outline-selection-width", "--outline-selection-fill"];

export default class OutlineSelectionPlugin extends Plugin {
	settings: OutlineSelectionSettings = { ...DEFAULT_SETTINGS };

	/** The array registered with Obsidian; we swap its contents when the settings change. */
	private readonly editorExtensions: Extension[] = [];
	/** Every window we draw in: the main window plus any popout windows. */
	private readonly windows = new Set<Window>();
	/** Outlines for reading view and table cells, which the editor layer cannot reach. */
	private readonly overlays = new Map<Window, DomSelectionOverlay>();

	async onload(): Promise<void> {
		await this.loadSettings();
		this.registerEditorExtension(this.editorExtensions);
		this.addSettingTab(new OutlineSelectionSettingTab(this.app, this));

		this.attachWindow(this.app.workspace.containerEl.win);
		this.registerEvent(this.app.workspace.on("window-open", (_workspaceWindow, win) => this.attachWindow(win)));
		this.registerEvent(this.app.workspace.on("window-close", (_workspaceWindow, win) => this.detachWindow(win)));
		// The light or dark color depends on the current theme
		this.registerEvent(this.app.workspace.on("css-change", () => this.applyStyle()));
		this.refreshExtensions();
	}

	onunload(): void {
		for (const win of this.windows) {
			this.overlays.get(win)?.destroy();
			win.document.body.classList.remove(ACTIVE_CLASS);
			for (const name of CSS_VARS) win.document.body.style.removeProperty(name);
		}
		this.windows.clear();
		this.overlays.clear();
	}

	async loadSettings(): Promise<void> {
		const saved = (await this.loadData()) as Partial<OutlineSelectionSettings> | null;
		this.settings = { ...DEFAULT_SETTINGS, ...saved };
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		this.applyStyle();
		this.refreshExtensions();
	}

	private attachWindow(win: Window): void {
		this.windows.add(win);
		if (!this.overlays.has(win)) {
			this.overlays.set(
				win,
				new DomSelectionOverlay(win, () => ({ shape: this.settings.shape, radius: this.settings.radius })),
			);
		}
		this.applyStyleTo(win);
	}

	private detachWindow(win: Window): void {
		this.overlays.get(win)?.destroy();
		this.overlays.delete(win);
		this.windows.delete(win);
	}

	private refreshExtensions(): void {
		this.editorExtensions.length = 0;
		this.editorExtensions.push(selectionOutline({ shape: this.settings.shape, radius: this.settings.radius }));
		this.app.workspace.updateOptions();
	}

	private applyStyle(): void {
		for (const win of this.windows) this.applyStyleTo(win);
	}

	private applyStyleTo(win: Window): void {
		const { useAccent, colorLight, colorDark, borderWidth, fillOpacity } = this.settings;
		const body = win.document.body;
		const color = useAccent ? "var(--interactive-accent)" : body.classList.contains("theme-dark") ? colorDark : colorLight;
		body.classList.add(ACTIVE_CLASS);
		body.setCssProps({
			"--outline-selection-color": color,
			"--outline-selection-width": `${borderWidth}px`,
			"--outline-selection-fill": String(fillOpacity),
		});
	}
}
