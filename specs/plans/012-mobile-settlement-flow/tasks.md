# Plan 012 手機結算與旅伴頭像任務

依 [規格](spec.md)、[驗收旅程](features/acceptance/mobile-settlement-flow.feature)、[系統分析](plan.md)、[技術研究](research.md)、[truth-delta](truth-delta.md) 及 [DSL 交接](dsl-refine-review.md) 執行。技術選型沿用 specs/truth/techstack.md，免設 Setup。產品畫面依 [已確認的手機 v2](ui/ui-plan.md)；驗收基準為 c990be8 的 specs/ui-baseline/split-ledger.pen 與 plan.md 的總覽、結算基準索引。靜態設計與操作註記已確認。

**執行與交接**　此機 16 GiB，採 low-memory-16gb；依 .agents/skills/shared/low-memory-execution.md 建立執行契約。實作者與一位獨立審查者共用預算；重型工作、瀏覽器與測試 worker 每次各一。於 T033、T035、T037、T040 與最終整合後將 commit、已跑範圍、證據、待驗及下一任務寫入本包 handoff.md。

## Phase 2　Foundational

- [X] T001 準備 API 測試資料。只做既有共享 fixture 的擴充，保留 owner、同名成員、未連結者、外旅行、受控 image、各帳號 session 與 member ID；不做成員讀取投影或斷言。
- [X] T002 準備 Web 共用旅程 fixture。只做單筆 Bob→Amy JPY 12,000、多筆 Bob→Amy 8,000／Dana 4,000、另幣安排與三角色的可重設資料，保留原 revision、還款筆數與安排；不做面板、預覽或預期值的產品計算。

## Phase 3　Test Alignment & Implementation

**DSL 參照與 Shared Must Read**　T003–T008 逐句讀 specs/truth/features/backend/members/dsl.md；T009–T032 讀 specs/truth/features/frontend/settlement/dsl.md。按下列句型查該列「實作語意」，Given 使用真實前置，When 操作指定入口，Then 比對呈現及該列要求的權威再讀。對照 truth-delta.md 的 /dsl-refine。API 步驟落在 apps/api/tests/steps/members，Web 步驟落在 apps/web/tests/steps/settlement。T009 改既有 taiwanese-copy.ts，並同步 owner-overview-feedback.spec.ts 的舊預期。

**Markers 與 Boundary**　BDD-RED 補上可執行步驟，BDD-ALIGN 對齊現有步驟；本批只改測試與直接依賴的 helper。每條句子使用所屬 feature 的既有情境，不逐句派生 support spec。

**Parallel Hint**　標 [P] 的步驟在不同落點可獨立處理；本機逐筆驗證，同檔修改依序整合。T033 等全批完成。

