---
status: accepted
---

# 維持 Vite SPA，升級 React、TypeScript 5，改用 pnpm 與 ESLint 9 flat config

現況是 React 17.0.2、Vite 2、TypeScript 4.5、ESLint 8 搭 `react-app` 設定、yarn v1，主題另外靠 gulp 編譯 Less。網站部署在 GitHub Pages，是純前端 SPA。

決定如下：

- **React**：升級到最新版，不使用 Next.js，維持 SPA。
- **建置工具**：Vite 最新版，以 `react-ts` 範本為基礎。React 官方文件建議不用框架時從 Vite、Parcel、Rsbuild 擇一，Vite 沿用現有基礎。
- **語言**：保留 TypeScript，升到 5.x。
- **Lint**：ESLint 9 flat config，換掉已停止維護的 `react-app` 設定。
- **套件管理**：yarn v1 改為 pnpm。

## Considered Options

- **Next.js**：網站維持在 GitHub Pages 上的 SPA，不需要框架帶來的伺服器端能力。
- **Parcel、Rsbuild**：與 Vite 同列 React 官方建議，但現有專案已在 Vite 上，換工具沒有額外收益。
- **繼續用 yarn v1**：不採用，改 pnpm。
- **沿用 `react-app` ESLint 設定**：已停止維護，無法跟上 ESLint 9。

## Consequences

- gulp 與 Less 的主題編譯管線隨 antd 一起移除（見 ADR 0004），`build` 只剩 Vite。
- CI workflow 與 husky 的指令要從 yarn 改成 pnpm，`yarn.lock` 換成 `pnpm-lock.yaml`。
- `.eslintrc.js` 與 `package.json` 內的 `eslintConfig` 改寫成 flat config。
