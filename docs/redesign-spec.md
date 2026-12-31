# 台灣電子書搜尋｜原型開發指引

適用於 Ebook Lover 首頁、搜尋結果頁及兩頁共用的外觀設定。版本以 [線上互動原型](https://ebook-lover-design-review.lemon5920.chatgpt.site/) 及文末的原型圖為準。

> 本文由原型的開發指引入庫（#187）。圖片連結指向線上原型的單張畫面（`#view=資料夾/檔名.webp`），原圖是 PNG、線上是同名 WebP。只對看稿工具有意義的段落已刪除或標成「原型專用」。斷點、背景圖、霧面玻璃、色票與「尚待確認」各項的結論見 [ADR 0014](adr/0014-liquid-glass-phase-two.md)。

**開發前先選操作，再選畫面。** 例如要做「勾選三間後改成低價優先」，先讀 [書店與排序](#stores)，再看 [桌面組合狀態](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-filtered-asc.webp) 和 [手機排序摘要](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-asc.webp)。手機沒有該組合的獨立圖，仍應保留兩項條件。

| 要處理的工作 | 先讀 | 對照入口 |
|---|---|---|
| 版面、元件、裝置旋轉 | [版面與元件](#layout) | [首頁](https://ebook-lover-design-review.lemon5920.chatgpt.site/) · [桌面結果](https://ebook-lover-design-review.lemon5920.chatgpt.site/#results) · [手機結果](https://ebook-lover-design-review.lemon5920.chatgpt.site/#mobile) |
| 搜尋、輸入、取消、分享、外觀 | [操作流程](#flows) | [更多操作](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-more.webp) · [跟隨系統](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-desktop-social-open.webp) |
| 篩選、切店、排序、重試 | [書店與排序](#stores) | [組合預覽](https://ebook-lover-design-review.lemon5920.chatgpt.site/#combined) · [逐店失敗](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-unavailable.webp) |
| 資料模型、事件、非同步更新 | [狀態機](#machine) | [驗收路徑](#tests) |
| 找指定畫面或核對資產 | [原圖索引](#images) | 以情境代碼或繁中名稱搜尋本頁 |

### 如何判讀原型

- **定案行為** 以本文的操作規則為準。視覺細節以同一裝置、同一狀態的原型圖為準。下文標示「建議」的部分是實作補充，未定案項目集中在驗收表後。
- **原型限制** 預覽用圖片和點擊區模擬操作。外層裝置按鈕、情境側欄、外觀下拉選單、上一張／下一張、下載原圖均為看稿工具。產品只實作圖片內的介面。圖中模擬鍵盤應交給作業系統顯示。
- **資料邊界** 「原子習慣」、56 筆、已選 3 間、各店故障以及重試後 0 筆均屬範例。預覽不會實際搜尋、寫入剪貼簿或呼叫商店。情境切換可能直接跳到固定答案。正式版依查詢與事件更新，不能從圖片檔名反推 API 契約。
- **原型專用** 原型的點擊區座標只供比對畫面，產品使用正常排版和語意化控制項。

<a id="layout"></a>
## 1. 版面與元件

| 代碼 | 裝置 | CSS 視窗 | 像素倍率 | PNG 尺寸 | 結果版型 |
|---|---|---:|---:|---:|---|
| `desktop` | 桌面 | 1440 × 900 | 1.5 | 2160 × 1350 | 280 px 側欄、80 px 工具列、表格 |
| `landscape` | 平板橫向 | 1194 × 834 | 2 | 2388 × 1668 | 250 px 側欄、78 px 工具列、緊湊表格 |
| `tablet` | 平板直向 | 834 × 1194 | 2 | 1668 × 2388 | 84 px 工具列、雙層列表 |
| `mobile` | 手機 | 390 × 844 | 3 | 1170 × 2532 | 78 px 頁首、單欄列表、底部操作列 |

表中數字是比對基準。響應式斷點見 [ADR 0014](adr/0014-liquid-glass-phase-two.md)，依可用寬度決定，改變版型時保留查詢、篩選、排序、檢視書店及外觀。`tablet` 專指直向。左右方向皆以使用者視角為準。

### 1.1 首頁

| 元件 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|
| 外觀、下載 App | 右上，外觀 → App Store → Google Play | 同桌面 | 同序，靠右 | 右上緊湊橫排，兩枚徽章都保留 |
| 品牌與搜尋 | 中央原版 Logo、台灣電子書搜尋、搜尋框 | 同桌面 | 中央垂直排列 | 中央單欄，搜尋框接近全寬 |
| 搜尋欄 | 輸入書名、關鍵字或 ISBN，右端為搜尋鍵 | 同桌面 | 同桌面 | 同列右端圓形搜尋鍵 |
| 篩選書店、排序 | 搜尋框下方並排，左篩選、右排序 | 同桌面 | 同桌面 | 維持雙按鈕，顯示選取摘要 |
| 查看支援書店 | 篩選列下方置中，預設收合 | 同桌面 | 同桌面 | 同桌面 |
| X、GitHub | 底部中央同一膠囊，左 X、分隔線、右 GitHub | 同桌面 | 同桌面 | 同一列，無角落旗標 |
| 篩選、排序、支援書店 | 中央彈窗 | 中央彈窗 | 中央彈窗 | 窄版中央彈窗，長清單保留關閉與底部操作 |
| 外觀選單 | 外觀圖示下方 | 同桌面 | 同桌面 | 圖示下方，往左收進視窗內 |

**視覺基準** 兩種外觀共用寫實書架。原版蒂芬妮綠底、咖啡色書本與放大鏡 Logo 維持不變。淺色版書架使用已調低亮度的版本。霧面玻璃直接套用於輸入框、各按鈕與彈窗。表單背後不加整片玻璃。彈窗分標題、內容、操作區，次要動作與主要動作清楚分隔。

### 1.2 搜尋結果

| 元件 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|
| 品牌、返回 | 左側欄頂部 Logo，收合後移入頁首 | 同桌面 | 頁首左側 Logo | 左上 Logo，右側主要標題顯示搜尋詞 |
| 切換書店 | 左側欄及工具列左側書店名稱，收合後仍可用名稱開啟 | 同桌面 | 頁首左側店名、箭頭與筆數 | 搜尋詞下方的書店／筆數副標 |
| 書店清單 | 側欄常駐，可收合。另有左上浮層 | 同桌面 | 左上浮層，無常駐側欄 | 底部面板，底端「查看全部結果」 |
| 搜尋 | 工具列最右，顯示 ⌘ K 提示 | 工具列最右，編輯時出現鍵盤 | 工具列右側，編輯時出現鍵盤 | 底部左側搜尋欄，捲動後縮成放大鏡，編輯時在鍵盤上方 |
| 篩選與排序 | 搜尋欄左邊，文字與圖示 | 同桌面 | 搜尋欄左側圖示，條件摘要在工具列下方 | 右下獨立按鈕，不是看全部時按鈕是綠色並更新頁首副標（見 3.3） |
| 更多操作 | 篩選右側、搜尋欄左側的 ⋯ | 同桌面 | 與篩選共用膠囊右半部 | 頁首右上 ⋯ |
| 回到頂端 | 捲動後在篩選左方，向上箭頭加頂線 | 同桌面 | 同桌面 | 捲動後位於左下，右側保留搜尋與篩選 |
| 結果項目 | 封面、書名與作者、書店、右對齊價格或外連 | 同欄位，縮小間距 | 左封面，中間上書名作者、下書店，右價格 | 左封面，右書名與作者，下排書店與價格／外連 |
| 選單與彈窗 | 篩選入口、排序、更多為浮層，篩選書店、分享、下載為中央彈窗 | 同桌面 | 同桌面，下載彈窗含兩枚徽章 | 底部面板，保留關閉與操作區 |
| 載入、空白、錯誤 | 結果區中央。部分失敗提示在結果列上方 | 同桌面 | 主清單上方或中央 | 標題下方提示或清單中央，搜尋仍可用 |

結果頁只放 Logo。價格欄標題沒有排序鍵。分享只在「更多操作」。目前沒有常駐底部導覽列，手機底部為搜尋與篩選工具列。`tabs` 指書店切換面板。

<a id="flows"></a>
## 2. 操作流程

### 2.1 從首頁開始

1. `social` 是預設首頁。輸入搜尋詞，可先選書店和排序。按「查看支援書店」開 `stores`，顯示數量、商店與外連，不列「服務中」。關閉後保留原條件。
2. `filter` 可全選、取消全選、套用。原型的「重設」改叫「取消全選」（#210），按下去取消全部勾選；一家都沒選時不能套用，提示「請選擇至少一家書店。」。`sort` 提供綜合排序、價格由低至高、價格由高至低。套用後回到首頁摘要 `applied`。取消或關閉只丟棄本次彈窗草稿。
3. 按放大鏡或送出表單，將搜尋詞、已套用的書店範圍及排序一起帶入結果頁。原型點搜尋框會預填示例，正式輸入欄要接受自由輸入。
4. 結果頁點 Logo 回首頁。預覽以 `social` 重開首頁，外觀持續有效。

### 2.2 修改搜尋與瀏覽

1. 點搜尋欄或縮小後的放大鏡，選取既有搜尋詞。桌面顯示 ⌘ K 提示。手機和平板使用系統鍵盤。清除鍵只清空草稿，輸入中不查詢各店。
2. 取消或 Esc 恢復上次已送出的詞、結果、條件與捲動位置。送出才開始下一輪查詢。編輯期間若有輸入法組字，建議等組字結束後再處理 Enter。離開編輯後焦點回到搜尋欄；手機捲動時搜尋欄縮成放大鏡，焦點就在放大鏡。有系統鍵盤的裝置，焦點在搜尋欄的外框而不在輸入欄，鍵盤才會收起（#222）。
3. 清單捲動後顯示回頂鍵。按下只改變捲動位置，保留目前書店、排序與範圍。書封載入失敗顯示書本占位圖，保留其餘資料。
4. 結果列有價格時顯示幣別、金額及外連。沒有價格但有商品連結時使用「至書店查價」（#192）。不要將缺價轉為 0 元。金額有小數時照實顯示，整數不加小數（#224）。
5. 編輯時顯示最近搜尋（`recent`、`suggest`、`erase`，#29），只有結果頁有。空白時列最近的，有字時標題改「符合的紀錄」，只比對本機紀錄（包含、不分大小寫），不查詢。最多顯示 5 筆，存 20 筆；沒有可列的就不顯示。點一筆等於送出那個關鍵字，× 刪一筆，全部清除前要確認。首頁與結果頁送出的搜尋才記，重試與開啟分享連結不記；只記關鍵字，存在這個瀏覽器（[ADR 0005](adr/0005-state-split-query-url-context.md)）。

### 2.3 更多操作、分享與外觀

| 動作 | 介面與結果 |
|---|---|
| 開啟 `more` | 依序為「分享搜尋結果」、「下載 App」、「外觀」。原位置不另放分享鍵。沒有搜尋紀錄可分享時（搜尋進行中、搜尋失敗、分享連結失效），不列「分享搜尋結果」。 |
| 分享 `share` | 提供 Facebook、LINE、LinkedIn、Reddit、Telegram、X、可選取的連結與複製鍵。連結只有 `/searches/{id}` 與有效的 `order`，不帶網址裡其他的參數（#224）。 |
| 複製成功 `copied` | 原按鈕圖示變勾。無額外成功文案或浮動通知。建議為讀屏提供狀態說明。 |
| 複製失敗 `denied` | 保留連結及複製鍵，顯示手動複製提示，可再次嘗試。 |
| 開啟失效分享 `expired` | 顯示找不到紀錄與「回首頁搜尋」。正式版依按鈕文案導回首頁，即使原型點擊區只回固定清單。 |
| 下載 `app` | 顯示 App Store 與 Google Play。各徽章指向對應商店，完成或關閉回來源。 |
| 變更外觀 | 首頁按鈕開啟選單，結果頁在 `more` 直接選擇。太陽為淺色、月亮為深色、螢幕為跟隨系統。選中項使用綠色底。 |
| 提高對比 | 三個選項下方的開關（原型沒有，#203 新增），獨立於深淺色，可與三種外觀任意組合。開啟後換成符合 WCAG AA 的顏色，版面不變。切換時選單不收起。關閉時軌道比選項的底色深、有一圈邊（#210），看得出是開關；開啟時是選中項的綠色。 |

外觀偏好和實際配色分開保存。正式版初次使用是跟隨系統，記憶鍵為 `theme`（原型是深色與 `ebook-lover.appearance`）。選 `system` 時依 `prefers-color-scheme: dark` 決定實際配色。系統改色時更新畫面並保留螢幕圖示及選中項。手動深淺色不跟著系統切換。外觀變更不重新搜尋、不清除草稿或改變書店。

**提高對比**（[ADR 0014](adr/0014-liquid-glass-phase-two.md#色票)）：預設外觀照原型的顏色。開關打開時，原型裡不到或接近 WCAG AA 的顏色換成調整後的值，只換語意色，照片、Logo 與書封不變。訪客沒有手動切換時，開關跟著系統的 `prefers-contrast: more`，系統改變時即時跟著變；手動切換後記住選擇（儲存鍵 `contrast`），不再跟系統。和外觀一樣在第一次畫面前就套用，切換不重新搜尋、不清除草稿或改變書店。

### 2.4 載入動畫分工與預覽

[線上預覽](https://ebook-lover-design-review.lemon5920.chatgpt.site/#spinners) · [mini-spines.svg](https://ebook-lover-design-review.lemon5920.chatgpt.site/mini-spines.svg) · [book-street.svg](https://ebook-lover-design-review.lemon5920.chatgpt.site/book-street.svg) · [線上首次搜尋](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-loading.webp) · [手機淺色逐店重試](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-retry-kobo.webp)

| 觸發 | 原型情境 | 放置與結束條件 |
|---|---|---|
| 首頁送出、改詞重查、全部失敗後重試 | `loading` | Book Street 位於結果區搜尋提示上方。寬版側欄整份書店清單變淡，和 `error`、`expired` 一樣（#224）。舊書本圖示及固定進度條移除。完成後轉入結果、空白或錯誤。 |
| 查詢時開啟切換書店、批次重試 | `busy` | 迷你書脊位於側欄及書店選單右端筆數位置。只在等待中的店顯示，已有結果的店保留數字。 |
| 從單店錯誤點重試 | `retry-{id}` | 中央重新查詢提示使用 Book Street，側欄目標店使用迷你書脊，其餘店的狀態不變。完成時顯示實際筆數或警告。 |

**原型專用頁面** 「載入動畫」預設播放左側 Book Street。僅在手動選擇時切換，選定的動畫會持續循環。迷你書脊為四根書脊依序起伏，1.5 秒一輪。系統要求減少動態時預設靜止。正式產品依位置使用固定款式。

**元件介面建議** `BookStreetSpinner` 接受選填的 `color`。不傳值時 SVG 的 `stroke` 使用預設 `#78EAD3`。淺色傳入 `#007669`。系統模式按當下實際配色選色。變更顏色不重發查詢。

```css
.book-street { display: block; width: min(220px, 54vw); aspect-ratio: 348 / 204; }
.mini-spines { width: 48px; flex: none; }
.book-street svg { display: block; width: 100%; height: auto; }
[data-theme="light"] :is(.book-street,.mini-spines) { --book-street-color: #007669; }
```

- 將 `color` 傳給宿主的 `--book-street-color`。原型將 SVG 內嵌在各自的 Shadow DOM，隔離每個實例的 `#roof` 裁切路徑與動畫樣式。外部 `img` 無法直接繼承頁面自訂屬性。改用一般 inline SVG 時，每個實例的 ID 和引用須成對改成唯一值。
- 保留原檔 `viewBox="-174 -162 348 204"` 和 6 秒循環。清單用獨立的 mini-spines.svg，填色共用同一變數。淺色版已選取的深綠列以淺底襯托書脊。禁止疊加旋轉或進度條。保留 SVG 內建 `prefers-reduced-motion: reduce` 靜態構圖。主提示使用 `role="status"`，重複圖示隱藏於輔助技術，書店列提供可讀的查詢狀態。
- 原型中由操作進入首次搜尋或單店重試，約 3 秒後切換範例結果，減少動態時約 0.9 秒。從情境清單或專屬連結直接開啟則持續停留，便於檢視完整循環。正式版以請求結束為準，無需等待動畫播完。原型圖是靜態取樣，請用互動預覽檢查動作。
- 驗收涵蓋 4 種尺寸 × 2 種外觀 × 9 個情境（首次搜尋、切換書店等待中、7 個單店重試）。核對線條色、動畫時間推進、圖示邊界及結束後移除。另測 `error → loading`、`unavailable → retry-kobo → done-kobo` 與系統減少動態。

<a id="stores"></a>
## 3. 書店與排序

### 3.1 四個入口的責任

| 入口 | 管理的資料 | 套用後的影響 |
|---|---|---|
| 首頁「查看支援書店」 | 可瀏覽的書店目錄 | 外連或關閉，搜尋條件不變 |
| 「篩選書店」 | 要查詢的書店集合，可多選 | 首頁先保存條件，結果頁變更範圍後重新查詢 |
| 側欄或頁首「切換書店」 | 此次查詢的全部結果或單一店 | 只改變正在看的結果，不重新查詢，不改多選集合 |
| 「排序方式」 | 綜合、價格升冪、價格降冪 | 在既有資料上排序，保留書店範圍和檢視書店 |

結果頁 `options` 只含篩選書店和排序方式。從單店返回全部，指回到**本次範圍內**的全部結果。若新範圍排除目前檢視的店，建議回到該範圍的全部結果。

### 3.2 側欄、切換面板共用的狀態

先判斷服務資格，再判斷查詢範圍，最後讀取各店回應。原型以 `isOnline && status === 'Active'` 示範服務資格，以單次回應的 `isOkay` 判斷成功。接正式 API 前須核對欄位。

| 條件 | 篩選書店 | 側欄與切換書店 | 選取後 |
|---|---|---|---|
| 目前非服務中 | 顯示但停用。內容區頂端提示「無法勾選的書店目前暫停服務。」 | 不列入，見 `offlist` | 不發出請求 |
| 可用但未選取 | 可勾選 | 不列入，見 `limited` | 套用新範圍後才加入 |
| 已選，查詢中 | 保持可用資格 | 迷你書脊，見 `busy` | 等待，不重複送出 |
| 成功，筆數大於 0 | 同上 | 顯示實際筆數 | 顯示該店結果 |
| 成功，筆數為 0 | 同上 | 顯示數字 0 | 單店空白 `none`，可回全部 |
| 單次查詢失敗 | 同上，仍可選 | 橘色警告三角形 | 進入該店失敗畫面，可單獨重試 |

不使用「－」表示未選、停服或失敗。總數依已成功取得的結果計算。部分失敗仍保留成功的結果並提供重試。失效分享的資料未知，不能假裝已成功查到 0 筆。

**書店列表未知時**（#221）：篩選書店與支援書店的內容都來自書店列表。原型沒有列表讀取中與讀不到的畫面，決定如下。

| 狀態 | 「篩選書店」「支援書店」彈窗 | 摘要與續搜 |
|---|---|---|
| 讀取中 | 「正在取得書店列表」「請稍候。」 | 紀錄裡的書店不當成選取：摘要是「篩選與排序」、標題「全部書店」，再搜尋是全部書店 |
| 讀不到 | 「暫時無法取得書店列表」「請稍後重試。」與「重試」 | 同上 |
| 取得 | 列出書店。清單在打開的彈窗裡直接補上 | 紀錄的書店少於全部可用的書店時，才顯示「已選 N 間」 |

- 兩種未知狀態都不顯示間數、停服提示與套用按鈕，只能關閉或重試。讀不到之後再打開彈窗，會自動重讀一次。
- 搜尋紀錄只記下查了哪些書店，沒有列表就分不出是全部還是部分。所以部分書店的紀錄在列表未知時也顯示成全部。網址 `?bookstores=` 是明確的選取，不受影響。

### 3.3 寬版摘要

適用於桌面及平板橫向。依序取「非綜合排序」、「非全部範圍」，有兩項才加分隔線。`N` 是勾選店數，與目前檢視的單店或結果筆數無關。

| 範圍 | 排序 | 顯示 | 情境 |
|---|---|---|---|
| 全部 | 綜合 | 篩選與排序 | `all` |
| 全部 | 低至高 | 價格由低至高 | `asc` |
| 已選 3 間 | 綜合 | 已選 3 間 | `filtered` |
| 已選 3 間 | 低至高 | 價格由低至高 ｜ 已選 3 間 | `filtered-asc` |
| 已選 3 間 | 高至低 | 價格由高至低 ｜ 已選 3 間 | `filtered-desc` |

原圖使用半形直線（U+007C）作分隔。直向平板使用可移除的摘要標籤。手機副標使用「低價優先」、「高價優先」或「已選 N 間」搭配筆數。兩種窄版在組合條件下的摘要見下面「窄版的摘要」（#196），選單內仍能讀取兩項條件。

**手機的篩選鈕**（#210）：「目前不是看全部」就是綠色，和首頁一致（首頁只選一家書店時按鈕是亮的，到了結果頁也要亮）。下列任一成立時是綠色：正在看單一書店（切換書店選了某一家）、搜尋範圍不是全部書店、排序不是綜合排序。看全部、書店全選而且是綜合排序時不是綠色。平板直向的篩選鈕照原型，只看範圍與排序。

**放不下時**（#197）：原型的寬版只有 1440 與 1194px，兩種都放得下。視窗更窄、兩項都套用、又出現回頂鍵時，書店名稱與筆數一律完整，依序由這兩處讓出空間：

1. 搜尋欄變窄。⌘ K 提示在搜尋欄不到 200px 時收起。
2. 視窗不到 1100px 時，兩項都套用的摘要用手機的短標籤：`低價優先 | 已選 3 間`。讀屏與選單仍是完整名稱。

**窄版的摘要**（#196）：原型沒有平板直向與手機同時套用範圍和排序的圖，決定如下。

| 版面 | 只有範圍 | 只有排序 | 兩者都有 |
|---|---|---|---|
| 平板直向（頁首下方的標籤） | `已選 N 間書店 ×` | `價格由低至高 ×` | 兩個標籤並排，範圍在前，各自移除 |
| 手機（頁首副標） | `已選 N 間 · 56 筆` | `低價優先 · 56 筆` | `低價優先 · 已選 N 間 · 56 筆` |

- 排序在手機副標排第一，和寬版摘要的順序相同；價格由高至低是 `高價優先`。手機正在看單一書店時，副標是書店全名與筆數，條件看綠色的篩選鈕與選單。
- 平板直向移除範圍標籤等於套用全部書店，會重新查詢；移除排序標籤只重新排列。移除後焦點回到篩選鈕。
- 三種版面的「篩選與排序」選單都固定顯示兩項目前的值。

### 3.4 底色與 logo 的形狀

Jerry 在 #230 的決定。原型的圖是靜態的，沒有滑鼠移上與鍵盤聚焦的樣子。

- **工具列併排的兩顆按鈕**（篩選與排序、更多操作）：底色填滿自己那一半，靠分隔線的一側是直角，外側的圓角跟著膠囊。滑鼠移上、選單打開時的底色與焦點框都是這個形狀。
- **「篩選與排序」與「更多操作」選單的列**：整個選單的第一項上面兩角、最後一項下面兩角是圓角，和選單的外框同心（外框圓角減去邊框與內距，13px）。「更多操作」的最後是外觀，所以「下載 App」是直角。
- **手機「切換書店」的 logo**：26 × 26px 正方形。原型是 26 × 17px，會把 logo 壓扁，不照做。

<a id="machine"></a>
## 4. 狀態機

以下是由操作規則整理出的建議實作模型。圖檔代碼是狀態的視覺範例。以 `filtered-asc` 為例，它是範圍與排序的組合，不需要另存第三個欄位。各狀態機共享同一份已送出條件。

| 狀態區 | 建議資料 | 生命週期 |
|---|---|---|
| 頁面 | `home / results` | 搜尋、回首頁、開啟分享連結 |
| 搜尋 | `committedQuery`、`draftQuery`、`editing`、捲動錨點 | 開始編輯複製已送出值，取消還原，送出才提交。點別處離開編輯會保留草稿，搜尋欄繼續顯示還沒送出的字，再次編輯時接著改（#195） |
| 書店與排序 | `scope = all 或店 ID 集合`、`view = all 或單店 ID`、`sort = default / asc / desc` | 篩選影響請求，切店和排序只影響呈現 |
| 請求 | `requestId`、每店 `pending / success / failed`、結果及筆數 | 新搜尋建立新批次，重試只更新指定店 |
| 浮層 | `overlay`、`origin`、篩選／排序草稿、`copyState` | 記錄來源，關閉恢復焦點，退出分享後重設複製狀態 |
| 顯示 | `layout`、`sidebarCollapsed`、`scrollOffset` | 改尺寸保留業務資料，浮層按新位置重排（換版型時的規則見 4.3）。`sidebarCollapsed` 存在瀏覽器（儲存鍵 `sidebar`，#210），重新整理、再次搜尋、回首頁再回來都維持 |
| 外觀 | `preference = dark / light / system`、`systemDark` | 跨頁保留偏好，實際色彩由兩者推導 |
| 對比 | `contrast = more / normal`（沒選時是空的）、`systemContrast` | 跨頁保留選擇；沒選時由 `systemContrast` 決定，與外觀互不影響 |

### 4.1 搜尋與結果生命週期

```mermaid
stateDiagram-v2
    [*] --> Home
    Home --> Loading : 送出搜尋
    Home --> Expired : 開啟失效分享
    Expired --> Home : 回首頁搜尋
    Loading --> Ready : 有結果且全部完成
    Loading --> Empty : 全部成功且合計為零
    Loading --> Partial : 部分失敗
    Loading --> Error : 全部失敗
    Error --> Loading : 重試
    Empty --> Editing : 修改搜尋條件
    Ready --> Editing : 點搜尋
    Partial --> Editing : 點搜尋
    Editing --> Previous : 取消並恢復快照
    Editing --> Loading : 送出新詞
    Ready --> Loading : 套用新範圍
    Partial --> Loading : 套用新範圍
    Partial --> Partial : 重試部分店且仍有失敗
    Partial --> Ready : 恢復且有資料
    Partial --> Empty : 恢復且合計為零
```

每次送出搜尋都是新批次，和之前同一個關鍵字、同一個範圍也一樣（#220）：從首頁送出、在結果頁送出不同於目前紀錄的關鍵字或範圍、搜尋失敗後重試，都重新查詢並顯示 `loading`。例外是在結果頁送出和目前紀錄完全相同的設定，以及同一份搜尋還在跑時再送一次，兩者都不重查。上一頁、下一頁、重新整理與分享連結讀原本的紀錄，不重查；搜尋還在跑時離開再回來，接著等同一次查詢；回到請求失敗的搜尋仍是 `error`，按重試才重查。

`Previous` 代表編輯前的快照，包含來源頁、當時結果及捲動位置。圖中省略全域動作，結果頁點 Logo 可回首頁，外觀和版型改變不推動搜尋生命週期。單店檢視是結果的投影，例如全部有 56 筆而某店是 0 筆時，整體仍為 `Ready`，單店畫面為 `none`。

| 目前狀態 | 事件／條件 | 下一步與副作用 |
|---|---|---|
| 瀏覽 `all / scroll / store` 等 | 開始編輯 | `focus`，保存來源，選取原詞 |
| `focus / type` | 清空／輸入 | `clear / type`，只更新草稿 |
| 編輯中 | 取消／Esc | 回來源，`scroll → focus → cancel` 為捲動示例 |
| 編輯中 | 瀏覽器的上一頁／下一頁 | 離開編輯、捨棄草稿，直接顯示那一筆紀錄的結果（#222） |
| 編輯中 | 換版型 | 仍在編輯，草稿、取消與 Esc 還原都有效，焦點在新版型的搜尋欄（#222） |
| 編輯中或首頁 | 有效搜尋送出 | 先去掉關鍵字前後的空白，直接開帶空白的網址也一樣。`loading`，收起鍵盤，開始新批次，新清單由頂端顯示。例外：結果頁送出沒改的關鍵字（只多了前後空白也算）不重查，回到原本的位置（#195、#224） |
| 查詢中 | 開書店清單 | `busy`，完成後更新數字或警告 |
| 查詢結束 | 有失敗且有成功 | `partial`，即使成功店都回 0 也應揭露未完成的店 |
| 查詢結束 | 全部成功且無結果 | `empty`，書店清單為 `emptylist` |
| 查詢結束 | 全部失敗 | `error`，可用同一條件重試 |
| 有效結果 | 改排序／切店／回頂 | 本機重排／投影／捲動，請求批次不變 |

### 4.2 逐店查詢與重試

```mermaid
stateDiagram-v2
    [*] --> Excluded
    Excluded --> Pending : 服務可用且納入本次搜尋
    Pending --> Positive : 成功且有結果
    Pending --> Zero : 成功但為零
    Pending --> Failed : 本次失敗
    Failed --> Pending : 只重試該店
    Positive --> Pending : 新一輪搜尋
    Zero --> Pending : 新一輪搜尋
    Pending --> Excluded : 範圍移除或停服
```

- `Excluded` 可由停服或未選造成。兩者在篩選彈窗的可操作性不同。新批次建立時，對全部店重新判斷資格。
- 點警告先看單店錯誤。Kobo 以 `unavailable` 命名，其他店為 `fail-{id}`。點重試進 `retry-{id}`。若再次失敗回原錯誤，成功有資料回單店清單，成功無資料參考 `done-{id}`。
- 重試的結論（#199，見 [ADR 0014](adr/0014-liquid-glass-phase-two.md#尚待確認的結論)）：分享、重新整理與離開後再回來，都是重試前的搜尋紀錄。批次重試時提示留在原位，改說正在重新查詢幾間書店，不自動打開切換書店；只有等待中的店顯示迷你書脊。全部失敗時重試顯示 `loading`。重試的回應裡沒有的店（例如剛停服）仍是失敗，下一次搜尋才重新判斷資格。重試的請求送不出去（例如離線）時不等連線恢復，幾秒後回到失敗，可以再重試。
- 建議以查詢批次及各店嘗試序號忽略過期回應。重試以店 ID 替換結果，重新計算總數及排序，避免重複累加。預覽中的固定延遲和 0 筆示意不代表真實 API 結果。

### 4.3 浮層與外觀事件

| 來源 | 動作 | 轉移規則 |
|---|---|---|
| 首頁／結果 `options` | 開 `filter` 或 `sort` | 建立草稿。全選只包含可用店，取消全選清空草稿。關閉、取消、Esc 不提交。 |
| `filter` | 套用 | 提交範圍，保留排序。結果頁範圍有變才重查。草稿是空的時不提交，提示「請選擇至少一家書店。」。 |
| `sort` | 選取或套用 | 提交排序，保留範圍。原型點列即跳圖。建議正式版選列只改草稿，按「套用排序」才提交。 |
| 側欄／`tabs` | 選全部、指定店、警告 | 切換 `view` 或顯示該店錯誤，`scope` 不變。手機的篩選鈕跟著 `view` 變色（3.3）。手機的底部面板打開時，焦點在正在看的店，否則在第一家可選的店；沒有搜尋紀錄（`error`、`expired`）時沒有店可選，焦點在關閉鈕。單店畫面的「查看全部結果」按下後消失，焦點移到結果開頭，和「重試」一樣（#223）。 |
| `more` | 選 `share` 或 `app` | 開啟對應彈窗，記錄返回來源。 |
| `share` | 複製 → 成功／失敗 | `idle → copying → copied / denied`。失敗可再試。 |
| 最近搜尋 | 清除 | 編輯中才有。開 `erase` 確認，搜尋欄仍在編輯；取消、關閉、Esc 保留紀錄，焦點回到「清除」；「全部清除」後焦點回到搜尋欄（#29）。 |
| 首頁外觀／`more` | 選淺色、深色、系統 | 更新偏好及實際配色。首頁收起選單，結果頁保持更多面板供確認。 |
| 任一頁 | 系統外觀變更 | 僅 `preference = system` 才改色。 |
| 首頁外觀／`more` | 切換提高對比 | 記住 `contrast`，更新顏色，選單不收起。偏好與實際配色不變。 |
| 任一頁 | 系統對比變更（`prefers-contrast`） | 僅在沒有手動選擇 `contrast` 時改變，開關跟著顯示。 |
| 任一浮層 | 關閉 | 建議先關最上層、還原觸發鈕焦點，再處理下層返回。 |
| 任一浮層 | 換版型 | 仍開著，換成新版型的樣式與位置，篩選與排序的草稿還在，焦點在浮層內（#222）。 |

**換版型時**（#222）：

- 同時只有一個浮層，由結果頁記住是哪一個和它的草稿，不屬於任何版型。新版型準備好之前，畫面留在原本的版型，所以浮層不會消失再出現。
- 寬版的側欄展開時沒有「切換書店」浮層：從較窄的版型換過來時，改由側欄接手，焦點在正在看的書店，之後換回較窄的版型不再自己打開。側欄收合時浮層仍開著。

<a id="tests"></a>
## 5. 驗收路徑

四種尺寸都跑下列流程。可直接在索引點開特定情境。涉及實際請求、鍵盤、分享及動態資料時，請在實作中測試，不以預覽能跳圖當作通過。

| 編號 | 起點與操作 | 可觀察的通過條件 |
|---|---|---|
| A | 首頁選三店、低價優先、送出 | 兩條件保留，寬版顯示兩段摘要，清單僅含範圍內結果 |
| B | `scroll → focus → clear → type` 後取消 | 發出 0 次新查詢，舊詞、檢視店和捲動位置還原 |
| C | 從 `limited` 點單店再回全部 | 清單只列三店，其他店不顯示破折號，切換不查詢 |
| D | `offline-demo`、`offlist`、`emptylist`、`busy` 逐一比對 | 停服停用且從切店移除、0 筆仍顯示 0、查詢中有迷你書脊 |
| E | `partial → unavailable → retry-kobo` | 只對 Kobo 重試，其他店結果不清空。另測成功非零及再次失敗 |
| F | 搜尋 A 後送出 B，讓 A 較晚完成 | 最終只顯示 B 的詞、清單、筆數與狀態 |
| G | `more → share`，各測一次複製成功與拒絕 | 成功只改勾，失敗可手動複製。工具列沒有第二個分享鍵 |
| H | 首頁選系統 → 搜尋 → 改系統配色 → 在更多改深色 → 回首頁 | 系統模式即時跟隨，手動模式保持，重載後偏好仍在 |
| I | 平板直向開 `app`，旋轉為橫向，再切成手機寬度 | 兩個下載徽章可見，搜尋條件不變，操作區不被鍵盤或安全區遮擋 |
| J | 操作首頁、彈窗及更多選單 | 圖示有可辨識名稱，鍵盤可選取，關閉回到觸發處，狀態不用顏色單獨表達 |
| K | 系統要求提高對比 → 開首頁 → 手動關掉 → 重載 → 搜尋 | 第一個畫面就是提高對比的顏色；手動關掉後重載與結果頁都維持預設顏色，系統再改也不變 |

**尚待確認**（結論與負責的票見 [ADR 0014](adr/0014-liquid-glass-phase-two.md#尚待確認的結論)） 精確 RWD 斷點、無選店時套用規則、窄版複合摘要、缺價與跨幣別排序、分享連結包含哪些條件及有效期、歷史紀錄啟用時程。若工作涉及這些分支，先核對現有產品或 API，再記錄決策。

<a id="images"></a>
## 6. 原圖索引

每個儲存格依序連到深色與淺色畫面（線上原型的單張 WebP，原圖為 PNG）。外觀為 `system` 的連結（`appearance/system-*`）會依看稿者自己的系統配色顯示深色或淺色版本。外觀選單的「深／淺」表示當下生效的顏色。表內「無獨立圖」代表原型未提供該尺寸的獨立情境，不代表功能停用。

| 目錄 | 路徑規則 | 用途 |
|---|---|---|
| `home/` | `{dark或light}-{裝置}-{情境}.webp` | 首頁 48 張 |
| `png/`、`day/` | `{裝置}-{情境}.webp` | 深、淺色搜尋結果各 230 張 |
| `appearance/` | `{偏好}-{生效配色}-{裝置}-{情境}[-open].webp` | 外觀選單展開、系統模式首頁與更多操作共 56 張 |

### 6.1 首頁

| 代碼 | 畫面 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|---|
| `social` | 預設首頁 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-desktop-social.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-desktop-social.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-landscape-social.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-landscape-social.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-tablet-social.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-tablet-social.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-mobile-social.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-mobile-social.webp) |
| `applied` | 已套用條件 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-desktop-applied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-desktop-applied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-landscape-applied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-landscape-applied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-tablet-applied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-tablet-applied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-mobile-applied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-mobile-applied.webp) |
| `filter` | 篩選書店 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-desktop-filter.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-desktop-filter.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-landscape-filter.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-landscape-filter.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-tablet-filter.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-tablet-filter.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-mobile-filter.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-mobile-filter.webp) |
| `sort` | 排序方式 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-desktop-sort.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-desktop-sort.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-landscape-sort.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-landscape-sort.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-tablet-sort.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-tablet-sort.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-mobile-sort.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-mobile-sort.webp) |
| `stores` | 支援書店 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-desktop-stores.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-desktop-stores.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-landscape-stores.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-landscape-stores.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-tablet-stores.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-tablet-stores.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-mobile-stores.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-mobile-stores.webp) |
| `offline-demo` | 停服不可選 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-desktop-offline-demo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-desktop-offline-demo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-landscape-offline-demo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-landscape-offline-demo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-tablet-offline-demo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-tablet-offline-demo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/dark-mobile-offline-demo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=home/light-mobile-offline-demo.webp) |

### 6.2 外觀選單與系統模式

| 代碼 | 畫面 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|---|
| `social` | 手動配色，選單展開 · 預設首頁 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/dark-dark-desktop-social-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/light-light-desktop-social-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/dark-dark-landscape-social-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/light-light-landscape-social-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/dark-dark-tablet-social-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/light-light-tablet-social-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/dark-dark-mobile-social-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/light-light-mobile-social-open.webp) |
| `social` | 跟隨系統，選單展開 · 預設首頁 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-desktop-social-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-desktop-social-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-landscape-social-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-landscape-social-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-tablet-social-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-tablet-social-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-mobile-social-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-mobile-social-open.webp) |
| `social` | 跟隨系統，選單收起 · 預設首頁 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-desktop-social.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-desktop-social.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-landscape-social.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-landscape-social.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-tablet-social.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-tablet-social.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-mobile-social.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-mobile-social.webp) |
| `applied` | 手動配色，選單展開 · 已套用條件 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/dark-dark-desktop-applied-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/light-light-desktop-applied-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/dark-dark-landscape-applied-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/light-light-landscape-applied-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/dark-dark-tablet-applied-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/light-light-tablet-applied-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/dark-dark-mobile-applied-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/light-light-mobile-applied-open.webp) |
| `applied` | 跟隨系統，選單展開 · 已套用條件 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-desktop-applied-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-desktop-applied-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-landscape-applied-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-landscape-applied-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-tablet-applied-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-tablet-applied-open.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-mobile-applied-open.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-mobile-applied-open.webp) |
| `applied` | 跟隨系統，選單收起 · 已套用條件 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-desktop-applied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-desktop-applied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-landscape-applied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-landscape-applied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-tablet-applied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-tablet-applied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-mobile-applied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-mobile-applied.webp) |
| `more` | 跟隨系統，更多操作 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-desktop-more.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-desktop-more.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-landscape-more.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-landscape-more.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-tablet-more.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-tablet-more.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-dark-mobile-more.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=appearance/system-light-mobile-more.webp) |

