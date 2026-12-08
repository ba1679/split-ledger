# 任務規劃：013 快速輸入支出

**Plan package**: `specs/plans/013-quick-expense-entry`\
**核心輸入**: `spec.md`、`plan.md`、`research.md`、`truth-delta.md`、`dsl-refine-review.md`、`ui/ui-plan.md`；`specs/truth/techstack.md`、契約、資料及介面 feature／DSL。

## 任務綁定與資源契約

- 不引入新技術，省略 Phase 1 Setup。Phase 2 僅建共用骨架，Phase 3 集中對齊全部新增 DSL；通過獨立 review 後才開始 Feature 產品碼。
- `profile=low-memory-16gb`，實體 RAM 16 GiB；主代理實作，最多保留一個輔助 reviewer（含閒置），不得再派子代理；重型工作同時最多一個、測試 worker=1，瀏覽器逐一執行。記錄基線、自己啟動的 PID／資源與回收，依 `.agents/skills/shared/low-memory-execution.md`；每輪只執行一筆已解鎖 task，驗證後回寫。
- C 類 `/trips/:tripId/expenses/new`：手機主畫面 `jWv7h`、桌機 `OkF81`、幣別選單 `g6yzFV`、手機計算鍵盤 `rcIvy`。固定基準與產品版本、預覽及已確認設計 SHA `0074735cf516e89385c19d62213f618c3f101d96eb7404fc542b2866b9d59547` 見 `ui/ui-plan.md`；設計 approved，prototype 不製作。011 產品驗收仍待完成，不視為 013 驗收已通過。
- 真正受阻的依賴才停止工作：使用者產品確認與 UI 最終 gate 僅阻擋其下游回填／結案，不阻擋已解鎖的獨立任務。若設計意圖變更，依 UI 交付契約重新確認，不能改 truth 遷就畫面。
- Checkpoints：Phase 3 review；後端 GREEN／REFACTOR；手機代表畫面自查；前端 GREEN／REFACTOR；整合回歸與驗收包；人工確認／UI gate；基準回填及獨立核對。每個 checkpoint 更新 `handoff.md`：版本、dirty、結果、資源、下一個 task 與 `validation.md` 證據。

## 驗證範圍與責任

來源：`research.md` 決策 4、`.agents/skills/shared/testing-delivery.md`；舊已驗收範圍不擅自縮減。每個案例依自身風險選層，不把所有排列乘上所有環境。

| 範圍 | 環境與入口 | 風險與責任 |
| --- | --- | --- |
| 近期來源排序／去重／跨旅行／撤權 | `apps/api/playwright.config.ts`，`@P013`、真 API、隔離 PostgreSQL | 權威資料與回應核對；實作者記錄 focused run 與資料隔離。 |
| 加法、精度、溢位與切幣 | `pnpm test:unit` 或 focused Vitest；沿用 `packages/shared/tests/money.test.ts` | 使用 BigInt oracle，含不完整輸入、JPY/TWD、USD、上限與不同尺度；只補獨立失敗模式。 |
| 快選、手機計算、保存／錯誤 | `apps/web/playwright.config.ts`，`@P013`、手機 Chromium 390×844、真 API／DB | 核對真保存、即時總額與份額、保留草稿、過期資料隔離。 |
| 桌機及 WebKit smoke | 桌機 1440×900、手機 WebKit，選切幣、鍵盤焦點與觸控代表案例 | 覆蓋輸入事件與焦點差異，不重跑所有資料排列；瀏覽器模擬不等於真機。 |
| 既有行為回歸 | 011 新增支出付款／分攤、原幣輸入與搜尋、共享支出與權限的既有 focused feature；相關 unit | 驗預選、選人、預覽、存檔及共享讀寫未退化。 |
| 集中人工驗收 | 同一可取回產品版本、桌機完整排版／長內容、手機真機及 VoiceOver | 驗收包記角色、入口、步驟、預期、差異與已知限制；使用者確認後才通過。 |

