# 011 實作驗證紀錄

起點 `main` @ `c990be8b8583373fdd0a62385aa7e3005d28dc3c`。Node 24.22.2、pnpm 11.25.0，16 GiB 模式，單 worker。

- **T001**：011 裝置 fixture 在建立 context 前套用對應 viewport／觸控選項，沿用既有 `page` 與 fixture 接線。Focused Prettier 與 ESLint 通過。暫存設定只排除尚待對齊的 `@P011`，保持 `fail-on-gen`，既有 BDD 生成通過並列出支出記錄與統計的 19 個 Chromium 案例。暫存設定已移除。
- **T002**：隔離 PostgreSQL 與真實 API 的暫存 fixture smoke 4/4 通過。核對擁有者、已連結、未連結與連結成員停用的角色、成員 ID 與空帳本。第一次 smoke 發現固定擁有者成員無法改名，已改為從建立帳號時命名並重跑通過。暫存設定和測試已移除。
- **T003**：暫存 BDD runner 生成與 Chromium 3/3 通過，驗手機／桌機資料列及 `@mobile-touch` 面板標籤的實際 viewport 與觸控能力。暫存設定和情境已移除。
- **T004**：隔離 BDD 四種角色 4/4 通過，驗證旅行與成員 API、成員 ID／有效性、登入 cookie 與共用開表單動作。既有 openExpenseForm 預設路徑及回傳維持。
- **T005**：隔離 Chromium BDD 桌機填欄位及選付款人通過，手機抵達未實作的付款摘要入口並如預期 RED。
- **T006**：具體桌機自訂分攤 BDD 通過，核對勾選後完整成員 ID 集合。手機以面板操作建態，待正式面板路徑可達後與全批重驗。
- **T007**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T008**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T009**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T010**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T011**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T012**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T013**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T014**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T015**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T016**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T017**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T018**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T019**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T020**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T021**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T022**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T023**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T024**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T025**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T026**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T027**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T028**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T029**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T030**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T031**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T032**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T033**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T034**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T035**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T036**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T037**：對照權威 DSL 實作單句。Focused 格式／lint 與隔離 BDD 生成、列舉成功。含完整前態的產品執行由 T038 收證。
- **T038 標題修正**：正式 Playwright 列舉發現三個重複案例標題。用現有資料表的原分攤及身分欄位構成唯一標題。保留兩份 Feature 的例數、步驟、值及 DSL，語意 truth delta 無新增。測試 TypeScript 額外診斷在 fixture 的既有 locale 宣告與三支無關測試，011 檔案未出現診斷。
- **T038**：正式 bddgen 與 Chromium 列舉 51 例、兩檔、零未定義。正式 focused 11 例在現行產品呈預期 RED，複核修正後再跑三例為既有手機摘要缺口及已認領桌機付款人錯誤。獨立審查 /root/audit_011 findings 已修正並複核通過。精確 JPY 100/3 沿用 T046 指定舊回歸。
- **T039**：Web typecheck、focused ESLint/格式通過。Chromium 真實隔離 BDD 共用 slice 5/5，四種角色付款人預設及空白分攤攔截，核對帳本無新增。完整快選互動、面板建態與精確保存交後續產品任務。
- **T040**：Chromium 390×844 正式手機初始及快選切換 5/5；同版視覺 smoke 1/1。已比對 mobile/initial、mobile/all，三項摘要在首屏，TWD 600→200、一般觸控無多餘外框。修正原生灰底與外框後保留現行 AppShell／原生文字渲染。產品擷取用日本旅行及 API 成員順序，和設計示例文字順序略異。面板交 T043/T044。
- **T041**：Chromium 桌機 Feature 16/16；1440×900 視覺 smoke 1/1。對照 desktop/all 與 desktop/split，原表單及導航位置符合 v2，新增快選後名單／預覽／儲存順移。Space 啟用兩種快選且焦點可見、未遮蔽。截圖資料人名不同，JPY 2000／2 維持 JPY 1000。
- **T043**：Chromium 分攤面板 12/12（含空選修正與 Escape、Space 焦點）及視覺 smoke 1/1。依 mobile/share-sheet 與 mobile/custom-save 比對，暫選與已套用各為 TWD 300。操作區擷取以同畫面錨點 scrollY 252，儲存按鈕完整可見且可命中，未被固定導覽遮住。
- **T044**：付款人面板 Chromium 6/6。390×844 v2 mobile/payer-sheet 同版比對，320×570 長姓名行可見且完成可命中，無橫向溢出。保留實機軟鍵盤及 VoiceOver 給人工。短滑入遵守 reduced-motion。
- **T042**：共用 Feature 33/33 通過，Web typecheck 與 focused lint 通過。修正兩個手機保留草稿斷言，前後使用同一 innerText 讀法避免依標籤間換行比對。合併既有與新增的預覽呈現，保留歷史份額顯示與手機未連結提示。
- **T045**：完整手機 Test Scope 35/35（共用 17、面板 18）。重用面板開啟與回焦接線，維持單選／多選差異。手機畫面方位、已套用與暫選、Escape、Space 與回焦均維持通過。