### 6.3 搜尋與瀏覽

| 代碼 | 畫面 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|---|
| `all` | 全部結果 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-all.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-all.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-all.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-all.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-all.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-all.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-all.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-all.webp) |
| `store` | 單一書店 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-store.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-store.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-store.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-store.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-store.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-store.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-store.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-store.webp) |
| `scroll` | 捲動瀏覽 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-scroll.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-scroll.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-scroll.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-scroll.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-scroll.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-scroll.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-scroll.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-scroll.webp) |
| `focus` | 點搜尋・編輯原詞 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-focus.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-focus.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-focus.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-focus.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-focus.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-focus.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-focus.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-focus.webp) |
| `clear` | 清空輸入 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-clear.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-clear.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-clear.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-clear.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-clear.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-clear.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-clear.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-clear.webp) |
| `type` | 輸入新關鍵字 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-type.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-type.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-type.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-type.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-type.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-type.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-type.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-type.webp) |
| `loading` | 送出搜尋 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-loading.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-loading.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-loading.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-loading.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-loading.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-loading.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-loading.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-loading.webp) |
| `cancel` | 取消・回原位置 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-cancel.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-cancel.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-cancel.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-cancel.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-cancel.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-cancel.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-cancel.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-cancel.webp) |

### 6.4 書店範圍與排序