查詢／索引策略改變時執行既有相關查詢成本檢查，記測資、入口與 EXPLAIN／耗時、是否阻擋及實測結果；未量測不可聲稱效能達標。實作者的鍵盤／觸控焦點自查與完整輔助科技人工驗收分開記錄。

## Phase 2: Foundational

- [X] T001 建立近期選項測試落點與共用建態入口
  - Read: `specs/truth/features/backend/expenses/dsl.md` -> `近期支出快選來源（013）`；`apps/api/tests/steps/expenses/shared-category-options.ts`。
  - 只做：建立可由兩端測試使用的隔離資料與 session／記錄時間建態骨架；不做：任何 DSL step 定義、產品查詢或業務斷言。
- [X] T002 建立快速輸入前端測試與純金額模組落點
  - Read: `specs/truth/features/frontend/expenses/dsl.md` -> `快速輸入支出（013）`；`apps/web/tests/steps/expenses/expense-entry-011/`；`packages/shared/src/index.ts`。
  - 只做：建立測試及共用 helper 的空介面與清理骨架；不做：step 定義、加法實作或 UI 行為。

## Phase 3: Test Alignment & Implementation

**Goal**：將本輪兩份 Feature 使用的全部新增 DSL 句對齊測試層，不寫產品碼。

**DSL 參照**：後端各句以 `specs/truth/features/backend/expenses/dsl.md` 的「近期支出快選來源（013）」為唯一權威；前端各句以 `specs/truth/features/frontend/expenses/dsl.md` 的「快速輸入支出（013）」為唯一權威。逐 task 讀該句的參數、預設與 StepDef 實作語意；Given／When 核對真實建態及回寫，Then 核對畫面、權威來源與不變條件。兩份 feature 未使用介面根共用 DSL row。

**Markers**：`[BDD-RED]` 為本輪 ADD 或尚無 stepdef 的句；依使用者確認，013 以完整案例驗證 RED：每個步驟均須成功綁定，案例已執行並在可確認的產品缺口失敗；已符合既有行為的案例也可通過。因較早的產品缺口未執行到的後續步驟仍須經獨立審查，不得有 undefined steps。`[BDD-ALIGN]`／`[BDD-REMOVE]` 僅適用 MODIFY／DELETE，本輪無該列。只改測試層與直接依賴 helper，不寫產品功能。

**Shared Must Read**：上述各模組 DSL、`truth-delta.md` -> `/dsl-refine`、對應兩份 feature、`apps/api/tests/steps/expenses/`、`apps/web/tests/steps/expenses/`、`dsl-refine-review.md`。

**Boundary**：一條 DSL 一個 `[P]` task；重用對應 feature focused run，不逐句新建 support spec。只有 barrier 的攔截／釋放及清理、oracle 錯誤拒絕等獨立失敗模式可新增 support。不得以型別檢查冒充 RED；後端與前端均需可執行且無 undefined steps。

**Parallel Hint**：下列 `[P]` 表語意可平行，實際 low-memory 一次一筆；全批通過後由未參與測試實作的單一 reviewer 獨立 review，修復 findings 後才解鎖 Feature phases。

### backend DSL

- [X] T003 [P] [BDD-RED] `近期快選旅行的支出來源為「{情境}」`
- [X] T004 [P] [BDD-RED] `共享旅伴讀取該旅行近期選項`
- [X] T005 [P] [BDD-RED] `近期品項依序為：`
- [X] T006 [P] [BDD-RED] `近期幣別依序為：`
- [X] T007 [P] [BDD-RED] `近期品項與幣別均為空`
- [X] T008 [P] [BDD-RED] `近期選項只含本旅行現存支出`
- [X] T009 [P] [BDD-RED] `近期選項讀取遭拒且不洩漏旅行資料`
### frontend DSL

