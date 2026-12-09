# 013 快速輸入支出驗收包

013 功能實作使用 `codex/013-quick-expense-entry`，基底 `f37c10e`。以 Node 24.22.2、隔離 PostgreSQL、Playwright 單 worker 驗證。畫面和行為測試從實際登入的旅行帳本按「記一筆」進入表單。測試使用隔離身分與資料。設計比較依 [已核准 UI 交接](ui/ui-plan.md) 的四個畫面。

| 範圍 | 已觀察的結果 | 證據 |
| --- | --- | --- |
| API 近期選項 | 隔離資料庫中 6 例通過，確認排序、去重、上限、空清單、隔離及撤權。 | `.cache/013-backend-green.log`、`.cache/013-backend-refactor.log` |
| 精確加總 | 22 個金額測試通過。涵蓋 JPY、TWD、USD、超出安全整數及資料庫上限。 | `packages/shared/tests/money.test.ts` |
| 新功能與既有分攤 | 013 共 16 例全綠。013 加上 011 的 Chromium 回歸共 70 例通過。 | `.cache/013-frontend-green.log`、`.cache/013-frontend-refactor.log` |
| 手機觸控與鍵盤 | Chromium 390×844 用觸控開啟、輸入、完成與取消，並以 Tab、Shift+Tab、Enter、Space、Escape 核對焦點。WebKit 重測通過，已修正 Tab 離開鍵盤面板。 | `.cache/013-ui-check.log`、`.cache/013-webkit-focus.log`、[手機表單](ui/evidence/validation-mobile-entry.png)、[手機加總](ui/evidence/validation-mobile-calculator.png) |
| 兩種角色的整合保存 | 擁有者、已認領共享旅伴各從真帳本走同一旅程。帶入早餐與餐飲，選日圓、輸入 820 + 580，確認每人 700。POST 與獨立 DB 查詢驗證分類、建立者及日圓 1,400，畫面確認新支出。 | `.cache/013-integration.log`、[擁有者桌機](ui/evidence/validation-desktop-owner.png)、[共享旅伴桌機](ui/evidence/validation-desktop-collaborator.png) |

## 畫面與焦點核對

- `expenses/create/013/mobile/entry`、`mobile/calculator` 使用 390×844 與近期五筆測資。品項位於名稱後，金額按鈕開啟底部鍵盤，金額欄與面板的算式可同時看到。小數鍵在 JPY 停用。試算有效時面板也顯示每人金額。保留此行以便鍵盤開啟期間可讀取預覽。
- 代表畫面最初發現鍵盤高度在顯示預覽後遮住總額。已調整捲動補償，重測時金額欄位於鍵盤上緣之外。表單保留既有 AppShell 與分攤順序。品項按鈕按可用寬度自然換行，畫面因測資及字型可與設計的換行位置不同。
- `expenses/create/013/desktop/entry` 直接鍵入加法，欄下顯示總額；日期、分類、付款和分攤順序沿用 011。`currency/menu` 的首組為近期幣別，輸入搜尋時依全目錄匹配。刻意將代表測資設為只含兩種幣別，三種置頂上限由 013 專用案例驗證。
- 鍵盤確認焦點進入計算鍵盤，在面板內前後移動且可見，關閉回到原金額按鈕。觸控完成與取消也會回焦，測得點按後沒有持續鍵盤外框。實體手機、桌機及 VoiceOver 的人工結果見下方 T062。未單獨記錄放大倍率。

## 整合回歸結果

- 完整後端 BDD 504 例全數通過，含全部 013 案例。`.cache/013-api-regression.log`。
- Chromium 受影響回歸共 112 例。初次 110 例通過，另 2 例仍透過舊輸入框建立手機前態。改用真實計算鍵盤後，這兩例及相依的 011 金額預覽共 8 例重測全數通過。`.cache/013-web-regression.log`、`.cache/013-web-regression-retest.log`。
- WebKit 的手機焦點 1 例及幣別選單／切幣精度 2 例通過。最終 Chromium 的代表畫面與兩種角色儲存共 3 例通過，已更新截圖。`.cache/013-webkit-focus.log`、`.cache/013-webkit-currency.log`、`.cache/013-integration-final.log`。
- `pnpm typecheck`、`pnpm lint`、`pnpm build`、全部 45 個單元測試、`git diff --check` 均通過。正式建置識別：`apps/web/dist/index.html` SHA-256 `dbc9b9e9064eff211ab3c153c0a570961df0d4ebb3daaa33a7d9aa3cd0070e16`，API 支出模組產物 SHA-256 `f4c1722827de11950cd3da4ba2079e27d2e8621d4dbdc1063a9fb0e15e4a6c18`。瀏覽器旅程測試以同一候選程式碼與測試伺服器執行。
- 單 worker 分批執行，測試程序完成後退出。既有隔離 test-db 容器保留。各引擎結果和使用者人工確認分開記錄。