| 代碼 | 畫面 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|---|
| `options` | 篩選與排序 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-options.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-options.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-options.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-options.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-options.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-options.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-options.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-options.webp) |
| `tabs` | 切換書店 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-tabs.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-tabs.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-tabs.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-tabs.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-tabs.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-tabs.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-tabs.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-tabs.webp) |
| `filter` | 篩選書店 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-filter.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-filter.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-filter.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-filter.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-filter.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-filter.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-filter.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-filter.webp) |
| `offline-demo` | 停服不可選 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-offline-demo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-offline-demo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-offline-demo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-offline-demo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-offline-demo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-offline-demo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-offline-demo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-offline-demo.webp) |
| `filtered` | 篩選已套用 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-filtered.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-filtered.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-filtered.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-filtered.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-filtered.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-filtered.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-filtered.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-filtered.webp) |
| `sort` | 選擇排序 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-sort.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-sort.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-sort.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-sort.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-sort.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-sort.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-sort.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-sort.webp) |
| `asc` | 價格由低至高 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-asc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-asc.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-asc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-asc.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-asc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-asc.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-asc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-asc.webp) |
| `desc` | 價格由高至低 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-desc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-desc.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-desc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-desc.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-desc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-desc.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-desc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-desc.webp) |

### 6.5 更多操作、分享與下載

