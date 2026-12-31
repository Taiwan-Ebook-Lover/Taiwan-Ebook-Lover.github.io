# 流量與操作分析

網站用 Google Analytics 4 記錄訪客的操作（見 [ADR 0013](adr/0013-analytics-events-from-code.md)）。建置時沒有 `VITE_GTAG_ID`，就不會載入 GA，也不會送出任何資料。

所有事件都從 [`src/lib/analytics.ts`](../src/lib/analytics.ts) 的 `track` 送出，事件名稱與參數的型別也定義在那裡。新增事件時先加到 `Events`，再更新下面的表。

## 頁面瀏覽

`page_view` 由程式自己送，一個訪客開啟的頁面算一次：

- 首頁、搜尋紀錄的頁面各算一次。
- 一次搜尋只算一次，算在搜尋紀錄的網址（`/searches/<id>`）。搜尋進行中的暫時網址（`/searches?q=`）不算；搜尋失敗時頁面停在這個網址，才算在它身上。
- 同一頁改排序、切換書店分頁都不算。
- 舊瀏覽器看到「請更新瀏覽器」時，由 `index.html` 送一次 `page_view` 與 `view_old_browser_notice`。這時主程式沒有執行，所以這兩個事件不帶參數，也沒有下面的 `content_group` 與訪客屬性。

`page_view` 帶 `page_location`、`page_referrer`（站內的前一個網址，第一頁是 `document.referrer`）、`page_title`。

每個事件都帶 `content_group`：`home` 或 `results`，表示事件發生在哪一頁。會開啟其他網站的事件（下表有 `link_url` 的）另外帶 `outbound: true`。

## 事件

| 事件 | 什麼時候送 | 參數 |
|---|---|---|
| `search` | 開始一次搜尋。每次送出都重新查詢，同一個關鍵字再搜尋一次也算另一次；按上一頁回到還在跑或失敗的搜尋不算 | `search_term`、`search_origin`、`bookstore_filter`（`all`／`some`）、`bookstore_count`（有篩選時）、`order` |
| `view_search_results` | 搜尋完成，訪客看到結果。等待時離開或改搜別的，結果沒有顯示過就不送；按上一頁回來看到時才送 | `search_term`、`result_count`、`bookstore_count`、`failed_bookstore_count` |
| `search_error` | 整個搜尋失敗 | `search_term` |
| `retry_bookstores` | 在有搜尋紀錄的結果頁按「重試」，只再查失敗的書店。不另外送 `search` 與 `view_search_results`；重試中再按不送 | `tab`（只重試一間時是書店 id，重試所有失敗的書店時是 `all`）、`bookstore_count`（這次重試幾間） |
| `click_book` | 點一本書，前往書店（導流） | `bookstore_id`、`bookstore_name`、`position`、`tab`、`has_price`、`link_url`、`link_domain` |
| `select_bookstore_tab` | 切換正在看的書店：寬版的側欄，或「切換書店」（寬版收合側欄後與平板直向是浮層，手機是底部面板，含「查看全部結果」）。只改畫面，不重新搜尋；選目前這家不送 | `tab`（書店 id 或 `all`） |
| `change_order` | 改排序 | `order`（`default`／`priceAsc`／`priceDesc`） |
| `filter_bookstores` | 改了書店篩選 | `bookstore_filter`、`bookstore_count` |
| `view_supported_bookstores` | 在首頁按「查看支援書店」，打開「支援書店」彈窗 | |
| `click_bookstore_website` | 在「支援書店」彈窗裡點書店，在新分頁開它的網站 | `bookstore_id`、`bookstore_name`、`link_url`、`link_domain` |
| `click_github` | 點首頁底部的「GitHub 專案」 | `link_url`、`link_domain` |
| `click_x` | 點首頁底部的「在 X 追蹤我們」 | `link_url`、`link_domain` |
| `open_get_app` | 在結果頁的「⋯ 更多操作」選「下載 App」，打開有兩枚徽章的彈窗（首頁直接顯示兩枚徽章） | |
| `click_app_store`、`click_google_play` | 點 App 的商店徽章 | `link_url`、`link_domain` |
| `click_logo` | 在結果頁點 logo 回首頁（寬版在側欄頂部，收合側欄後在頁首；平板直向與手機在頁首左側） | |
| `toggle_sidebar` | 寬版結果頁收合或展開書店側欄 | `sidebar`（收合後 `collapsed`／展開後 `expanded`） |
| `open_bookstore_switcher` | 打開「切換書店」：寬版側欄收合時點工具列的書店名稱，平板直向點頁首的書店名稱，手機點頁首標題下的副標 | |
| `share` | 在結果頁「⋯ 更多操作」的「分享搜尋結果」彈窗裡點社群網站，或複製連結成功。打開彈窗、瀏覽器拒絕複製時不送 | `method`（`copy_link`、`facebook`、`line`、`linkedin`、`reddit`、`telegram`、`x`）、`content_type`（固定是 `search_results`） |
| `change_theme` | 換外觀（首頁與結果頁）。點目前的外觀不送 | `theme_preference`（`system`／`light`／`dark`） |
| `change_contrast` | 在外觀選單切換「提高對比」（首頁與結果頁）。系統的 `prefers-contrast` 改變時不送 | `contrast`（`more`／`normal`） |
| `back_to_top` | 點回到頁首（寬版與平板直向在工具列，手機捲動後在底部工具列左側） | |
| `view_old_browser_notice` | 舊瀏覽器看到更新提示 | |

