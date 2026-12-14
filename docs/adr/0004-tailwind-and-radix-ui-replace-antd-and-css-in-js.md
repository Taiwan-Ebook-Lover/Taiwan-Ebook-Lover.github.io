---
status: accepted
---

# 樣式統一用 Tailwind，元件用 Radix UI，移除 antd、Less、gulp 與 CSS-in-JS

現況的樣式分散在三處：antd 4 的元件與 Less 主題（由 gulp 編譯出深淺兩套，再由 `react-css-theme-switcher` 載入）、styled-components 5 搭 styled-system 與 polished，以及各元件自己的寫法。舊版雖然編譯了深淺兩套主題，但固定使用淺色，沒有切換鈕，也不跟隨系統設定。

決定：

- **樣式**：統一用 Tailwind CSS。antd、Less、gulp 主題管線、`react-css-theme-switcher`、styled-components、styled-system、polished 全部移除。
- **元件來源**：Radix UI，用 Tailwind 自訂樣式。
- **深淺色切換（新功能）**：舊版沒有，第一階段新增。預設跟系統，可手動覆寫並存在 localStorage。Tailwind v4 用 `@custom-variant` 改成看 `data-theme`；`index.html` 放一段 inline script 先設好主題，避免首次載入閃白。
- **色票寫法**：定義語意色 CSS 變數（如 `--color-surface`、`--color-text`），元件只寫 `bg-surface` 這類語意 class，深淺色只換變數值。

## Considered Options

- **保留 styled-components，與 Tailwind 並存**：兩套樣式寫法會長期並存，決定全拔。
- **只跟系統切換深淺色（Tailwind 預設的 `prefers-color-scheme`）**：不採用，新版要能手動覆寫並記住選擇。
- **每個元件直接寫 `bg-white dark:bg-zinc-900`**：換主題或調整透明度要改遍所有元件；語意色變數只要改一處。

## Consequences

- 深淺色切換是第一階段新增的功能，是「畫面與行為都不變」的例外（見 ADR 0002）。對舊版寫的 E2E 驗收基準測不到深色與切換（見 ADR 0008），要在新版另外補測試。
- Radix 已處理大部分 ARIA 與鍵盤操作，對 WCAG AA 有幫助（見 ADR 0010）。
- 第一階段用語意色變數重現蒂芬妮綠；第二階段改 liquid glass 時，模糊與透明度深淺色各需一套，同樣只改變數。
- Liquid glass 的實作細節不在本 ADR 範圍（見 ADR 0002）。