| 代碼 | 畫面 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|---|
| `more` | 更多操作 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-more.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-more.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-more.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-more.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-more.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-more.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-more.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-more.webp) |
| `share` | 分享結果 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-share.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-share.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-share.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-share.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-share.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-share.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-share.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-share.webp) |
| `copied` | 複製成功 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-copied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-copied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-copied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-copied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-copied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-copied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-copied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-copied.webp) |
| `denied` | 複製失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-denied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-denied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-denied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-denied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-denied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-denied.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-denied.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-denied.webp) |
| `app` | 下載 App | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-app.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-app.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-app.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-app.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-app.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-app.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-app.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-app.webp) |

### 6.6 空白與異常

| 代碼 | 畫面 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|---|
| `empty` | 查無結果 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-empty.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-empty.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-empty.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-empty.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-empty.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-empty.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-empty.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-empty.webp) |
| `none` | 此書店無結果 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-none.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-none.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-none.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-none.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-none.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-none.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-none.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-none.webp) |
| `partial` | 部分查詢失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-partial.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-partial.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-partial.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-partial.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-partial.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-partial.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-partial.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-partial.webp) |
| `unavailable` | 此書店查詢失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-unavailable.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-unavailable.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-unavailable.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-unavailable.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-unavailable.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-unavailable.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-unavailable.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-unavailable.webp) |
| `error` | 搜尋失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-error.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-error.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-error.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-error.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-error.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-error.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-error.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-error.webp) |
| `expired` | 分享紀錄失效 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-expired.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-expired.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-expired.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-expired.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-expired.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-expired.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-expired.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-expired.webp) |
| `missing` | 書封載入失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-missing.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-missing.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-missing.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-missing.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-missing.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-missing.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-missing.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-missing.webp) |