- [X] T003 [P] [BDD-RED] `旅行中有兩名同名旅伴，僅其中一人已連結有照片的帳號`
- [X] T004 [P] [BDD-RED] `有效協作者查看該旅行的成員頭像`
- [X] T005 [P] [BDD-RED] `頭像只對應到該旅行實際連結的帳號`
- [X] T006 [P] [BDD-RED] `協作者已失去該旅行的存取權`
- [X] T007 [P] [BDD-RED] `原協作者查看該旅行的成員頭像`
- [X] T008 [P] [BDD-RED] `成員讀取被拒且未揭露頭像`
- [X] T009 [P] [BDD-ALIGN] `帳本摘要顯示「TWD 目前無待付款」，並保留 JPY 成員淨額`
- [X] T010 [P] [BDD-RED] `旅伴 "{操作者}" 的旅行有 "{安排}" 日圓付款`
- [X] T011 [P] [BDD-RED] `已開啟該旅行的手機總覽`
- [X] T012 [P] [BDD-RED] `從總覽開啟 Bob 的日圓付款`
- [X] T013 [P] [BDD-RED] `顯示 Bob 付給 "{收款人}" 的表單並預填 JPY {金額}`
- [X] T014 [P] [BDD-RED] `收款人面板只列出當前日圓安排`
- [X] T015 [P] [BDD-RED] `已在 Bob 的日圓收款人面板`
- [X] T016 [P] [BDD-RED] `在收款人面板選 "{收款人}"`
- [X] T017 [P] [BDD-RED] `以 Escape 關閉收款人面板`
- [X] T018 [P] [BDD-RED] `焦點回到 Bob 的日圓入口`
- [X] T019 [P] [BDD-RED] `查看手機結算的 "{位置}"`
- [X] T020 [P] [BDD-RED] `Amy 顯示帳號照片且 Dana 顯示姓名首字`
- [X] T021 [P] [BDD-RED] `Amy 的帳號照片無法載入`
- [X] T022 [P] [BDD-RED] `Amy 顯示姓名首字且仍可被選取`
- [X] T023 [P] [BDD-RED] `只有自己的付款列提供登記入口`
- [X] T024 [P] [BDD-RED] `顯示認領提示且沒有付款入口`
- [X] T025 [P] [BDD-RED] `Bob 付給 Amy 的表單已有實付草稿 "{金額}"`
- [X] T026 [P] [BDD-RED] `把本次實付改成 "{輸入}"`
- [X] T027 [P] [BDD-RED] `預覽本次實付 JPY {實付} 且預計尚欠 Amy JPY {剩餘}`
- [X] T028 [P] [BDD-RED] `表單已清除先前的部分付款預覽`
- [X] T029 [P] [BDD-RED] `離開尚未送出的實付表單`
- [X] T030 [P] [BDD-RED] `該草稿的實付與欠款均未入帳變動`
- [X] T031 [P] [BDD-RED] `確認登記這筆部分付款`
- [X] T032 [P] [BDD-RED] `這次只登記付給 Amy 的五千日圓且其餘收款安排保留原額`
- [X] T033 獨立審查者核對 30 個步驟的唯一綁定、資料隔離與原額再讀。兩端 bddgen 及下列三份 feature 均能發現並執行情境；可保留待實作的產品失敗，修正 undefined、ambiguous 或 fixture 失敗後才解鎖產品任務。

## Phase 4A　成員照片與讀取權限

**Shared Must Read**　specs/truth/features/backend/members/旅行成員的帳號頭像.feature、同目錄 dsl.md、truth-delta.md 的後端 ADD、plan.md 成員介面、specs/truth/contracts/groups/members.yaml、specs/truth/contracts/components/schemas/members.yaml、specs/truth/data/data-model.dbml。

**Boundary 與 Test Scope**　T033 後開始。以 pnpm test:api、api project 與隔離 PostgreSQL 驗上述 feature；另驗單筆與清單投影一致、連結帳號無照片、解連後 owner 再讀仍看得到歷史成員、未認領者可讀、登出 401／撤權 404。記錄回應及依 member ID 查得的預期照片。沿用既有授權與交易。

- [X] T034 [BDD-GREEN] 在 members/index.ts 的成員讀取及回應 schema 接上 avatarUrl，對齊 API/Web 型別。依旅行與 member ID 批次取得 owner 或有效共享帳號的 image，保留同名區分、停用成員及排序。缺連結、無照片、無有效 HTTPS 網址均省略欄位；寫入請求不接受頭像。以 Test Scope 全綠為證據。
- [X] T035 [BDD-REFACTOR] 核對單筆與清單共用投影，移除重複查找；檢查舊建立與更新回應相容、無逐人查詢、無 schema migration，重跑成員範圍。

## Phase 4B　從總覽選人並預覽實付

**Shared Must Read**　specs/truth/features/frontend/settlement/從旅伴摘要選擇付款與預覽剩餘.feature、同目錄 dsl.md、truth-delta.md 的前端 ADD、plan.md 的角色／路由、research.md 的指定安排及精確金額、ui/ui-plan.md 與 ui/previews/v2。成員回應依 Phase 4A；保存與查證依 specs/truth/contracts/groups/settlement.yaml 及 repayments.yaml（同目錄）。

**Boundary 與 Test Scope**　T033 後可做付款與草稿；照片整合依 T034。以 pnpm test:web 在 chromium 對上述 feature 的 17 個情境跑手機 viewport；用支援 touch 的 context 驗點按，以鍵盤驗焦點。保留原分帳結算頁進入同一表單的回歸。總覽 /trips/:tripId、選人面板及 /settlements/new 的設計均由已確認 v2 承接；載入、唯讀、保存、查證及過期依 plan.md 的 B 類基準。