- [X] T010 [P] [BDD-RED] `小安的手機新增支出已有早餐近期選項及本次草稿`
- [X] T011 [P] [BDD-RED] `小安選擇近期品項「早餐・餐飲」`
- [X] T012 [P] [BDD-RED] `新增草稿顯示早餐及餐飲並保留原金額與人員`
- [X] T013 [P] [BDD-RED] `小安的手機新增支出已有近期幣別且預選台幣`
- [X] T014 [P] [BDD-RED] `小安開啟新增支出的幣別選單`
- [X] T015 [P] [BDD-RED] `近期幣別依序置頂且台幣仍為預選`
- [X] T016 [P] [BDD-RED] `小安的近期選項讀取會失敗`
- [X] T017 [P] [BDD-RED] `小安開啟日本旅行的新增支出`
- [X] T018 [P] [BDD-RED] `新增支出提示近期選項讀取失敗且可手動填寫`
- [X] T019 [P] [BDD-RED] `小安的手機新增支出金額為日圓 120`
- [X] T020 [P] [BDD-RED] `小安啟用新增支出的金額欄`
- [X] T021 [P] [BDD-RED] `手機加總鍵盤開啟並帶入日圓 120`
- [X] T022 [P] [BDD-RED] `小安的手機加總鍵盤已輸入「820 +」`
- [X] T023 [P] [BDD-RED] `小安在加總鍵盤輸入「580」`
- [X] T024 [P] [BDD-RED] `手機金額欄顯示日圓 1400 且鍵盤顯示算式「820 + 580」`
- [X] T025 [P] [BDD-RED] `小安的手機加總鍵盤已有「820 + 580」且兩人均分`
- [X] T026 [P] [BDD-RED] `小安完成手機加總`
- [X] T027 [P] [BDD-RED] `新增支出金額為日圓 1400 且每人預覽為日圓 700`
- [X] T028 [P] [BDD-RED] `小安的手機加總鍵盤原金額為日圓 120 且暫算為「820 + 580」`
- [X] T029 [P] [BDD-RED] `小安取消手機加總`
- [X] T030 [P] [BDD-RED] `新增支出恢復日圓 120 及原分攤預覽`
- [X] T031 [P] [BDD-RED] `小安的手機新增支出有未完成算式「820 +」`
- [X] T032 [P] [BDD-RED] `小安嘗試完成未完成的加總`
- [X] T033 [P] [BDD-RED] `加總提示修正並保留輸入且帳本未新增支出`
- [X] T034 [P] [BDD-RED] `小安的桌機新增支出選定日圓及兩人均分`
- [X] T035 [P] [BDD-RED] `小安在桌機金額欄輸入「820 + 580」`
- [X] T036 [P] [BDD-RED] `桌機加總為日圓 1400 且每人預覽為日圓 700`
- [X] T037 [P] [BDD-RED] `小安已確認早餐的日圓加總 1400 及兩人均分`
- [X] T038 [P] [BDD-RED] `小安保存已確認的快速支出`
- [X] T039 [P] [BDD-RED] `帳本新增早餐日圓 1400 且保留確認的分類與人員`
- [X] T040 [P] [BDD-RED] `小安的旅行有六個近期品項組合及四種幣別`
- [X] T041 [P] [BDD-RED] `近期品項顯示最近五組並區分早餐的兩種分類`
- [X] T042 [P] [BDD-RED] `小安的幣別選單已有三種近期幣別且歐元未置頂`
- [X] T043 [P] [BDD-RED] `小安在新增支出的幣別選單搜尋「EUR」`
- [X] T044 [P] [BDD-RED] `幣別搜尋結果提供可選歐元`
- [X] T045 [P] [BDD-RED] `小安在空旅行手動填妥日圓 120 車票`
- [X] T046 [P] [BDD-RED] `小安保存已填妥的車票`
- [X] T047 [P] [BDD-RED] `空旅行新增日圓 120 車票`
- [X] T048 [P] [BDD-RED] `小安已將美元 12.50 草稿切換至日圓`
- [X] T049 [P] [BDD-RED] `小安嘗試保存精度不相容的支出`
- [X] T050 [P] [BDD-RED] `金額提示精度修正且未新增支出`
- [X] T051 [P] [BDD-RED] `小安開啟有四種近期幣別的選單`
- [X] T052 [P] [BDD-RED] `幣別選單只置頂最近三種幣別`
- [X] T053 [P] [BDD-RED] `小安的四幣別旅行已開啟新增支出`
- [X] T054 [P] [BDD-RED] `手機暫算的每人預覽為日圓 700`

