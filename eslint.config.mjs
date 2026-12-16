import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
	globalIgnores(["node_modules", "dist", "main.js", "rollup.config.js"]),
	...obsidianmd.configs.recommended,
	{
		languageOptions: {
			parserOptions: {
				projectService: {
					allowDefaultProject: ["eslint.config.*"],
				},
			},
		},
	},
	{
		// The Obsidian review bot is stricter than eslint-plugin-obsidianmd: it also flags setCssProps() / setCssStyles()
		// with real CSS properties (even computed values), and document.createElement().
		// Pass CSS variables ("--name") from code and map them to the real property in styles.css.
		files: ["src/**/*.ts"],
		rules: {
			"no-restricted-syntax": [
				"error",
				{
					selector:
						"CallExpression[callee.property.name=/^(setCssProps|setCssStyles)$/] > ObjectExpression > Property[computed=false][key.name]",
					message: "setCssProps/setCssStyles may only set CSS variables (\"--name\"). Map the variable to the property in styles.css.",
				},
				{
					selector:
						"CallExpression[callee.property.name=/^(setCssProps|setCssStyles)$/] > ObjectExpression > Property[key.type='Literal'][key.value=/^(?!--)/]",
					message: "setCssProps/setCssStyles may only set CSS variables (\"--name\"). Map the variable to the property in styles.css.",
				},
				{
					selector: "CallExpression[callee.property.name=/^(setCssProps|setCssStyles)$/] > ObjectExpression > SpreadElement",
					message: "Spread into setCssProps/setCssStyles hides which properties are set; build a Record of \"--name\" keys instead.",
				},
				{
					selector: "CallExpression[callee.property.name='createElement']",
					message: "Use createEl / createDiv / createSpan instead of createElement.",
				},
			],
		},
	},
]);
