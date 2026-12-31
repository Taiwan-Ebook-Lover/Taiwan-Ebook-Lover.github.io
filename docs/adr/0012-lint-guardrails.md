---
status: accepted
---

# 把已做的決定與常見誤用寫成 lint 規則，例外用路徑放行

ADR 0003 到 0011 的決定只寫在文件裡，`eslint.config.mjs` 只有各套件的推薦規則集。違反決定的程式要靠 review 才會被抓到，而 AI agent 不會記得上一個 PR 的教訓。

決定：能用 lint 表達的決定，寫成會讓 `pnpm lint` 失敗的規則，由 pre-commit hook 與 PR 的 ESLint check 執行。錯誤訊息寫明原因、該改用什麼，並指到對應的 ADR。

自訂規則定義在 [`lint/guardrails.mjs`](../../lint/guardrails.mjs)，名稱都是 `guardrails/*`：

| 規則                     | 擋什麼                                                         | 對應的決定                       | 放行的路徑                                               |
| ------------------------ | -------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------- |
| `no-effect`              | `useEffect`、`useLayoutEffect`、`useInsertionEffect`           | 本 ADR                           | `src/hooks/`                                             |
| `no-generic-effect-hook` | 在 `src/hooks/` 寫 `useMount` 這類 effect 只執行傳入函式的包裝 | 本 ADR                           | 無                                                       |
| `no-double-assertion`    | `as unknown as`                                                | 本 ADR                           | 無                                                       |
| `no-web-storage`         | `localStorage`、`sessionStorage`                               | ADR 0005                         | `src/lib/theme.ts`、`src/lib/applyTheme.mts`、`src/lib/contrast.ts`、`src/lib/applyContrast.mts`、`src/lib/sidebar.ts`、`src/lib/recentSearches.ts` |
| `no-context`             | `createContext`                                                | ADR 0005、本 ADR                 | `src/lib/toast.ts`、`src/pages/results/resultsView.ts`   |
| `no-backend-request`     | 在 `src/api/` 以外呼叫 `fetch` 或讀取後端網址                  | 本 ADR                           | `src/api/`、`src/lib/monitoring.ts`、`src/lib/sentry.ts` |
| `no-bracket-parameter`   | 在 `src/api/` 寫 `bookstores[]` 參數                           | 本 ADR                           | 無                                                       |
| `no-retired-package`     | 引入已移除的套件                                               | ADR 0004、0005、0006、0007、0011 | 無                                                       |
| `no-icon-index`          | 從 Font Awesome 的 index 引入圖示                              | 本 ADR                           | 無                                                       |
| `no-late-part`           | 沒有用 `sitePart` 包起來的 `import()`                          | ADR 0015                         | `src/lib/monitoring.ts`                                  |
| `no-hardcoded-color`     | 寫死的色值、CSS 具名色與 Tailwind 任意色值                     | ADR 0004                         | 無（色值寫在 `src/index.css`）                           |
| `no-default-palette`     | Tailwind 預設色票的 class，例如 `bg-white`、`text-gray-600`    | ADR 0004                         | 無                                                       |
| `no-focused-test`        | `test.only`、`describe.only`                                   | ADR 0008                         | 無                                                       |
| `no-unexplained-skip`    | 沒有條件與理由的 `test.skip`、`test.fixme`                     | ADR 0008                         | 無                                                       |
| `no-fixed-wait`          | `page.waitForTimeout`                                          | 本 ADR                           | 無                                                       |

TypeScript 檔使用 typescript-eslint 的 `recommendedTypeChecked` 規則集，這些規則會讀型別：沒有處理的 Promise、來自 `JSON.parse` 或 `response.json()` 的 `any`、把物件直接轉成字串等。`redirect()` 是 TanStack Router 要求用 `throw` 丟出的值，所以 `only-throw-error` 放行它的型別。

`eslint.config.mjs` 另外用現成的規則禁止繞過檢查：非空斷言 `!`、沒有說明的 `@ts-expect-error`、沒有指名規則或理由的停用註解、已經沒有作用的停用註解，以及用註解改規則設定。

標示「本 ADR」的決定，理由如下：

- **Effect**：React 的 effect 看不出是什麼事件觸發的，也常用來做事件處理或衍生值就能做到的事。確實要與 React 以外的系統同步時，包成一個以用途命名的 hook，放在 `src/hooks/`。這個資料夾只放含有 effect 的 hook，其他 hook 仍放在使用它的頁面旁或 `src/lib/`。
- **Effect 包裝**：`no-generic-effect-hook` 看的是 effect 是否除了呼叫 hook 的參數以外什麼都沒做。選擇器分不出參數與引入的函式，所以這條是自己寫的規則（[`lint/noGenericEffectHook.mjs`](../../lint/noGenericEffectHook.mjs)）。呼叫引入的函式、其他 hook 回傳的函式，或在事件發生時才呼叫參數，都可以。
- **型別斷言**：`as unknown as` 與 `!` 讓錯誤的型別到了瀏覽器才出錯。
- **Context**：ADR 0005 允許用 Context 放網址以外的 UI 狀態，這點不變。lint 分不出 Context 裡放的是什麼，所以新增一個時要把檔案加進放行的路徑，讓 review 確認放的不是關鍵字、書店篩選或排序。
- **後端請求與書店參數**：後端只認重複的 `bookstores` 參數，不認 `bookstores[]`，而且不會報錯，會直接搜尋全部書店。因此只有 `src/api/` 能呼叫後端，參數格式只需要在那裡守住。
- **固定等待**：等待時間在忙碌的機器上太短，在其他機器上又太長，測試會時好時壞。
- **圖示**：Font Awesome 的 index 是單一模組。延後載入的頁面從 index 引入圖示時，圖示會進到主程式，拖慢首頁的 LCP。

