# Plan 012 實作交接

2026-12-08，分支 `codex/mobile-settlement-flow`，HEAD `01c79cc0750fb7acef5b83e823767da2ff9b8ccd`。進度以 [tasks.md](tasks.md) 為準。T001–T043 已完成。依使用者「繼續全部做完」跨過中間交接點。T044 已取得使用者確認。

## 測試證據

使用 macOS 14.8.1、Node 24.22.2、pnpm 11.25.0、Playwright 1.64.1、隔離 PostgreSQL 18.3。API 與 Web 的嚴格 `bddgen` 均成功。使用各端既有 Playwright config 及 `--workers=1`；Web 執行 Chromium，手機情境採 390×844 及可產生觸控事件的 context。

| 範圍 | 結果與證據 |
| --- | --- |
| T001–T002 共用資料 | 隔離資料庫驗證 1＋2 通過。T002 首次在旅行啟用共享後建立費用，觸發既有操作識別碼驗證。改在共享前建立費用後重跑通過。[T001](checks/T001.log)、[T002](checks/T002.log) |
| T033 實作前 API 成員頭像，2 個情境 | 1 通過、1 預期紅燈。原協作者讀取被拒且帳號照片與連結狀態維持。同名情境缺少應回傳的 owner 照片。[API 日誌](checks/T033-api.log) |
| Web 兩份 feature，27 個情境 | 首輪 12 通過、15 預期紅燈，確認可執行且無 undefined 或 ambiguous step。修正審查意見後，手機 17 個情境重跑為 3 通過、14 預期紅燈，文案 feature 未受修改。[Web 首輪日誌](checks/T033-web.log)、[手機最終日誌](checks/T033-web-mobile-recheck.log) |
| 繁中總覽補驗 | `owner-overview-feedback.spec.ts` 的 Chromium overview 篩選為 2 通過、2 預期紅燈。390 與 1440 px 均停在尚未更新的繁中摘要。[補驗日誌](checks/T009-support.log) |
| 測試檔靜態檢查 | 受影響 TypeScript 檔的 ESLint、Prettier 與 `git diff --check` 已檢查。 |

手機紅燈涵蓋總覽付款入口、收款人面板、旅伴頭像與即時部分付款預覽。未認領 Carol、取消草稿後原額再讀、實際登記 Bob 付 Amy 5,000 日圓且其餘安排保留均已有通過證據。付款草稿情境經既有按安排開啟的表單驗證，總覽選擇情境則使用總覽入口。T003–T032 的 [逐筆日誌](checks/) 保留分段產生與執行結果。尚未實作的入口會阻擋部分下游步驟的執行，T033 以嚴格產生、情境執行及獨立審查核對綁定。

獨立審查確認收款人可由按鈕或連結操作、表單精確值接受現有及 v2 的顯示格式、焦點檢查限於頭像和它的外層。最後一輪沒有未處理的審查意見。

## T033 UI 依據與當時待驗