## T046 產品證據與驗收範圍

版本以本 repo 的 `main` @ `c990be8b8583373fdd0a62385aa7e3005d28dc3c` 加本輪工作區變更及固定 Web 建置識別。用隔離 PostgreSQL、正式 migrations、真實建置產物與 API 驗收，繁體中文及台北時區。固定呈現參照為 [核准 v2 和既有產品比對](ui/ui-plan.md#固定基準與本次差異)。

| 畫面 ID（`expenses/create/011/`） | 核准預期與正式產品畫面 | 比對結果及差異 |
| --- | --- | --- |
| `mobile/initial` | [v2](ui/previews/v2/mobile-initial.png) · [產品](ui/implementation/mobile-initial.png) | 390 × 844。付款人預填本人，分攤待選。摘要與快選在金額後、日期前，保留現有頁首、返回與三項導航。旅行名稱採測試資料。 |
| `mobile/all` | [v2](ui/previews/v2/mobile-all.png) · [產品](ui/implementation/mobile-all.png) | 首屏同時可見付款人、分攤者與 TWD 200。操作測得僅付款人 TWD 600，再切全員各 TWD 200。成員順序沿用 API 名單，現行原生文字渲染與畫布有細小間距差。 |
| `mobile/payer-sheet` | [v2](ui/previews/v2/mobile-payer.png) · [產品](ui/implementation/mobile-payer.png) | 底部單選、本人標記、背景停用、完成與取消可達。原生 radio 外觀細節沿用瀏覽器。 |
| `mobile/share-sheet` | [v2](ui/previews/v2/mobile-split.png) · [產品](ui/implementation/mobile-split.png) | 底部多選，從三人試選兩人即顯示 TWD 300。完成前保留表單狀態。原生 checkbox 外觀及候選順序沿用瀏覽器與 API。 |
| `mobile/custom-save` | [v2](ui/previews/v2/mobile-custom-save.png) · [產品](ui/implementation/mobile-custom-save.png) | 完成後摘要為兩人各 TWD 300，日期、分類及儲存列可達。產品用 scrollY 252 對準同一操作區，儲存按鈕完整可見且未被固定導覽遮擋。 |
| `desktop/all` | [v2](ui/previews/v2/desktop-form.png) · [產品](ui/implementation/desktop-form.png) | 1440 × 900。保留側欄與原表單順序，快選位於分攤標題與名單之間，沒有桌機面板。畫面採隔離兩人測試資料。 |
| `desktop/split` | [v2](ui/previews/v2/desktop-split.png) · [產品](ui/implementation/desktop-split.png) | 同捲動位置核對選取狀態、既有人均預覽與儲存列。JPY 2000 兩人各 JPY 1000，具名控件可用鍵盤操作。 |

### 自動回歸、焦點自查與正式建置

- 固定建置 `apps/web/dist` 檔案清單及內容 SHA-256 為 `348bd728b891db14b93da837982539d56fe51a7430b9e6f348ad2fb29f7f6dce`。`pnpm typecheck`、`pnpm lint`、`pnpm format:check` 與 `pnpm build` 均通過。完整前端 DSL 拓樸稽核與 `git diff --check` 通過。
- Chromium 一個 worker。011 完整 51/51，既有六份 Web BDD 53/53，聚焦支援 44/44。既有有效草稿的測試前置補上明確分攤，舊斷言維持原驗收。JPY 100／三人的正式保存與精確 API 讀回通過。
- WebKit 一個 worker。011 代表案例 7/7，既有日期、表單及焦點支援 13/13。WebKit 的 `maxTouchPoints` 不能反映此桌面引擎的觸控模擬能力，測試改為確認在開啟表單前實際收到 trusted `touchstart`。
- Chromium 焦點與鍵盤代表自查 2/2。手機測 Tab／Shift+Tab、Enter 開啟、Escape 回焦、觸控取消無額外外框。桌機測 Tab、Space 快選和內嵌勾選、Enter 儲存，焦點樣式可見且中心點未被遮住。兩端四組同版畫面自查各自通過，包含 320 × 570 長姓名與操作列可達。實體手機軟鍵盤與 VoiceOver 待人工。
- 正式靜態建置 smoke 通過。經本機驗收入口，以獨立測試擁有者在 Chromium 390 × 844 點按 TWD 600 的兩種快選及面板，確認完成後才套用 TWD 300，儲存後真 API 帳本出現一筆 TWD 600 且兩人分攤。1440 × 900 已認領角色的本人付款預選、分攤待選和快選入口通過。
- Runner 證據在 repo 根目錄 `.cache/p011/T046-*.log`。使用者人工驗收保持待確認。正式版本只在本機測試服務上開放；固定產品基準待使用者確認及 T048 審查後回填。

### 使用者驗收（T047 待確認）

在這台電腦用 Chrome 開啟對應角色。手機可用 390 × 844 直式檢視，桌機可用 1440 × 900。角色連結會切換同一個本機驗收 session，請依序操作。若瀏覽器預設為英文，可由現有語言選單切到繁體中文。

| 本機入口 | 操作 | 預期結果 |
| --- | --- | --- |
| [手機擁有者](http://expense-011.localhost:43110/__011/owner) | 填晚餐 TWD 600。依序試兩顆快選。開分攤者面板，取消勾選小安，先取消，再重開、重選並完成。 | 首屏顯示本人付款。快選依序為每人 600、200。面板試選當下為每人 300，取消後首屏仍為 200，完成後首屏為 300。點儲存才新增支出並返回同一旅行。 |
| [桌機已認領成員](http://expense-011.localhost:43110/__011/linked) | 核對小美預填。用 Tab、Space 試快選與內嵌名單，再改金額，最後用鍵盤儲存。 | 原欄位順序、內嵌名單及預覽位置維持。選人直接套用，金額隨份額即時更新。 |
| [桌機未認領成員](http://expense-011.localhost:43110/__011/unlinked) | 先全員均分，再嘗試儲存。補選有效付款人後儲存。 | 付款待選時保留草稿並提示。補選後才新增一筆，認領狀態維持。 |

產品人工驗收另核對桌機完整視覺、手機長內容及實機軟鍵盤，與 VoiceOver 對選項、快選狀態及人均額的讀取。320 × 570 長姓名已用模擬 viewport 自查。使用者確認後依 T048 做獨立 UI 交付審查，再回填基準。

### 手動選滿全員的快選狀態

- Playwright 1.64.1 的 Chromium 通過 Plan 011 全部 52 例。390 × 844 以觸控選滿並完成後，快選顯示已選，焦點回到可見的原觸發列且無額外外框。取消與 Escape 保留原分攤。1440 × 900 檢查 Tab／Shift+Tab 與 Space，取消與補勾會更新快選，補勾後焦點保留且可見。
- WebKit 2251 的五個代表案例通過。macOS 14 的原版 runner 在開頁時遇到 `PushAPIEnabled` 協定錯誤，本機重跑時僅略過該測試程序的設定請求。桌機以聚焦後的 Space 核對補勾與可見焦點。WebKit 桌機 Tab 往返、實體手機與 VoiceOver 尚未驗證。 [Playwright 相容性紀錄](https://github.com/microsoft/playwright/issues/42964)
- Web 型別檢查、變更檔案的 ESLint 與 Prettier，以及 `git diff --check` 均通過。React Doctor 相對本輪修改前的 `HEAD` 無新增問題。

### 全新支出預設全員均分

- Chromium 通過 Plan 011 全部 52 例及 25 個表單、草稿、焦點和共享回歸案例。WebKit 沿用上方的本機相容性處理，通過 14 個代表案例。手機及桌機的初始分攤均涵蓋所有有效成員並排除停用成員。使用預設名單直接儲存時，帳本的分攤集合與表單一致。付款人待選和明確清空分攤仍會各自提示缺漏。
- 390 × 844 以觸控開啟已預選全員的分攤面板，驗證改選、完成或取消後回到原控制項。1440 × 900 驗證以 Space 切換勾選後焦點可見。實體手機和 VoiceOver 尚未驗證。上方的初始畫面截圖屬於預設變更前的版本。

### 手動只選當前付款人的快選狀態

- Playwright 1.64.1 的 Chromium 通過 Plan 011 全部 54 例。390 × 844 以觸控在分攤面板按「完成」後，「僅付款人」與名單同步，焦點回到分攤者列且無額外外框。1440 × 900 以 Space 調整勾選，焦點保留且可見。更換付款人後，手動名單維持原選擇，按鈕依新付款人更新。實體手機和 VoiceOver 尚未驗證。
- WebKit 沿用本機相容性處理，通過 4 個代表案例。Chromium 與 WebKit 各通過 1 個單人旅行案例，確認預設顯示「全員均分」，點選「僅付款人」後切換為該快選。
- 使用者確認本次分攤預設與快選狀態的手動驗證通過。

### 手機選人面板的事件處理重構

- Playwright 1.64.1 重跑手機選人面板全部案例，Chromium 與 WebKit 各通過 20 例。觸控完成與取消均回焦，鍵盤 Space 切換保留可見焦點，Escape 回到原觸發列。清空選擇時面板保留並提示至少選一位。WebKit 沿用本機相容性處理。實體手機與 VoiceOver 尚未驗證。
