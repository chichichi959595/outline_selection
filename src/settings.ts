import { App, PluginSettingTab, SettingDefinitionItem } from "obsidian";
import type { Shape } from "./geometry";
import { LANGUAGE_DESC, LANGUAGE_NAME, LanguageSetting, strings } from "./i18n";
import type OutlineSelectionPlugin from "./main";

export interface OutlineSelectionSettings {
	language: LanguageSetting;
	shape: Shape;
	/** Corner radius in px. */
	radius: number;
	/** Border width in px. */
	borderWidth: number;
	/** Opacity of the fill inside the outline, 0 to 1. */
	fillOpacity: number;
	/** Follow the theme's accent color instead of the colors below. */
	useAccent: boolean;
	colorLight: string;
	colorDark: string;
}

export const DEFAULT_SETTINGS: OutlineSelectionSettings = {
	language: "auto",
	shape: "rect",
	radius: 4,
	borderWidth: 1,
	fillOpacity: 0.15,
	useAccent: false,
	colorLight: "#5b8fd9",
	colorDark: "#8ab4f0",
};

const REPO_URL = "https://github.com/chichichi959595/outline_selection";
const LANGUAGES: LanguageSetting[] = ["auto", "en", "zh-TW"];
const SHAPES: Shape[] = ["rect", "stair"];
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function clamp(value: number, min: number, max: number, fallback: number): number {
	return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export class OutlineSelectionSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: OutlineSelectionPlugin,
	) {
		super(app, plugin);
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const t = strings(this.plugin.settings.language);
		return [
			{
				type: "group",
				items: [
					{
						name: LANGUAGE_NAME,
						desc: LANGUAGE_DESC,
						control: {
							type: "dropdown",
							key: "language",
							defaultValue: DEFAULT_SETTINGS.language,
							options: { auto: t.languageAuto, en: "English", "zh-TW": "繁體中文" },
						},
					},
				],
			},
			{
				type: "group",
				items: [
					{
						name: t.shapeName,
						desc: t.shapeDesc,
						control: {
							type: "dropdown",
							key: "shape",
							defaultValue: DEFAULT_SETTINGS.shape,
							options: { rect: t.shapeBox, stair: t.shapeStair },
						},
					},
					{
						name: t.radiusName,
						desc: t.radiusDesc,
						control: {
							type: "slider",
							key: "radius",
							min: 0,
							max: 12,
							step: 1,
							defaultValue: DEFAULT_SETTINGS.radius,
							displayFormat: (value: number) => `${value} px`,
						},
					},
					{
						name: t.widthName,
						desc: t.widthDesc,
						control: {
							type: "slider",
							key: "borderWidth",
							min: 0.5,
							max: 4,
							step: 0.5,
							defaultValue: DEFAULT_SETTINGS.borderWidth,
							displayFormat: (value: number) => `${value} px`,
						},
					},
					{
						name: t.fillName,
						desc: t.fillDesc,
						control: {
							type: "slider",
							key: "fillOpacity",
							min: 0,
							max: 0.5,
							step: 0.01,
							defaultValue: DEFAULT_SETTINGS.fillOpacity,
							displayFormat: (value: number) => `${Math.round(value * 100)}%`,
						},
					},
				],
			},
			{
				type: "group",
				items: [
					{
						name: t.accentName,
						desc: t.accentDesc,
						control: {
							type: "toggle",
							key: "useAccent",
							defaultValue: DEFAULT_SETTINGS.useAccent,
						},
					},
					{
						name: t.colorLightName,
						desc: t.colorLightDesc,
						visible: () => !this.plugin.settings.useAccent,
						control: { type: "color", key: "colorLight", defaultValue: DEFAULT_SETTINGS.colorLight },
					},
					{
						name: t.colorDarkName,
						desc: t.colorDarkDesc,
						visible: () => !this.plugin.settings.useAccent,
						control: { type: "color", key: "colorDark", defaultValue: DEFAULT_SETTINGS.colorDark },
					},
				],
			},
			{
				type: "group",
				items: [
					{
						name: t.resetName,
						desc: t.resetDesc,
						action: () => {
							const { language } = this.plugin.settings;
							Object.assign(this.plugin.settings, DEFAULT_SETTINGS, { language });
							void this.plugin.saveSettings().then(() => this.update());
						},
					},
				],
			},
			{
				type: "group",
				items: [
					{
						name: t.starName,
						desc: t.starDesc,
						action: () => {
							window.open(REPO_URL);
						},
					},
					{
						name: t.issueName,
						desc: t.issueDesc,
						action: () => {
							window.open(`${REPO_URL}/issues/new`);
						},
					},
				],
			},
		];
	}

	getControlValue(key: string): unknown {
		const settings = this.plugin.settings;
		return key in settings ? settings[key as keyof OutlineSelectionSettings] : undefined;
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const settings = this.plugin.settings;
		switch (key) {
			case "language":
				if (!LANGUAGES.includes(value as LanguageSetting)) return;
				settings.language = value as LanguageSetting;
				this.update();
				break;
			case "shape":
				if (!SHAPES.includes(value as Shape)) return;
				settings.shape = value as Shape;
				break;
			case "radius":
				if (typeof value !== "number") return;
				settings.radius = clamp(value, 0, 12, DEFAULT_SETTINGS.radius);
				break;
			case "borderWidth":
				if (typeof value !== "number") return;
				settings.borderWidth = clamp(value, 0.5, 4, DEFAULT_SETTINGS.borderWidth);
				break;
			case "fillOpacity":
				if (typeof value !== "number") return;
				settings.fillOpacity = clamp(value, 0, 0.5, DEFAULT_SETTINGS.fillOpacity);
				break;
			case "useAccent":
				if (typeof value !== "boolean") return;
				settings.useAccent = value;
				this.update();
				break;
			case "colorLight":
			case "colorDark":
				if (typeof value !== "string" || !HEX_COLOR.test(value)) return;
				settings[key] = value;
				break;
			default:
				return;
		}
		await this.plugin.saveSettings();
	}
}