## 新增或放寬規則

新增一條規則：在 `lint/guardrails.mjs` 加一筆，在 [`lint/guardrails.test.mjs`](../../lint/guardrails.test.mjs) 加上會失敗與會通過的樣本，並更新上面的表。`pnpm lint` 會先檢查每條規則都有樣本、樣本的結果正確、錯誤訊息指到存在的 ADR，以及放行的路徑還有對應的檔案。

放寬一條規則：把檔案路徑加進那條規則的 `ignores`，並在 PR 說明理由。放寬代表決定有變時，同時修改對應的 ADR。

`guardrails/*` 不接受 `eslint-disable`。

## Considered Options

- **寫在 `AGENTS.md` 或 review 清單**：沒有人讀到就沒有作用。`AGENTS.md` 只放 lint 表達不了的事。
- **用附理由的 `eslint-disable` 註解放行**：例外散落在各個檔案，也容易連同程式一起被複製。寫成路徑時，所有例外集中在一個檔案，改動在 PR 上一眼看得到。
- **直接設定多個 `no-restricted-syntax` 區塊**：同一個檔案符合多個區塊時，ESLint 只採用最後一個，前面的限制會無聲失效。因此把同一條核心規則以不同名稱註冊，每條有自己的放行路徑。只有選擇器表達不了的，才寫成自己的規則。
- **`eslint-plugin-playwright` 與 Tailwind 的 ESLint 套件**：需要的限制用幾行選擇器就能表達，不為此增加套件。

## Consequences

- 停用註解的檢查需要 `@eslint-community/eslint-plugin-eslint-comments`，因為 ESLint 的內建規則不檢查停用註解有沒有理由，選擇器也讀不到註解。
- 核心規則從 `eslint/use-at-your-own-risk` 取得，typescript-eslint 也是這樣做。ESLint 升級後如果改變，樣本檢查會失敗。
- `lint/guardrails.test.mjs` 檢查的是 lint 設定，不是網站的行為，所以不違反 ADR 0008 只寫 E2E 的決定。
- 規則只看程式的寫法，擋不住刻意繞過。例如用逗號串接書店 id 的參數仍能通過 lint，由 E2E 檢查實際送出的參數；E2E 裡自己用 `setTimeout` 寫的等待，也要靠 review。
- `src/index.css` 清掉了 Tailwind 的預設色票，所以 `bg-white` 這類 class 不會產生樣式，也不會報錯。`transparent`、`current`、`inherit` 與 `none` 仍然有效，可以使用。規則只認得完整寫出的 class，認不出 `bg-${tone}-500` 這種拼接；Tailwind 也讀不到這種寫法。
- `red`、`white` 這些字只有在表示顏色的位置才會被擋：SVG 的顏色屬性、`style` 物件、型別是 `CSSProperties` 或名稱以 `style` 結尾的變數，以及 `backgroundColor` 這類名稱明確的欄位。遮罩只用到顏色的透明度，所以 `mask` 裡的色值放行。
- `no-generic-effect-hook` 無法可靠分辨時選擇放行：effect 裡混有其他工作、參數是物件的方法（`options.run()`）或從物件取出、之後才存進 ref，或交給 `setTimeout` 執行。反過來，`useEffect(() => { onChange(value); }, …)` 這種只通知外部的 hook 也會被擋，因為它和通用包裝的寫法相同；改在事件發生的地方呼叫。
- 放行是以檔案為單位。色值規則可能誤認文字裡的 `#150` 這類編號，遇到時改寫文字，或調整規則的樣式並補上樣本。
- ESLint 只讀 JavaScript 與 TypeScript。`index.html` 與 `404.html` 的 `theme-color` 必須在 CSS 載入前就有固定色值，不在檢查範圍。`src/index.css` 以外的 CSS 檔也不會被檢查，所以樣式檔維持只有這一個。
- 違規樣本裡有 Tailwind class。Tailwind 預設掃描整個 repo，會把樣本編進網站的 CSS，所以 `src/index.css` 指定只掃描 `src/`。
- 讀型別的規則要先載入 `tsconfig`，`pnpm lint` 從大約 7 秒變成 14 秒，pre-commit 也一樣。
- `guardrails/*` 的樣本是不存在的檔案，沒有 `tsconfig` 涵蓋，所以樣本檢查關閉讀型別的規則。之後的自訂規則如果要讀型別，樣本要改成真的檔案。
- `as` 仍然可以把 `any` 或 `unknown` 斷言成任何型別，lint 不會擋。API 回應的實際內容仍然沒有在執行時檢查。
- commit hook 可以用 `--no-verify` 跳過，真正擋得住的是 PR 的 ESLint check。