- [X] T055 subagent review (phase quality gate)
  - Dependencies: T003–T054；對照兩份 feature、唯一 DSL、真實 fixture／oracle 與測試結果，確認無 undefined step，失敗僅為產品行為；記 findings、修正及重新審查。

## Phase 4A: ADD Feature File - backend/expenses/近期支出快選來源.feature

**Goal**：落實同旅行近期來源、授權、排序、去重及限制，並保護既有寫入與清單語意。

**Shared Must Read**: `specs/truth/features/backend/expenses/近期支出快選來源.feature`；`specs/truth/features/backend/expenses/dsl.md` -> `近期支出快選來源（013）`；`truth-delta.md` -> `/dsl-refine`、`/api-plan`、`/data-plan`；`specs/truth/contracts/groups/expenses.yaml` -> `recentExpenseOptions`、`createExpense`、`listExpenses`；`specs/truth/contracts/components/schemas/expenses.yaml` -> `RecentExpenseOptions`；`specs/truth/data/data-model.dbml` -> `expenses`；`specs/truth/techstack.md` -> `快速輸入支出`；`plan.md` -> 介面 2、3。

**受影響畫面與完成證據**：後端無獨立畫面；其結果供 C 類新增支出使用。

**Boundary**：只處理本 feature 權威投影及權限；同旅行現存支出、createdAt／id 次序、品項名稱＋分類及幣別去重、5／3 上限；不改 create/list 契約或引入未經評估的新持久化。Dependencies: T055。

**Test Scope**：`specs/truth/features/backend/expenses/近期支出快選來源.feature` 的全部 Rule，真 API／隔離 PostgreSQL；`pnpm test:api -- --grep @P013`（若 runner 不轉遞參數，使用 `pnpm exec bddgen -c apps/api/playwright.config.ts` 後 `pnpm exec playwright test -c apps/api/playwright.config.ts --grep @P013 --workers=1`）。依必要回歸共享權限與支出查詢。

- [X] T056 [BDD-GREEN] 實作近期選項並讓後端 Test Scope 全綠，保存權威狀態與 API 證據。
- [X] T057 [BDD-REFACTOR] 在綠燈下整理查詢及授權邊界，重跑後端 Test Scope；查詢策略有變動時依風險量測並記錄。

## Phase 4B: ADD Feature File - frontend/expenses/快速輸入支出.feature

**Goal**：落實快選、幣別、手機計算鍵盤、桌機加法與有效保存。

**Shared Must Read**: `specs/truth/features/frontend/expenses/快速輸入支出.feature`；`specs/truth/features/frontend/expenses/dsl.md` -> `快速輸入支出（013）`；`truth-delta.md` -> `/dsl-refine`；`specs/truth/contracts/groups/expenses.yaml` -> `recentExpenseOptions`、`createExpense`；`specs/truth/data/data-model.dbml` -> `expenses`；`specs/truth/techstack.md` -> `快速輸入支出`；`plan.md` -> 介面 1 及 C 分流；`ui/ui-plan.md` -> approved 四個 frame、固定基準、互動與已知狀態；`dsl-refine-review.md`。

**受影響畫面與完成證據**：`expenses/create/013/mobile/entry`、`desktop/entry`、`currency/menu`、`mobile/calculator`；固定基準 `8fc9f94134c66ffd29918014b950894b1007aa86` 的 `specs/ui-baseline/expense-create-baseline.md`、`.pen` 與同版預覽，確認的 013 設計及產品版本記錄於 `ui/ui-plan.md`。比較實際入口與同尺寸、可比較資料；長名稱、載入／錯誤、空值、金額無效與保留草稿依 UI 註記核對。代表手機畫面必須完成 T060 才能解鎖共用版型其他畫面的設計比對；桌機完整排版與 VoiceOver 集中人工驗收。

