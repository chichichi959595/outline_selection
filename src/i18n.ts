import { getLanguage } from "obsidian";

export type LanguageSetting = "auto" | "en" | "zh-TW";
type Locale = "en" | "zh-TW";

const en = {
	languageAuto: "Auto (follow Obsidian)",
	shapeName: "Outline shape",
	shapeDesc: "Box: one big box around the selection, where the first and last line stop at the selection. Stair: follow the end of every line.",
	shapeBox: "Box",
	shapeStair: "Stair",
	radiusName: "Corner radius",
	radiusDesc: "How round the corners are, in pixels. 0 for sharp corners.",
	widthName: "Border width",
	widthDesc: "Thickness of the outline, in pixels.",
	fillName: "Fill opacity",
	fillDesc: "How strong the color inside the outline is. 0 leaves only the outline.",
	accentName: "Use the theme accent color",
	accentDesc: "Follow the accent color of your current theme. Turn off to pick your own colors.",
	colorLightName: "Color in light mode",
	colorLightDesc: "Color of the outline and fill when Obsidian uses a light theme.",
	colorDarkName: "Color in dark mode",
	colorDarkDesc: "Color of the outline and fill when Obsidian uses a dark theme.",
	resetName: "Reset to defaults",
	resetDesc: "Restore every setting on this page, including colors.",
	resetButton: "Reset",
	starName: "Star on GitHub",
	starDesc: "If this plugin helps you, a star on GitHub is appreciated. Opens the repository page in your browser.",
	issueName: "Report an issue on GitHub",
	issueDesc: "Found a bug or have an idea? Opens a new issue in your browser.",
};

const zhTW: typeof en = {
	languageAuto: "自動（跟隨 Obsidian）",
	shapeName: "外框形狀",
	shapeDesc: "長方形：整段選取一個大框，第一行和最後一行停在選取的位置。階梯：每一行各自畫到文字結尾。",
	shapeBox: "長方形",
	shapeStair: "階梯",
	radiusName: "圓角半徑",
	radiusDesc: "轉角的圓弧大小，單位是像素。0 是直角。",
	widthName: "框線粗細",
	widthDesc: "外框的粗細，單位是像素。",
	fillName: "底色濃度",
	fillDesc: "外框裡面的顏色濃度。0 是只留框線。",
	accentName: "使用佈景主題的強調色",
	accentDesc: "跟著目前佈景主題的強調色。關掉就可以自己選顏色。",
	colorLightName: "淺色模式的顏色",
	colorLightDesc: "Obsidian 使用淺色佈景主題時，外框和底色的顏色。",
	colorDarkName: "深色模式的顏色",
	colorDarkDesc: "Obsidian 使用深色佈景主題時，外框和底色的顏色。",
	resetName: "還原預設值",
	resetDesc: "把這個頁面的所有設定（包含顏色）還原。",
	resetButton: "還原",
	starName: "到 GitHub 按星星",
	starDesc: "如果這個 plugin 對你有幫助，歡迎到 GitHub 按個星星。會在瀏覽器開啟 repo 頁面。",
	issueName: "到 GitHub 回報問題",
	issueDesc: "發現 bug 或有想法嗎？會在瀏覽器開啟新的 issue 頁面。",
};

// The language setting itself is always shown in English, so it stays findable after a wrong choice
export const LANGUAGE_NAME = "Language";
export const LANGUAGE_DESC = "Language of this settings page.";

const messages: Record<Locale, typeof en> = { en, "zh-TW": zhTW };

export function resolveLocale(setting: LanguageSetting): Locale {
	if (setting !== "auto") return setting;
	const lang = getLanguage();
	// Only Traditional Chinese is translated; Simplified Chinese ("zh") falls back to English
	return lang === "zh-TW" || lang === "zh-Hant" ? "zh-TW" : "en";
}

export function strings(setting: LanguageSetting): typeof en {
	return messages[resolveLocale(setting)];
}