呈現依 [固定基準與分流](plan.md#畫面分流與固定基準) `c990be8b8583373fdd0a62385aa7e3005d28dc3c` 及 [使用者已確認的 v2](ui/ui-plan.md)。總覽入口、收款人面板與表單預覽屬 C 類，使用 w3E9ZH、dScfH、YUvjU、j0qHi、Pgf5H。既有載入、認領、保存、查證與過期流程沿用 B 類基準。靜態稿及操作註記獲確認，未另選互動原型。

Chromium 觸控 context 已驗證，並實際點按原表單的返回與保存。總覽入口尚未出現，收款人面板的觸控、Tab／Enter、Escape 回焦與焦點遮蔽尚待產品驗證。WebKit、實體手機、VoiceOver、桌機長名、畫面比對、整合回歸、使用者產品驗收與基準回填均待對應任務。

## 工作樹與資源

未提交的變更包含成員頭像與手機結算的兩份新 step 檔、兩端共享 fixture、Web 觸控 fixture、繁中步驟與總覽補驗、tasks 勾選及本交接。T034–T035 新增 API 成員讀取的頭像投影、API／Web 回應型別與頭像契約測試。此段沒有 truth、設計稿、基準或資料庫遷移變更。

沿用計畫指定的 `low-memory-16gb`。本機量測為 18 GiB，進入時記憶體可用比例 32%。主代理實作，`/root/t033_review` 唯讀審查。最多一個重型工作、一個瀏覽器及一個 worker。既有 Compose PostgreSQL 已在啟動狀態，測試由 Playwright teardown 清理隔離資料庫。測試 PID 與執行結果在各日誌，代理宿主的 OS PID 對應未知。

收尾核對 82 個日誌中的測試 worker PID 已退出，隔離 worker 資料庫數量為零。記憶體可用比例 36%，swap 使用量低於本輪起點。

## T034–T035 成員照片 API

清單與單筆都在既有唯讀交易內驗證旅行存取權，並使用同一個依 owner、旅行與成員 ID 配對的批次查詢。owner 依擁有者帳號取得照片，同行者依有效共享連結。保留清單順序、停用成員、同名標籤及寫入請求與回應行為。

T034 和 T035 各以 `pnpm test:api members --project=api --workers=1` 通過 20 個成員情境，兩個頭像 feature 情境已轉綠。各以 `pnpm test:support member-photo-projection --workers=1` 通過 3 個契約測試，核對單筆與清單、未認領者、停用成員、無圖與無效網址、撤權與未登入、owner 保留已解連成員，以及建立／更新相容性。測試依 member ID 比對受控照片來源。ESLint、Prettier、型別檢查及 `git diff --check` 通過。

- T034 [成員情境](checks/T034-api.log)、[契約測試](checks/T034-support.log)、[型別檢查](checks/T034-typecheck.log)
- T035 [成員情境](checks/T035-api.log)、[契約測試](checks/T035-support.log)、[API 型別檢查](checks/T035-typecheck.log)

使用者查看用的本機 Web 與 API 已關閉，5173 與 3001 均無監聽。驗證 worker 已退出，隔離 worker 資料庫已清理。既有 Compose PostgreSQL 保留供後續測試使用。前端實作、觸控及鍵盤焦點驗證從後續任務接續。

## T036–T042 手機流程與繁中摘要

| 任務 | 驗證 |
| --- | --- |
| T036 | [6 個情境通過](checks/T036.log)。單點進表單、同幣別面板、角色與鍵盤焦點均涵蓋。面板已有正確的兩個連結，初次測試只在 DOM 貼合字串的幣別定位器失敗，已改用可存取名稱重新驗證。 |
| T037 | [9 個情境](checks/T037.log)、[2 個觸控與畫面情境](checks/T037-visual.log)通過。Chrome 手機 context 以點按開啟／選擇／取消，Tab／Shift+Tab、Enter、Escape 回原列。自動檢查焦點可見、未完全被固定導覽遮蔽與觸控後無額外持續外框。確認頭像照片、缺圖首字與完整名稱。 |
| T038 | [7 個草稿情境](checks/T038.log)、[2 個觸控與鍵盤改額情境](checks/T038-visual.log)、[2 個分類單元測試](checks/T038-unit.log)通過。JPY 12,000 付 5,000 剩 7,000，JPY 8,000 付 5,000 剩 3,000，再改 6,000 剩 2,000。無效值及取消不變動原帳。 |
| T039 | [31 個情境](checks/T039.log)、[11 個支援情境](checks/T039-support.log)通過。保存中、成功與待查證時收起草稿預覽，並核對過期或撤權、原命令 ID、指定一筆還款以及其他幣別與收款人原額。 |
| T040 | [17 個手機情境](checks/T040.log)、[6 個支援情境](checks/T040-support.log)、[2 個分類單元測試](checks/T040-unit.log)通過。共用指定安排路徑及角色判斷，保留總覽對已停用連結成員的入口條件。 |
| T041 | [10 個文案情境](checks/T041.log)、[4 個總覽情境](checks/T041-support.log)通過。只修改繁中已平衡摘要字串，JPY 淨額與英文維持原判定。 |
| T042 | 文案與總覽全數重跑通過，確認兩處只依同一翻譯鍵與既有分幣條件。[文案](checks/T042.log) · [總覽](checks/T042-support.log) |

已使用 Chromium 390×844 實際核對五個 v2 位置。實作延續既有全站表頭、帳本卡片與固定導覽，金額輸入框用未分組字串編輯，身分與帳務來自試算旅行。初版表單的主要操作靠近固定導覽，已調整手機間距，最後的畫面留在 checks/screens。待 T043 重跑同版畫面及 WebKit；桌機長名、實體觸控與 VoiceOver 在 T044 由使用者集中確認。

## T043 整合回歸進度

型別檢查及 39 個單元測試通過，API 500 個情境全數通過。Chromium 首輪 507 個情境中 504 通過。另三個既有情境仍從旅行總覽找舊分類連結或從 main 找已移到導航的分帳連結，定位器修正後相關三份 feature 共 25 個情境全部重跑通過。Chromium 15 個支援情境通過，包含本版五個 frame 的操作與證據。

macOS 14 的固定 WebKit 2251 無法處理 Playwright 1.64.1 的 PushAPIEnabled 指令，首次在測試頁面初始化中斷。程序內相容試驗通過手機觸控 3 例，完整本機測試仍有跨分頁語言案例超時。已沿用專案既有官方 Linux WebKit 1.64.1 remote image，Linux 重跑語言 12 例及手機觸控 3 例通過，完整 WebKit 依情境集合核對後 507 個都有通過結果。工作樹的套件版本未調整。[環境議題](https://github.com/microsoft/playwright/issues/42964)、[執行日誌索引](checks/T043-results.txt)

整合證據以同一產品工作樹執行。Web 兩個 project 各發現 507 例，依檔案／行號聯集各 507 例通過。Linux WebKit 第一輪 415 例通過，5 個手機情境受 `maxTouchPoints` 測試斷言影響，另有 3 個原旅行測試在載入或請求階段超時，84 例尚未執行。將手機驗證改為檢查 hasTouch fixture 與真正觸控事件；104 個剩餘或受影響情境補跑 103 通過，唯一間歇縮圖超時定向重跑通過。手機 17 例在兩端通過，額外兩端各 3 例驗實際觸控、鍵盤進入、焦點回復、金額編輯、保存中及成功。[Chromium 手機](checks/T043-chromium-mobile-final.log) · [Linux WebKit 首輪](checks/T043-linux-webkit.log) · [補跑](checks/T043-linux-resume.log) · [縮圖重驗](checks/T043-linux-thumbnail-retest.log)

## T044 產品驗收

[本機驗收頁](http://127.0.0.1:5173/__plan-012) 已啟動。正式 Vite build 與五張 Chromium 手機對照同一份產品原始檔，HEAD 如上，來源指紋 `c1b56df81f54e0a270e46aa1c5d923de12c1a54fe433cd874c906db90bc1bc57`。[來源清單](checks/T044-source-version.txt) · [建置日誌](checks/T044-build.log)

- 頁面提供單筆與多筆兩趟隔離示範資料，兩趟均可使用 Amy、Bob 或 Carol 進入。單筆 JPY 12,000 一次點按到實付表單。多筆先選 Amy JPY 8,000 或 Dana JPY 4,000，再輸入 5,000 驗預計尚欠。用戶可取消草稿或在最後試登記。
- 五張並排畫面從驗收頁開啟。示範照片沿用已核准 v2 的 Unsplash 來源。實作採既有全站表頭與底部導覽風格，應收應付摘要維持原簽號淨額，金額欄編輯用未分組數字。截圖中的日期、支出列表與樣本照片以測試資料為準。
- 已在正式建置跑通兩條旅程並檢查五張比較圖。另以桌面小高度長姓名驗證換行、可選取與 Escape 回焦，測後恢復 Dana 原名。[本機煙霧測試](checks/T044-live-smoke.log) · [桌面驗證](checks/T044-desktop-smoke.log)
- 使用者待驗單筆與多筆、桌機長名與捲動、手機點按、VoiceOver 與真實 Google 照片。桌機長名可由 Amy 進入多筆旅行的同行者版面暫時改名，再用 Bob 打開收款人面板。真實 Google 照片從驗收頁切換登入後，可建立旅行、加入同行者與一筆分攤支出，回總覽核對。待記錄使用者通過項目或須修差異後，才開始 T045 獨立審查與 T046–T047 基準回填。
- 驗收服務是單一 loopback Fastify 程序，使用隔離測試資料庫與本次 Web 建置，原開發資料庫未由本輪動用。驗收服務保持運行（exec session `68451`）。官方 Linux WebKit 測試容器已退出，T043 worker DB 已清除。

### 2026-12-09 驗收回饋

依使用者截圖修正總覽兩列對齊。可付款列與一般列共用頭像／姓名、狀態、右對齊金額與箭頭欄，箭頭只出現在可付款列。保持 44px 操作目標。這次重跑受影響的 Chromium 17 個 BDD 情境、7 個 Chromium 支援情境及 3 個 Linux WebKit 觸控／焦點支援情境，全部通過。正式建置的英文單筆總覽也核對 320、390、1100px 的欄位對齊，以及 Enter 開啟表單。實體手機及 VoiceOver 仍待使用者驗收。

同一驗收服務已提供新版 Web build 和更新的並排圖。新版來源指紋 `e24844d1e973ea6c7e37fb4872432197097429f24db2fc0b2dc36ebd2e8a76b2`。[版本](checks/T044-alignment-version.txt) · [正式建置驗證](checks/T044-alignment-live.log) · [英文截圖](checks/screens/alignment-en.png)。T044 仍待確認。

### 驗收回饋：總覽付款列底色

使用者選擇 1-1，同底色並保留箭頭。只有支援懸停的滑鼠移入或觸控按下時顯示淡綠底，鍵盤保留可見焦點。Chromium 3 個手機視覺支援情境通過。正式建置另驗滑鼠移入／移出、Tab 焦點未被遮蔽、Enter 啟用、觸控按下變色、鬆手開啟面板，以及取消後回焦並恢復原底色。實體手機、VoiceOver 及本次按下底色的 WebKit 表現留待驗。

驗收服務已提供新版及更新對照，來源指紋 `80de312d1b2117949ae05953f86f1df57df10ba04762673bc08f6c5c609e8ecd`。本項選擇已記錄，T044 產品驗收待確認。[版本](checks/T044-hover-version.txt) · [互動驗證](checks/T044-hover-live.log)

### T044 驗收確認

2026-12-09 使用者回覆「ok，驗收通過，可以 rebase origin main 然後收尾後 commit push」。確認對應同底色、箭頭、滑鼠移入和觸控按壓回饋已調整的驗收版，指紋 `80de312d1b2117949ae05953f86f1df57df10ba04762673bc08f6c5c609e8ecd`。本回覆為整體產品確認，未逐項回報實體裝置或 VoiceOver 的測試環境。已 rebase 至 `f37c10ec4c2961063f618a1de9e0467d7f5d3ace`，解鎖 T045；併入 Plan 011 後補驗共用前端與手機結算。

## T045 獨立 UI 審查

獨立審查通過。與固定起點和已驗收 v2 對照五個畫面，保留付款列同底、箭頭常駐、觸控按下回饋與鍵盤焦點。Rebase 後型別檢查和正式建置通過，API 20 例、Chromium 47 例及支援測試 12 例通過。

收尾為金額欄保留最小寬度。正式建置以長姓名在 320px 與 1100px 確認 JPY 4,000 維持單行、頁面無水平溢出，Enter 開啟面板、Escape 關閉並回焦。改動後 Chromium 17 個 BDD 情境及 7 個支援情境通過，獨立審查重新核對並確認通過。[正式建置操作](checks/T045-final-live.log) · [BDD](checks/T045-amount-bdd.log) · [支援情境](checks/T045-amount-support.log)

## T046 基準回填

以產品 commit `35660a310a7cf9b424189f586a5d40423f28ec04` 的正式建置取得五張同版產品截圖，已回填可編輯畫面與 Pencil 1× 匯出。最新基準與固定起點的 Pencil 相同，核對保留 12,091 個既有節點 ID。回填新增版本索引與產品分組，延伸產品區高度。[v0.7 畫面與預覽](../../ui-baseline/mobile-settlement-baseline.md) · [核對紀錄](../../ui-baseline/evidence/mobile-settlement-backfill-checks.json)

## T047 獨立基準審查

獨立審查通過。核對產品 commit、T044 驗收與 T045 補驗、五個可編輯畫面、十張 PNG 尺寸及雜湊、索引連結與既有畫布差異。保留既有節點順序、內容、元件庫及舊預覽。Plan 012 的 T001–T047 已完成。

本機驗收服務已正常退出，隔離示範資料庫隨程序清理，127.0.0.1:5173 已無驗收服務。實體手機、VoiceOver 及最終補驗的 WebKit 按下底色未有逐項驗證紀錄。