- [X] T036 [BDD-GREEN] 擴充 TripLedger 的 LedgerBalances。按目前安排、付款人成員 ID、原幣與操作資格分流。零筆保留摘要、一筆帶 arrangementKey 開原表單、多筆開 FormDialog，選定才導向。核對擁有者、已認領付款人、未認領者，排除別人的付款及其他幣別。
- [X] T037 [BDD-GREEN] 在總覽與選人面板共用照片／姓名首字，保留完整可區分姓名；圖片載入失敗仍可選取。以 dScfH、YUvjU 自查代表畫面並保存同版截圖。手機點按、鍵盤選人、Escape 回原列、焦點不被底部遮住均需記錄。單筆 w3E9ZH 一次點按到正確表單。
- [X] T038 [BDD-GREEN] SettleArrangement 用 parseMoney 與 classifyArrangementPayment 取得有效正額草稿及該筆剩餘。對照 j0qHi、Pgf5H 核對 12,000 付 5,000 剩 7,000；8,000 付 5,000 剩 3,000，改付 6,000 剩 2,000。空白、零、非法精度清除舊預覽；足額、超付、次最小單位尾差沿用結清。輸入焦點保留，離開草稿零寫入。
- [X] T039 [BDD-GREEN] 串接既有保存狀態，核對保存中、待查證、過期及成功時的呈現；重讀帳本證明只增加一次指定付款，Dana 的 4,000 維持原額。查證沿用原 ID，未查得維持待確認；撤權或安排改變拒絕以舊草稿送出。保存代表畫面與測試報告。
- [X] T040 [BDD-REFACTOR] 比對原結算入口與總覽導向，收斂重複的路由組裝、角色判斷或顯示邏輯。重跑該 feature、shared-arrangement-payment.spec.ts 與 packages/shared/tests/arrangement-payment.test.ts，核對鍵盤編輯與已保存金額。

## Phase 4C　繁中分幣摘要

**Shared Must Read**　specs/truth/features/frontend/settlement/台灣繁中結算文案.feature、同目錄 dsl.md、truth-delta.md 的 MODIFY、plan.md 與 ui/ui-plan.md 的摘要文案。

**Boundary 與 Test Scope**　T033 後可獨立執行。以 pnpm test:web 的 chromium 專案驗該 feature，並以 owner-overview-feedback.spec.ts 驗總覽。保留台幣無待付款但日圓仍有安排的案例及英文既有行為。

- [X] T041 [BDD-GREEN] 更新 trips/messages.ts 的繁中 balancedCurrency 為「{{currency}} 目前無待付款」。核對只在既有已平衡條件顯示，JPY 淨額與付款入口照常呈現。
- [X] T042 [BDD-REFACTOR] 核對總覽使用單一翻譯鍵，其他結算狀態各自保有原文意，重跑文案 Test Scope。

## Phase 5　產品驗收與基準回填

- [X] T043 整合回歸。T035、T040、T042 後依序執行 pnpm typecheck、test:unit、test:api、test:web，以及研究列名的 support 測試（使用各自 Playwright config）。記錄 commit、環境、指令與失敗重測。以 SC-001～003 核對點選次數、三角色、草稿與實付筆數；額外以 WebKit 驗面板焦點與觸控風險。
- [X] T044 [USER-CONFIRM] 實作者提供 T043 同版可操作環境、兩趟示範資料與五個 v2 frame 的並排證據。由使用者集中驗單筆、多筆、桌機長名與捲動、真實 Google 照片／缺圖首字、手機點按及 VoiceOver。記錄版本、通過項目及須修差異；差異修正後重驗相關場景。此確認是產品驗收。
- [X] T045 subagent review (UI quality gate)。獨立審查者於 T044 確認後核對 c990be8 基準、已確認 v2、產品截圖、觸控／鍵盤結果與使用者結論；每項差異均須有修正或明確接受紀錄。
- [X] T046 T043–T045 完成後更新 specs/ui-baseline/split-ledger.pen、相關總覽及共享結算預覽與索引。先比對最新共用基準，只整合已驗收的 frame，記錄產品 commit、日期、差異及同版證據。
- [X] T047 由未參與回填的審查者獨立核對基準 diff、預覽、索引與 T044 的版本，確認保留其他 plan 成果後完成交接。
