---
status: accepted
---

# 樣式統一用 Tailwind，元件用 Radix UI，移除 antd、Less、gulp 與 CSS-in-JS

現況的樣式分散在三處：antd 4 的元件與 Less 主題（由 gulp 編譯，再用 `react-css-theme-switcher` 切換深淺色）、styled-components 5 搭 styled-system 與 polished，以及各元件自己的寫法。

決定：

- **樣式**：統一用 Tailwind CSS。antd、Less、gulp 主題管線、`react-css-theme-switcher`、styled-components、styled-system、polished 全部移除。
- **元件來源**：Radix UI，用 Tailwind 自訂樣式。
- **深淺色切換**：預設跟系統，可手動覆寫並存在 localStorage。Tailwind v4 用 `@custom-variant` 改成看 `data-theme`；`index.html` 放一段 inline script 先設好主題，避免首次載入閃白。
- **色票寫法**：定義語意色 CSS 變數（如 `--color-surface`、`--color-text`），元件只寫 `bg-surface` 這類語意 class，深淺色只換變數值。

## Considered Options

- **保留 styled-components，與 Tailwind 並存**：兩套樣式寫法會長期並存，決定全拔。
- **shadcn/ui、自寫元件**：與 Radix UI 一起評估過，選 Radix UI。
- **只跟系統切換深淺色（Tailwind 預設的 `prefers-color-scheme`）**：現在的網站有切換鈕，新版要維持同樣功能。
- **每個元件直接寫 `bg-white dark:bg-zinc-900`**：換主題或調整透明度要改遍所有元件；語意色變數只要改一處。

## Consequences

- Radix 已處理大部分 ARIA 與鍵盤操作，對 WCAG AA 有幫助（見 ADR 0010）。
- 第一階段用語意色變數重現蒂芬妮綠；第二階段改 liquid glass 時，模糊與透明度深淺色各需一套，同樣只改變數。
- Liquid glass 的實作細節不在本 ADR 範圍（見 ADR 0002）。