## 使用者驗收

1. 使用有共同支出紀錄的旅行，從帳本「記一筆」進入新增支出。選一筆近期早餐並確認名稱、分類已帶入，付款與分攤仍由本次草稿決定。
2. 打開幣別選單確認近期幣別在上方，亦可搜尋其他幣別。選日圓。手機點金額按 820 + 580，核對金額欄與面板合計為 1,400，再按完成。桌機在金額欄直接輸入。
3. 選兩人均分並核對每人日圓 700，儲存後在同旅行帳本確認日圓 1,400。另試手機取消暫算，原金額應恢復。用 VoiceOver 核對鍵盤名稱、主要控制與回焦路徑。
4. 記錄實體手機、桌機與 VoiceOver 的實測結果。若有差異，附裝置、入口及操作狀態。T062 驗收與後續獨立核對結果見下方。

可用現有開發環境驗收，也可在工作區用 `pnpm exec playwright test -c playwright.web-support.config.ts quick-expense-entry.spec.ts --project=chromium --workers=1 --headed` 重現隔離旅程。測試資料隨測試環境清理。

## T062 人工驗收

2026-12-09 使用者確認：「T062 手機、桌機和 VoiceOver 都驗收通過了。」驗收使用隔離 HTTPS 預覽，版本為 `2182b1d` 加上分類載入期間停用近期品項按鈕的修正。前端建置入口 SHA-256 為 `673acdc3bed66d06bf96b40d048dc255b1d28fcaf55bcc358ea38d0489b01557`。修正後以桌機 Chromium 的鍵盤操作、實際儲存，以及手機版 WebKit 的觸控操作、受控延遲分類與恢復可用性核對兩個角色。型別檢查與前端建置通過。使用者在本輪確認正式驗收結果。

同版產品證據：[手機表單](ui/evidence/t062-mobile-entry.png) · [手機計算鍵盤](ui/evidence/t062-mobile-calculator.png) · [桌機幣別選單](ui/evidence/t062-currency-menu.png) · [桌機表單](ui/evidence/t062-desktop-entry.png)。

分類延遲的回歸加入共享旅伴整合案例。分類尚未載入時近期早餐停用，收到回應後可選取，再經 API 儲存與資料庫查詢確認分類 ID 和加總結果。Node 24.22.2 上執行 `pnpm exec playwright test -c playwright.web-support.config.ts quick-expense-entry.spec.ts --workers=1`，Chromium 和 WebKit 各 3 例通過。兩個變更的 TypeScript 檔案通過 Prettier 與 ESLint，並重跑全工作區型別檢查。

## T063 獨立 UI 審查

2026-12-09 獨立 reviewer 逐一比對四張 T062 產品截圖及四個已核准設計 frame，核對固定基準 `8fc9f94`、設計與前端建置雜湊、觸控與鍵盤證據及使用者驗收原文。審查通過，無待修產品項目。

- 手機採 iPhone 13 的 390×664 CSS viewport。產品頁首含品牌與登出，品項按可用寬度換列。鍵盤提供每人 JPY 700 預覽，同時保留金額可見。
- 桌機五個快選品項排在同一列，金額欄保留幣別精度提示。實際幣別選單沿用可搜尋、可捲動的控制，近期三種先列，一般選項接續顯示。

## T064–T065 UI 基準回填與核對

以 T062 產品畫面回填 [baseline-v0.8](../../ui-baseline/expense-create-baseline.md#快速輸入支出baseline-v08)。2026-12-09 獨立 reviewer 核對舊基準與最新提交的來源相同，確認原 12,198 個畫布節點保留、原 ID 與引用完整，新增的 627 個節點無 ID 重複、失效引用或畫面重疊。四張畫面與索引共五張 Pen CLI 匯出預覽，已比對同版產品、文件索引、角色與尺寸。也核對分類修正原始碼、前端建置、畫布雜湊與最終瀏覽器回歸。T065 通過，無待修項目。

## 與 012 UI 基準整合

2026-12-09 將 #9 已合併的 `main`（`6095479`）整合至 #10。012 保留 v0.7，013 改列 v0.8。重新匯出的九張產品畫面與各自已驗收的 Pencil 預覽逐位元相同。013 索引重新匯出以反映版本號，兩組畫面及索引均位於容器範圍內，ID 無重複且沒有失效的內部引用。

在 Node 24.22.2 上重跑全工作區型別檢查。Chromium 和 WebKit 各執行 8 個聚焦案例。013 核對計算鍵盤觸控、Tab／Shift+Tab 可見焦點、Escape／完成回焦和兩角色儲存。012 核對收款人面板觸控開啟、選取、取消、鍵盤導覽及回焦，以及單筆、多筆與部分付款。16 例全數通過。此輪未重做實體手機或 VoiceOver 驗收。