`search_origin` 是訪客從哪裡開始搜尋：

| 值 | 意思 |
|---|---|
| `home` | 首頁的搜尋框 |
| `results_bar` | 在結果頁重新搜尋：送出搜尋欄的關鍵字（寬版與平板直向在頁首右側，手機在底部工具列，捲動後點放大鏡打開），或改了書店範圍（「套用篩選」、平板直向移除範圍標籤） |
| `link` | 直接開啟帶關鍵字的網址，例如別人分享的舊連結，或重新整理失敗的搜尋 |
| `retry` | 搜尋的請求失敗、沒有搜尋紀錄時，在「搜尋失敗」按「重試」，整筆重新搜尋。開啟搜尋紀錄的請求失敗時按「重試」只再讀同一筆紀錄，不算搜尋 |

要比較「回首頁重新搜尋」與「在結果頁重新搜尋」，看 `search` 事件的 `search_origin`，或比較 `click_logo` 的次數與 `search_origin` 為 `results_bar` 的搜尋次數。第二階段改版（版本 4，#193）以前，手機在結果頁的搜尋面板另外送 `open_search_panel`，搜尋的 `search_origin` 是 `results_panel`；改版後手機的搜尋欄一律是 `results_bar`。

`filter_bookstores` 是在「篩選書店」彈窗按「套用篩選」、而且選擇和已套用的不同時才送，勾選個別書店不會各送一次。`change_order` 同理，是在「排序方式」彈窗按「套用排序」、而且排序有變時才送，點選排序列不送。首頁與結果頁相同；在結果頁，平板直向移除頁首下方的條件標籤也算一次。取消、關閉或按 Esc 離開彈窗都不送。

## 訪客屬性

每個事件都帶這些使用者屬性：

| 屬性 | 值 |
|---|---|
| `app_surface` | `pwa`（安裝到主畫面後開啟）、`in_app`（其他 app 內的瀏覽器）、`browser` |
| `in_app_browser` | `app_surface` 是 `in_app` 時才有：`facebook`、`instagram`、`threads`、`line`、`wechat`、`x`、`linkedin`、`tiktok`、`telegram`、`other` |
| `theme_preference` | 訪客選的外觀：`system`、`light`、`dark` |
| `theme` | 訪客實際看到的：`light` 或 `dark` |
| `contrast` | 訪客實際看到的對比：`more`（提高對比，手動打開或跟著系統）或 `normal` |

App 內瀏覽器是從 User-Agent 判斷的，沒有列出的 app 會歸在 `other` 或 `browser`。

## GA 後台要配合的設定

這些設定在 GA 後台，不在程式裡。

- **資料串流 → 加強型評估 → 網頁瀏覽 → 進階設定**：關閉「網頁會根據瀏覽記錄事件而變更」。開著的話，GA 會在程式送的 `page_view` 之外再自動送一次，瀏覽數會重複。
- **自訂定義**：事件參數要註冊成自訂維度，才能在報表裡當作分類。註冊之前收到的資料不會回補。
  - 事件範圍：`bookstore_id`、`bookstore_name`、`search_origin`、`order`、`tab`、`bookstore_filter`、`theme_preference`、`contrast`、`has_price`。
  - 使用者範圍：`app_surface`、`in_app_browser`、`theme_preference`、`theme`、`contrast`。
  - 自訂指標（需要時）：`result_count`、`failed_bookstore_count`、`position`。
- `search_term`、`method`、`content_group`、`link_url`、`link_domain` 是 GA 內建的維度，不必註冊。所以不註冊也能用 `link_domain` 看每間書店的導流次數。
- 建議把 `click_book` 標成重要事件，並把事件資料保留期設為 14 個月。

## 給書店的來源標記

前往書店的連結會加上 UTM 參數，讓書店的流量報表認得訪客來自這個網站。`Referer` 標頭也帶同樣的資訊，但在 App 內建瀏覽器或經過轉址時會消失。參數由 [`src/lib/referral.ts`](../src/lib/referral.ts) 的 `withReferral` 加上：

| 參數 | 值 |
|---|---|
| `utm_source` | `taiwan-ebook-lover` |
| `utm_medium` | `referral` |
| `utm_campaign` | `search_results`（結果頁的書）或 `supported_bookstores`（「支援書店」彈窗） |

- 不帶搜尋關鍵字，也不帶任何能辨識訪客的資料。
- 連結已經有 `utm_source` 時不更動。
- `click_book` 與 `click_bookstore_website` 的 `link_url` 是加上參數之前的網址。

## 測試

[`e2e/analytics.spec.ts`](../e2e/analytics.spec.ts) 檢查網站交給 GA 的指令（`window.dataLayer`）。測試會擋下所有對外連線，所以不會有資料送到 GA。舊瀏覽器的兩個事件在 [`e2e/old-browser.spec.ts`](../e2e/old-browser.spec.ts)。
