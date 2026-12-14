# Outline Selection

[English](README.md) | **繁體中文**

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)

Obsidian plugin，讓文字反白像 LibreOffice 一樣，整段選取畫成一個圓角的外框，而不是每一行各自一條底色。

## 功能

- 整段選取畫成一個外框。**長方形**模式下，第一行從你開始選的地方起，最後一行停在你選到的地方，中間幾行整行填滿
- **階梯**模式則是每一行各自畫到文字結尾
- 圓角，可以調圓角半徑、框線粗細、底色濃度
- 顏色：跟隨佈景主題的強調色，或是淺色、深色主題各自選一個顏色
- 支援自動換行、空行、多重游標和 Live Preview（隱藏的 markdown 符號出現後，外框會重新對位）
- 支援彈出視窗
- 設定頁有英文和繁體中文

啟用時會隱藏 Obsidian 原本的反白，避免兩者疊在一起。停用 plugin 就會恢復。

## 安裝

### 社群外掛

設定 → 第三方外掛 → 瀏覽 → 搜尋 `Outline Selection` → 安裝 → 啟用。需要 Obsidian 1.13.1 以上。

### 手動安裝

1. 從[最新的 release](https://github.com/chichichi959595/outline_selection/releases/latest) 下載 `main.js`、`manifest.json`、`styles.css`。
2. 放到 vault 裡的 `.obsidian/plugins/outline-selection/`。
3. 到設定 → 第三方外掛啟用。

## 限制

- 只會畫出畫面上看得到的那一段選取
- 沒有特別處理由右到左的文字
- 閱讀模式不受影響，只作用在編輯模式（Live Preview 和原始碼模式）

## 開發

```sh
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build   # 輸出 main.js、manifest.json、styles.css 到 dist/
```

把 `dist/` 裡的三個檔案複製或 symlink 到 `.obsidian/plugins/outline-selection/`。

## 授權

MIT