### 6.7 最近搜尋

| 代碼 | 畫面 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|---|
| `recent` | 最近搜尋 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-recent.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-recent.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-recent.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-recent.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-recent.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-recent.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-recent.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-recent.webp) |
| `suggest` | 符合的紀錄 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-suggest.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-suggest.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-suggest.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-suggest.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-suggest.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-suggest.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-suggest.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-suggest.webp) |
| `erase` | 清除確認 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-erase.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-erase.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-erase.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-erase.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-erase.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-erase.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-erase.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-erase.webp) |

### 6.8 寬版專屬畫面

| 代碼 | 畫面 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|---|
| `collapse` | 收合側欄 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-collapse.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-collapse.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-collapse.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-collapse.webp) | 無獨立圖 | 無獨立圖 |
| `filtered-asc` | 價格由低至高 ｜ 已選 3 間 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-filtered-asc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-filtered-asc.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-filtered-asc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-filtered-asc.webp) | 無獨立圖 | 無獨立圖 |
| `filtered-desc` | 價格由高至低 ｜ 已選 3 間 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-filtered-desc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-filtered-desc.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-filtered-desc.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-filtered-desc.webp) | 無獨立圖 | 無獨立圖 |

### 6.9 切換書店的各種狀態

| 代碼 | 畫面 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|---|
| `busy` | 切換書店 · 查詢中 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-busy.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-busy.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-busy.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-busy.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-busy.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-busy.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-busy.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-busy.webp) |
| `limited` | 切換書店 · 已篩選 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-limited.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-limited.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-limited.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-limited.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-limited.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-limited.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-limited.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-limited.webp) |
| `offlist` | 切換書店 · 排除停服 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-offlist.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-offlist.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-offlist.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-offlist.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-offlist.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-offlist.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-offlist.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-offlist.webp) |
| `emptylist` | 切換書店 · 無結果 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-emptylist.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-emptylist.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-emptylist.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-emptylist.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-emptylist.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-emptylist.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-emptylist.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-emptylist.webp) |

