# Outline Selection

**English** | [繁體中文](README.zh-TW.md)

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)

An Obsidian plugin that draws one rounded outline around your text selection, the way LibreOffice does, instead of a flat highlight on every line.

## Features

- One outline around the whole selection. In **Box** mode the first line starts where you started selecting, the last line stops where you stopped, and the lines in between are filled edge to edge
- **Stair** mode follows the end of every line instead
- Rounded corners, with adjustable radius, border width and fill opacity
- A rendered Mermaid diagram is all or nothing: a selection that only runs partly into one stops at its edge, and one that covers the whole diagram includes it
- Colors: follow your theme's accent color, or pick separate colors for light and dark themes
- Works with wrapped lines, blank lines, multiple cursors and Live Preview (the outline re-measures when hidden markdown symbols appear)
- Works in popout windows
- Settings page available in English and Traditional Chinese

Obsidian's own selection highlight is hidden while the plugin is on, so the two don't overlap. Disable the plugin to get it back.

## Installation

### Community plugins

Settings → Community plugins → Browse → search `Outline Selection` → Install → Enable. Requires Obsidian 1.13.1 or later.

### Manual

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/chichichi959595/outline_selection/releases/latest).
2. Put them in `.obsidian/plugins/outline-selection/` inside your vault.
3. Enable the plugin in Settings → Community plugins.

## Limitations

- Only the part of the selection that is on screen is outlined
- Right-to-left text is not handled specially
- Works in the editor (Live Preview and Source mode) and in reading view
- Table cells of [gogoga Table](https://github.com/JackWeiGogoga) are outlined too, while you edit them and in reading view; other table plugins are not handled

## Development

```sh
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build   # outputs main.js, manifest.json, styles.css to dist/
```

Copy or symlink the three files in `dist/` into `.obsidian/plugins/outline-selection/`.

The outline geometry (`src/geometry.ts`) has no Obsidian or DOM dependency and is covered by unit tests. Measuring the selection and drawing it lives in `src/selection-layer.ts`.

### Releasing

Bump `version` in `manifest.json` and `package.json`, add the version to `versions.json`, then push a tag that matches it exactly (for example `0.1.0`, no `v`). The release workflow checks typecheck, lint and tests, builds, attests provenance and creates the GitHub release.

## License

MIT