**Boundary**：不改業務規則或把暫算當已保存；不以設計核准替代產品驗收。先執行 T055、T056；精確金額、緩存範圍與既有分攤使用權威規則；參照 web-accessibility skill 及焦點自查契約。

**Test Scope**：`specs/truth/features/frontend/expenses/快速輸入支出.feature` 全部 Rule，手機 Chromium 真 API／DB 為主，桌機直接輸入及精度案例在桌機；`pnpm exec bddgen -c apps/web/playwright.config.ts` 後 `pnpm exec playwright test -c apps/web/playwright.config.ts --grep @P013 --workers=1`。WebKit 焦點／觸控與桌機 smoke 按上表選取，無全矩陣；人工分工另見 T062。

- [X] T058 [BDD-GREEN] 完成近期品項／幣別、加法與手機底部鍵盤，使 Test Scope 全綠；單元核對精度、溢位與取消恢復，並保留既有行為。
- [X] T059 [BDD-REFACTOR] 整理表單、精確金額與快取責任；重跑本 Test Scope 與受影響 011 focused 回歸，不新增重複 support。
- [X] T060 代表畫面自查：同產品版本以手機 390×844 真入口核對 `jWv7h`／`rcIvy`；逐項記錄設計預期、實際、差異、截圖與處理；依 Rule 5 實測 Tab／Shift+Tab、Enter／Space／Escape、可見焦點與觸控進出／回焦，記瀏覽器、角色、未驗項。Dependencies: T058、T059；不宣稱真機或 VoiceOver 已驗。

## Phase 5: 整合回歸與人工驗收

- [X] T061 執行風險分層整合回歸並準備 `validation.md` 驗收包。Dependencies: T057、T059、T060。在可取回的同一正式建置或待驗收版本，以擁有者及共享旅伴走「選早餐→切幣→820+580→確認分攤→保存」；核對 DB／API 與畫面。記版本、環境、入口、角色、步驟、預期／實測、截圖、差異、測試命令、資源回收及未驗項；跑既有 011、金額、搜尋、共享權限 focused 回歸、typecheck／lint 與必要完整回歸，逐一記實際範圍。
- [ ] T062 [USER-CONFIRM] 使用者集中驗收手機及桌機，含桌機完整排版、長內容、真機觸控與 VoiceOver。前置 T061；依 `validation.md` 指定產品版本、入口、角色和可重現步驟展示，記使用者原回覆與具體範圍。未確認或要求修改維持未完成；只阻擋依賴人工結果的 T063 與後續回填。

## Phase 6: UI quality gate

- [ ] T063 subagent review (UI quality gate)。Dependencies: T060、T061、T062；由未參與受審實作的 reviewer 核對 `ui/ui-plan.md`、四個 frame 與同版預覽、固定基準、產品版本、手機代表畫面及桌機差異、觸控／鍵盤證據與使用者集中驗收。記錄 findings、逐項修正及重新審查；不得以功能綠燈或無溢出代替視覺核對，不改 truth 或增加 feature。

## Phase 7: 驗收後基準回填

- [ ] T064 回填已驗收的新增支出畫面至 `specs/ui-baseline/split-ledger.pen`、相關 `previews/` 與 `expense-create-baseline.md`／README。Dependencies: T061、T062、T063；讀取固定起點及最新基準，核對其他 plan 的成果，整合不重疊改動，同畫面衝突回交 owner。記產品 commit、範圍、差異、預覽及更新紀錄；未驗收提案不得升為基準。
- [ ] T065 subagent review (baseline backfill)。Dependencies: T064；由未參與回填者核對基準 diff、產品版本、已確認設計、預覽與索引並記證據；通過後才可宣稱 plan 完成。