### 6.10 逐店重試與單店結果

| 代碼 | 畫面 | 桌面 | 平板橫向 | 平板直向 | 手機 |
|---|---|---|---|---|---|
| `retry-kobo` | 樂天 kobo · 重試中 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-retry-kobo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-retry-kobo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-retry-kobo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-retry-kobo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-retry-kobo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-retry-kobo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-retry-kobo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-retry-kobo.webp) |
| `done-kobo` | 樂天 kobo · 成功示意 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-done-kobo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-done-kobo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-done-kobo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-done-kobo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-done-kobo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-done-kobo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-done-kobo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-done-kobo.webp) |
| `fail-readmoo` | Readmoo 讀墨 · 查詢失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-fail-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-fail-readmoo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-fail-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-fail-readmoo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-fail-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-fail-readmoo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-fail-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-fail-readmoo.webp) |
| `retry-readmoo` | Readmoo 讀墨 · 重試中 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-retry-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-retry-readmoo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-retry-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-retry-readmoo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-retry-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-retry-readmoo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-retry-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-retry-readmoo.webp) |
| `done-readmoo` | Readmoo 讀墨 · 成功示意 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-done-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-done-readmoo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-done-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-done-readmoo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-done-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-done-readmoo.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-done-readmoo.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-done-readmoo.webp) |
| `fail-booksCompany` | 博客來 · 查詢失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-fail-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-fail-booksCompany.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-fail-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-fail-booksCompany.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-fail-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-fail-booksCompany.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-fail-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-fail-booksCompany.webp) |
| `retry-booksCompany` | 博客來 · 重試中 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-retry-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-retry-booksCompany.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-retry-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-retry-booksCompany.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-retry-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-retry-booksCompany.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-retry-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-retry-booksCompany.webp) |
| `done-booksCompany` | 博客來 · 成功示意 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-done-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-done-booksCompany.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-done-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-done-booksCompany.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-done-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-done-booksCompany.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-done-booksCompany.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-done-booksCompany.webp) |
| `fail-kindle` | Amazon Kindle · 查詢失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-fail-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-fail-kindle.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-fail-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-fail-kindle.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-fail-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-fail-kindle.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-fail-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-fail-kindle.webp) |
| `retry-kindle` | Amazon Kindle · 重試中 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-retry-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-retry-kindle.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-retry-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-retry-kindle.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-retry-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-retry-kindle.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-retry-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-retry-kindle.webp) |
| `done-kindle` | Amazon Kindle · 成功示意 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-done-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-done-kindle.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-done-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-done-kindle.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-done-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-done-kindle.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-done-kindle.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-done-kindle.webp) |
| `fail-bookWalker` | BOOKWALKER · 查詢失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-fail-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-fail-bookWalker.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-fail-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-fail-bookWalker.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-fail-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-fail-bookWalker.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-fail-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-fail-bookWalker.webp) |
| `retry-bookWalker` | BOOKWALKER · 重試中 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-retry-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-retry-bookWalker.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-retry-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-retry-bookWalker.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-retry-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-retry-bookWalker.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-retry-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-retry-bookWalker.webp) |
| `done-bookWalker` | BOOKWALKER · 成功示意 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-done-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-done-bookWalker.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-done-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-done-bookWalker.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-done-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-done-bookWalker.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-done-bookWalker.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-done-bookWalker.webp) |
| `fail-taaze` | Taaze 讀冊生活 · 查詢失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-fail-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-fail-taaze.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-fail-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-fail-taaze.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-fail-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-fail-taaze.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-fail-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-fail-taaze.webp) |
| `retry-taaze` | Taaze 讀冊生活 · 重試中 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-retry-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-retry-taaze.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-retry-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-retry-taaze.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-retry-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-retry-taaze.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-retry-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-retry-taaze.webp) |
| `done-taaze` | Taaze 讀冊生活 · 成功示意 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-done-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-done-taaze.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-done-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-done-taaze.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-done-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-done-taaze.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-done-taaze.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-done-taaze.webp) |
| `fail-hyread` | HyRead 電子書 · 查詢失敗 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-fail-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-fail-hyread.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-fail-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-fail-hyread.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-fail-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-fail-hyread.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-fail-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-fail-hyread.webp) |
| `retry-hyread` | HyRead 電子書 · 重試中 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-retry-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-retry-hyread.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-retry-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-retry-hyread.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-retry-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-retry-hyread.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-retry-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-retry-hyread.webp) |
| `done-hyread` | HyRead 電子書 · 成功示意 | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-done-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-done-hyread.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-done-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-done-hyread.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-done-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-done-hyread.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-done-hyread.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-done-hyread.webp) |
| `pubu` | 單一書店 · Pubu | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/desktop-pubu.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/desktop-pubu.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/landscape-pubu.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/landscape-pubu.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/tablet-pubu.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/tablet-pubu.webp) | [深](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=png/mobile-pubu.webp) · [淺](https://ebook-lover-design-review.lemon5920.chatgpt.site/#view=day/mobile-pubu.webp) |
