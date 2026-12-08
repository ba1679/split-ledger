# 任務規劃｜011 手機與桌機新增支出

**Plan package** `specs/plans/011-mobile-expense-entry/`\
**核心輸入** [spec.md](spec.md)、[plan.md](plan.md)、[truth-delta.md](truth-delta.md)、[15 個總驗收的 DSL 對照](dsl-refine-review.md)、[核准的 v2 與畫面索引](ui/ui-plan.md)。技術依據為 `specs/truth/techstack.md`。本包無獨立 `research.md`，沿用既有技術。API、資料與後端 Feature 採既有規格及必要回歸。

## 任務綁定契約

- 路由為 `/trips/:tripId/expenses/new`。兩端共用付款人預設、分攤模式、精確值來源與儲存。手機從金額下方摘要選人，底部面板的暫存、完成與取消皆屬手機。桌機保留原欄位順序、內嵌名單與人均預覽，在分攤標題與名單之間加兩個快選。
- Phase 1 省略，因為沿用現有 React、Playwright BDD、精確金額與測試資料庫。Phase 2 建測試前置。Phase 3 先對齊兩個前端 Feature 的測試。通過獨立審查才啟動 Phase 4 產品實作。
- 產品實作順序為 T039 → T040 → T041 → T043 → T044 → T042 → T045。共用 Feature 的部分手機案例須透過正式面板準備付款或自訂分攤，故 T042 等兩種面板接通再收全綠。
- `truth-delta.md` 的 ADD 由兩個 Feature phases 承接。API 與資料 NOOP 沿用 `specs/truth/contracts/groups/{trips,members,expenses,sharing}.yaml` 的讀取、建立、查證契約及 `specs/truth/data/data-model.dbml` 的旅行身分與支出分攤模型。正式保存維持單一明確寫入，只有表單儲存會送出。

## UI 分流、資源模式與 session checkpoints

- 手機摘要、面板與兩端快選為 C 類。桌機原欄位、現有付款單選／分攤多選、人均預覽，與兩端日期、分類、既有回饋及返回為 B 類。受影響狀態、導航、AppShell 與元件沿用範圍，以 [UI 核對與畫面索引](ui/ui-plan.md) 為準。
- 固定新增支出基準 `specs/ui-baseline/expense-create-baseline.md` @ `8fc9f94134c66ffd29918014b950894b1007aa86`，共享帳本基準 `specs/ui-baseline/shared-trip-ledger-baseline.md` @ `c03d313615b23f3d799d6877441a40de3e97ff2c`。沿用區域另對同路由、同角色、同尺寸的產品 `c990be8b8583373fdd0a62385aa7e3005d28dc3c` 及 `ui/evidence/main-*`。設計是 [expense-entry-v2.pen](ui/expense-entry-v2.pen) 與七張同版預覽，2026-12-07 已確認，完整雜湊見交接。
- [原型交接](ui/ui-plan.md#prototype-選用與問題決策)保留本 chat 的 `expense-split-prototype.html` 與確認依據，約束手機快選、暫選與人均更新。它提供互動語意。產品 UI 驗收使用實際建置。
- 資源模式按 [低記憶體契約](../../../.agents/skills/shared/low-memory-execution.md)採 `low-memory-16gb`，主機 16 GiB，主代理逐筆實作，至多一名輔助做獨立審查。開始時在 `handoff.md` 登記實作／審查 agent ID、程序基線、啟動的 DB／API／Vite／瀏覽器與可用的關閉方式。一個重型工作、一個 worker。先 Chromium，再按風險跑 WebKit，完成一批先回收，再開下一個重型工作。
- 驗收後的基準回填限本輪已驗收的新增支出畫面、元件、索引與同版預覽。T049 依賴產品確認、獨立 UI gate 與整合回歸，T050 獨立核對。

| Checkpoint | 完成條件與證據 | 下一範圍 |
| --- | --- | --- |
| 測試審查 T038 | 正式 runner 的 51 個案例唯一綁定，聚焦 RED 或現行已符合的證據經獨立核對 | 共用草稿 T039 |
| 代表畫面 T040、T041、T043 | 手機首屏、桌機分攤區與手機代表面板逐次自查，記錄畫面與互動比對 | 首屏可接手機面板，桌機可接共用 Feature 收尾，分攤面板可接付款人與其他狀態 |
| 整合 T046 | 新舊回歸、觸控與鍵盤自查完成，產出可取回產品版本與驗收包 | 使用者集中驗收 T047 |
| UI 交付 T048、T050 | 同版產品確認、設計比對及基準回填獨立核對有據 | 完成 011 |

每個 checkpoint 更新 `handoff.md`，包含 plan、task／slice／requested step、HEAD／branch、dirty 與未追蹤檔清單、diff 摘要、證據位置、未完成工作及下一個已解鎖範圍。實際驗證寫入 `validation.md` 並連到命令、結果與必要產物。

## 驗證範圍與責任

依 [測試交付契約](../../../.agents/skills/shared/testing-delivery.md)與 [DSL 驗收對照](dsl-refine-review.md)分配。既有測試保留語意與已知瀏覽器缺陷回歸。若舊測試把手機內嵌名單當成操作方式，對齊 locator／helper 至手機的完成操作，並保留保存、精度、授權與失敗斷言。真有舊 truth 互斥時，帶具體案例回交 `/dsl-refine`。

| 驗證範圍 | 環境、證據及責任 |
| --- | --- |
| 手機端共用 17 例＋面板 18 例 | Chromium、390 × 844、可送出觸控事件的 context、繁中與台北時區。面板全檔只走手機。付款與分攤面板的開啟、完成／取消回焦、Escape 及可見焦點以 WebKit 選代表案例重驗。Space 與回焦另依 DSL 使用真正鍵盤事件。 |
| 桌機端共用 16 例 | Chromium、1440 × 900。走內嵌名單、快選啟用、選人與預覽、儲存。WebKit 僅選桌機鍵盤快選與既有焦點風險 smoke。 |
| 真實保存與獨有的舊回歸 | 隔離 PostgreSQL、真 API、穩定成員 ID 與真實操作者 session。核對一筆新增、原幣別與精確份額、授權、草稿／保存結果查證，取消與預覽無新增。既有日期、分類、編輯與金額精度由 T046 各自收證。 |
| UI 產品證據 | 代理製作同尺寸、同角色、同路由與可比較資料的產品截圖及差異對照。代理先做觸控與鍵盤自查，使用者另驗完整桌機排版、長內容、實機軟鍵盤及 VoiceOver。分開記錄自動驗證、自查、待人工、使用者已確認。 |

**執行入口**

- 使用 repo 指定的 Node 24.22.2 與 pnpm 11.25.0。測試前置在 repo 根目錄執行 `docker compose up -d --wait test-db`，沿用 `apps/api/tests/support/database.ts` 的隔離資料庫 `127.0.0.1:54330`。BDD 以 `pnpm exec bddgen -c apps/web/playwright.config.ts` 生成，使用 `pnpm exec playwright test -c apps/web/playwright.config.ts --project=chromium --workers=1 --grep @P011` 跑 011 全部，先同命令加 `--list` 核對。分檔在命令追加 feature 原檔名加 `.spec.js` 的路徑片段，分裝置或 Rule 依生成的完整標題過濾並記錄清單。WebKit 將 project 改為 `webkit`，另選對應案例名稱。browser project 及案例列的裝置分開設定。
- 既有 Web BDD 使用相同 runner，按 T046 指定檔名過濾。Focused support 使用 `pnpm test:web-support --project=chromium --workers=1` 加 T046 指定的檔案路徑，已知 WebKit 焦點缺陷使用同入口及對應 project。保留既有 runner 預設保護範圍。
- 工程檢查按 T046 的改動執行 TypeScript、lint、格式、build 與必要的原精度 regression。無新增套件、遷移或效能預算。若改到既有共用數值程式，重跑相關 `pnpm test:unit` 精確值案例。驗收紀錄附版本、命令、清單、結果及未驗項目。

## Phase 2: Foundational

**Goal** 建立共用測試落點與真實 fixture 的前置。

- [X] T001 建好 011 前端 stepdef 落點與裝置 context 接線
  - Read `apps/web/playwright.config.ts`、`apps/web/tests/support/fixtures.ts`、`apps/web/tests/steps/shared/T156.ts`。
  - 只做 011 的 stepdef 目錄接線及共用裝置 context 建立骨架。兩種 context 可直接用於既有 `page` 流程或將對應 Page 傳給共用 helper。手機的觸控能力在建立 context 時設定。核對既有專案入口仍可發現舊步驟。
  - 不做 011 的 DSL 綁定、裝置 Given 實作或任何產品碼。
- [X] T002 建好可重用的 011 真資料 fixture 骨架
  - Read `apps/web/tests/support/accounts-categories-trips.ts`、`apps/web/tests/support/splitting/shared-ledger-fixture.ts`、`apps/api/tests/support/sharing/share-fixture.ts`、`truth-delta.md` 的 API 與資料 NOOP。
  - 只做沿用隔離測試世界的 seed、ID 映射、角色與原帳本讀回接口，讓後續步驟可取得擁有者、已連結、未連結、連結後停用的設定。驗證 fixture 接線能讀回成員 ID 與角色。
  - 不做使用者動作、011 斷言、另建測試環境或正式資料模型修改。

## Phase 3: Test Alignment & Implementation

**Goal** 以一條 DSL 一個 task 對齊本輪新增的 35 句，兩份 Feature 一批審查。

**DSL 參照**

- 以下每句用 `specs/truth/features/frontend/expenses/dsl.md` 的「新增支出付款人、分攤快選與手機底部選人」同名列，依「Playwright BDD 實作語意」落實前態、操作或斷言。共用 `使用者開啟新增支出表單` 仍由 `specs/truth/features/frontend/dsl.md` 與 `apps/web/tests/steps/shared/T156.ts` 承接，重用其開啟動作與網路監測。裝置接線保留原共用步驟語意。
- T003–T020 對應模組 DSL 的表單、身分、快選、金額、幣別與儲存。T021–T037 為手機面板語句。共用的裝置、身分、前態、表單與帳本斷言也供手機面板使用。

**Markers**

- `[BDD-RED]` 寫出 ADD 句的 stepdef，測試能綁定，有可追溯的產品 RED 或已滿足證據。此輪 DSL 清單無語意 MODIFY／DELETE，無 `[BDD-ALIGN]`／`[BDD-REMOVE]`。
- `[P]` 標識可分開實作的 DSL task，資源模式仍逐筆。

**Shared Must Read**

- 兩個 `specs/truth/features/frontend/expenses/` 新 Feature、同模組及前端根 `dsl.md`、`truth-delta.md` 的 /dsl-refine ADD 列。
- `apps/web/tests/steps/shared/T156.ts`、`apps/web/tests/support/fixtures.ts`、`apps/web/tests/support/accounts-categories-trips.ts`、`apps/web/tests/support/splitting/{expense-draft,expense-field-validation-result,save-shared-expense}.spec.ts`。優先沿用 fixture、表單 helper 及權威狀態讀回，手機面板用已有焦點測試模式。每句以其落入的 Feature 案例收證，無須為每句添加 support spec。

**Boundary**

- 只改 stepdef 與直接依賴的測試 helper。透過 UI 操作及真 API 斷言，安排前態與唯一 Act 分開。面板 Arrange 須能區分開啟前已套用與目前暫存狀態。
- 逐句階段若其餘步驟尚未備妥，可用暫存的隔離設定檢查該綁定，並記錄仍需的案例依賴。正式設定保留 `fail-on-gen`。T038 才收全批生成、列舉及實際 focused run，禁止把 fixture 錯誤、未定義步驟或固定等待當成功的 RED。

**Parallel Hint**

- T003–T037 依 T001、T002 完成後逐筆驗證及回寫。共用 test helper 的變動先整合後才繼續依賴它的 stepdef。T038 由未參與本批實作的固定審查者執行。

- [X] T003 [P] [BDD-RED] `使用"{裝置}"的新增支出操作環境`
- [X] T004 [P] [BDD-RED] `旅行有可記帳的"{身分}"`
- [X] T005 [P] [BDD-RED] `新增支出已填"{項目}"、"{幣別}"、"{金額}"，付款人為"{付款人}"`
- [X] T006 [P] [BDD-RED] `新增支出的原分攤為"{方式}"，成員為"{名單}"`
- [X] T007 [P] [BDD-RED] `新增支出顯示付款人為"{付款人}"`
- [X] T008 [P] [BDD-RED] `新增支出的分攤狀態是"{方式}"、分攤者為"{名單}"、每人預覽為"{預覽}"`
- [X] T009 [P] [BDD-RED] `新增支出依"{裝置}"的資訊順序顯示分攤控制`
- [X] T010 [P] [BDD-RED] `新增支出的"{快選}"快選為"{可用性}"`
- [X] T011 [P] [BDD-RED] `使用者啟用分攤快選"{快選}"`
- [X] T012 [P] [BDD-RED] `使用者在桌機付款人名單選擇"{成員}"`
- [X] T013 [P] [BDD-RED] `使用者在桌機分攤名單取消勾選"{成員}"`
- [X] T014 [P] [BDD-RED] `使用者將新增支出的金額改為"{金額}"`
- [X] T015 [P] [BDD-RED] `使用者將新增支出的幣別切換為"{幣別}"`
- [X] T016 [P] [BDD-RED] `新增支出的金額欄保留"{幣別}" "{金額}"`
- [X] T017 [P] [BDD-RED] `使用者儲存新增支出`
- [X] T018 [P] [BDD-RED] `新增支出的"{欄位}"提示修正並保留草稿`
- [X] T019 [P] [BDD-RED] `帳本未新增這筆支出`
- [X] T020 [P] [BDD-RED] `旅行帳本新增一筆"{項目}" "{幣別}" "{金額}"，付款人為"{付款人}"，分攤者為"{名單}"`
- [X] T021 [P] [BDD-RED] `使用者開啟手機"{面板}"面板`
- [X] T022 [P] [BDD-RED] `手機"{面板}"面板開啟且焦點在面板內`
- [X] T023 [P] [BDD-RED] `手機付款人面板只選取"{成員}"`
- [X] T024 [P] [BDD-RED] `手機分攤面板已開啟，暫選"{成員}"`
- [X] T025 [P] [BDD-RED] `手機分攤面板已用"{操作}"放棄暫選的"{成員}"`
- [X] T026 [P] [BDD-RED] `手機付款人面板已開啟，暫選"{成員}"`
- [X] T027 [P] [BDD-RED] `使用者在手機分攤面板取消勾選"{成員}"`
- [X] T028 [P] [BDD-RED] `手機分攤面板暫選"{成員}"，每人預覽為"{預覽}"`
- [X] T029 [P] [BDD-RED] `手機面板開啟前的表單選擇尚未被套用新值`
- [X] T030 [P] [BDD-RED] `使用者在手機"{面板}"面板按"完成"`
- [X] T031 [P] [BDD-RED] `使用者以"{操作}"關閉手機"{面板}"面板`
- [X] T032 [P] [BDD-RED] `手機"{面板}"面板關閉並回焦原觸發列`
- [X] T033 [P] [BDD-RED] `新增支出其餘欄位保留面板開啟前的值`
- [X] T034 [P] [BDD-RED] `手機分攤面板維持開啟並提示至少選一位分攤者`
- [X] T035 [P] [BDD-RED] `手機分攤面板的鍵盤焦點在"{成員}"`
- [X] T036 [P] [BDD-RED] `使用者在手機分攤面板按 Space`
- [X] T037 [P] [BDD-RED] `手機分攤面板的鍵盤焦點仍在"{成員}"且可見`

- [X] T038 subagent review (phase quality gate)
  - Dependencies T003–T037。用正式設定生成兩個 Feature，核對 Chromium `--list --grep @P011` 共 51 個案例，核對 root `T156` 仍唯一綁定與既有 Feature 可生成。執行聚焦 RED，區分產品落差和既有已符合的斷言。待後續 GREEN 才能到達的斷言記錄其前置及重驗入口。
  - 審查真資料前態、手機 touch、桌機內嵌定位、單一 Act、面板暫存和表單快照、無寫入及帳本精確讀回。修正 findings 並複審，將差異、命令及結果寫入 `validation.md`，通過後解鎖 T039。

## Phase 4A: ADD Feature File - frontend/expenses/新增支出付款人與分攤.feature

**Goal** 實作兩端共用付款、分攤與儲存；分別接上手機首屏摘要與桌機內嵌控制。

**Shared Must Read**

- `specs/truth/features/frontend/expenses/新增支出付款人與分攤.feature`、`specs/truth/features/frontend/expenses/dsl.md` 的表單與儲存列、`specs/truth/features/frontend/dsl.md` 的開表單列、`truth-delta.md` 的前八個 Feature Rule ADD、模組 DSL 的表單及儲存兩列。
- `plan.md`「系統介面的盤點」「UI 影響分流與交接依據」，`spec.md` FR-001–007、FR-009–011 與 NFR-002–003。身分、有效成員、原幣別精度及保留的儲存查證以本檔「任務綁定契約」引用的契約與資料模型為準。
- [v2 核准、畫面索引與行為註記](ui/ui-plan.md#設計交付與確認)。手機用 `mobile/initial`、`mobile/all`，桌機用 `desktop/all`、`desktop/split`；固定基準及同條件產品證據見「UI 分流」。共用頁首、返回、手機三項底部導航、桌機側欄，沿同版現行產品和共享帳本基準。
- `apps/web/src/app/App.tsx`、`apps/web/src/features/expenses/{ExpenseForm.tsx,expense-draft.ts,money.ts,save-outcome.ts,ledger.css}`、既有翻譯資源、`packages/shared` 金額運算；UI 實作載入 `web-accessibility`。

**Boundary** 產品改動限新增支出與其草稿。編輯、歷史成員與舊支出精度沿既有語意。手機選人觸發列在 T040 建好，面板功能在 Phase 4B 接上。桌機不掛載底部選人面板。

- [X] T039 [BDD-GREEN] 共用新增支出狀態、預覽與保存
  - Dependencies T038。從目前操作者的有效旅行成員預填付款人，分攤初始待選。未連結或連結成員停用時留待選。待資料就緒才開放適用控制。
  - 共用「僅付款人」「全員均分」「自訂」及待選狀態。有效付款人才能套用僅付款人，換人時只讓該模式跟隨。全員取有效成員，自訂集合獨立於付款人。草稿恢復保留已套用模式與名單，兩個模式集合相同時仍保留選擇意圖。
  - 由原數字字串、幣別與已套用成員集合計算人均預覽。切幣保留數字，無有效金額或空集合清掉舊預覽，必要時標「約」。保存傳明確付款人、分攤人 ID 與原幣金額，缺漏引導修正、保留草稿、無寫入。沿用服務端驗證、原操作收據與清單讀回，驗明確成功只新增一次。此 task 先用現有控制驗可達的共用狀態，全部到位以 T042 收全綠。
- [X] T040 [BDD-GREEN] 手機首屏摘要與快選
  - Dependencies T039。於金額／幣別與日期／分類之間接付款人、分攤者、人均預覽和兩個快選。首屏顯示待選與快選狀態，提供對應人員控制的可命名觸發列。重用原表單、導覽、日期、分類與保存。觸發列的面板接線由 T043 承接。
  - 代表畫面 checkpoint 以 390 × 844 核對 `mobile/initial`、`mobile/all`。TWD 600 驗僅付款人 TWD 600、全員各 TWD 200，檢查區塊順序、字體、配色、間距、頁首／底部導覽與點按焦點。存同版截圖、畫面差異與處理結果；通過後可接用相同摘要的 T043。
- [X] T041 [BDD-GREEN] 桌機在原分攤區加入並接通兩個快選
  - Dependencies T039、T040，依序整合共用表單。保留原欄位與側欄、內嵌付款單選及分攤多選。快選放在分攤標題與勾選名單間，手動選擇即套用，顯示人均於原位置。保存沿原操作列。
  - 代表畫面 checkpoint 以 1440 × 900 核對 `desktop/all`、`desktop/split` 的局部快選、原欄位／名單相對順序，按同捲動位置比對。做 Space／Tab smoke、名單與份額更新，保存同版證據；桌機完整視覺交 T047。
- [X] T042 [BDD-REFACTOR] 收斂兩端重用並保持共用 Feature 全綠
  - Dependencies T040、T041、T044。先跑完整 Test Scope 確認全綠，包含由手機面板建態的共用案例。整理新增表單共用狀態與投影，保留兩端各自的輸入方式，以及舊編輯與歷史精度。重跑完整 Test Scope，記錄通過案例與代表畫面自查。

**Test Scope**

- 用「執行入口」按檔案過濾 `新增支出付款人與分攤.feature.spec.js`。Chromium 33 例，依案例的裝置建立手機 390 × 844 或桌機 1440 × 900。驗四種身分前態、兩端快選及更新差異、桌機直接選人、無效／清空金額及切幣、缺漏無保存、真帳本精確讀回。WebKit 代表性桌機快選及鍵盤焦點在 T046 收證。
- 自動化核對首屏資訊順序、控制項與人均結果。人工依畫面索引驗完整桌機、長姓名及輔助科技。T041 與 T046 提供可重演的產品證據。

## Phase 4B: ADD Feature File - frontend/expenses/手機新增支出的底部選人.feature

**Goal** 在手機新增支出表單接上付款單選及分攤多選面板。完成套用，取消／Escape 放棄，預覽跟隨暫存分攤。

**Shared Must Read**

- `specs/truth/features/frontend/expenses/手機新增支出的底部選人.feature`、`specs/truth/features/frontend/expenses/dsl.md` 的手機面板列及共用狀態、`truth-delta.md` 的七個手機 Rule ADD 與手機面板 DSL 列。
- `plan.md` 手機 C 類與情境 4–10、`spec.md` FR-003、FR-007–010、NFR-001。沿用 Phase 4A 已套用的草稿模式與預覽運算。帳本真實讀回仍用本檔「任務綁定契約」引用的既有契約。
- [手機 v2 畫面及註記](ui/ui-plan.md#畫面交接索引)的 `mobile/payer-sheet`、`mobile/share-sheet`、`mobile/custom-save`，背景摘要及回焦對應 `mobile/initial`、`mobile/all`。基準與同條件產品擷取見「UI 分流」。同一新增支出路由、頁首與固定底部導覽，面板需清楚阻隔背景互動。參照已確認原型的快選及面板暫存決策，以及 `web-accessibility` 的 modal、鍵盤與焦點條目。

**Boundary** 面板只在手機新增支出。面板內修改只作用於面板暫存。「完成」套用草稿，使用原表單的獨立「儲存支出」寫入。

- [X] T043 [BDD-GREEN] 手機分攤面板與即時暫存預覽
  - Dependencies T040 的代表畫面自查、T041 的桌機接線及 T039 的狀態／預覽。從分攤列開啟既有草稿所選的名單，使用具名稱的 modal 與原生勾選。勾選立即更新面板的人數與人均預覽，保留背景已套用的值，停用成員不出現在可選名單。
  - 實作完成、取消與 Escape，關閉後回原觸發列；空集合保留點選修正的入口與提示，清除面板的舊額。面板動作無保存請求。
  - 代表畫面 checkpoint 以 Chromium 390 × 844、TWD 600 從全員改兩人，核對 `mobile/share-sheet` 與 `mobile/custom-save`，預覽與套用各為 TWD 300。做觸控與鍵盤、焦點入場／回焦／可見性比對，保留同版差異證據後才套用同一面板樣式到 T044。
- [X] T044 [BDD-GREEN] 手機付款單選面板與兩種面板的邊界狀態
  - Dependencies T043。付款面板依已套用人員帶入單選，完成才套用。套用後僅付款人模式跟隨，全員及自訂模式保留集合；取消／Escape 回焦並還原，重開讀回已套用資料。補上長名單、窄手機及操作列可達性，保留可見焦點與原表單其他欄位。
  - 以 `mobile/payer-sheet` 同尺寸核對面板、原選項與主要操作；記錄窄手機與長姓名是否遮住完成／取消。實體軟鍵盤與 VoiceOver 留 T047，T046 先收代理自查。
- [X] T045 [BDD-REFACTOR] 收斂手機面板共用操作並跑全量手機面板案例
  - Dependencies T042、T044。先跑完整面板 Test Scope 確認全綠。整理面板的焦點入場／返回、選擇套用與清理，付款單選和分攤多選保留各自語意。重跑以下 Test Scope 與共用 Feature 的手機列，整理手機同版產品截圖及差異證據。

**Test Scope**

- 用「執行入口」按檔案過濾 `手機新增支出的底部選人.feature.spec.js`，Chromium 390 × 844、觸控 context，全檔 18 例。覆蓋開啟帶回、暫存更新、付款與分攤完成、取消／Escape 及重開、零人修正、Space 與可見焦點。保存及無寫入狀態以真帳本核對。重驗共用 Feature 的手機 17 例以檢查面板接線後的摘要仍一致。
- WebKit 在 T046 選取開啟、完成、取消、Escape 與可見焦點的代表手機案例。實機軟鍵盤、長內容與 VoiceOver 由 T047 集中確認。

## Phase 5: 整合回歸與產品驗收包

- [X] T046 [REGRESSION] 驗證整合產品並準備同版驗收包
  - Dependencies T042、T045。以持續可取回的候選 Git commit 或固定可重現建置，在隔離資料、正式 migrations 下跑 011 Chromium 全部 51 例與上述 WebKit 風險範圍。記錄案例清單與結果。
  - 重跑既有 Web BDD `expenses/{expense-recording-and-totals,shared-expenses-and-share-display,共享記帳與已連結帳務,date-selection-and-focus,pagination-and-save-outcomes}.feature.spec.js` 和 `categories/category-management-and-device-default.feature.spec.js` 的受影響流程。Focused support 沿用 `expense-form.spec.ts`、`date-picker.spec.ts`、`focus-behavior.spec.ts`、`save-outcomes.spec.ts`，及 `splitting/{expense-calendar,expense-draft,expense-member-options,save-shared-expense,expense-recovery,saved-three-way-expense-result,expense-field-validation-result}.spec.ts` 的受影響案例。驗日期、角色分類、既有編輯／精度、草稿恢復、待確認與去重。保留其既有斷言與必要的跨瀏覽器焦點回歸。依序跑 `pnpm typecheck`、`pnpm lint`、`pnpm format:check`、`pnpm build`，記錄結果。
  - 依 [UI 焦點規則](../../../.agents/skills/shared/testing-delivery.md#rule-5---ui-焦點的觸控與鍵盤自查)記錄觸控開啟／選取／關閉、無多餘持續外框，及鍵盤 Tab／Shift+Tab、Enter／Space、Escape、焦點入場與回觸發列。也驗桌機快選、內嵌名單和儲存可用鍵盤完成。焦點可見且未被導覽或浮層完全遮蔽，未驗項目明列。
  - `validation.md` 附環境、版本、入口 `/trips/:tripId/expenses/new`、測試旅行與使用角色。手機擁有者用 TWD 600 驗 1／3／2 人分攤的 600／200／300、完成／取消與帳本無提前新增。桌機用已連結角色驗預填、兩個快選與手選，用未連結且可記帳角色驗補選付款後再儲存。按 UI 索引提供同尺寸／同資料的代表產品畫面、預期、實際、差異、影響與處理。製作短步驟清單給 T047，分開記錄自查與實機待驗。
- [ ] T047 [USER-CONFIRM] 使用者集中驗收同版手機與桌機
  - Dependencies T046；確認者為使用者。使用 T046 驗收包與已確認 v2，核對全流程、桌機完整排版、手機長內容與實機軟鍵盤、VoiceOver 可取得控制名稱、選取狀態與更新後人均額。依包內角色、版本、入口、測試資料與畫面 ID 核對。
  - 通過條件為針對待驗產品版本明確確認並記下範圍、差異處置及實際實機／輔助科技結果。待確認或版本有關聯變動時保持未完成並更新證據。T048、T049、T050 等待此確認，其他可獨立修正可續跑。

## Phase 6: UI quality gate

- [ ] T048 subagent review (UI quality gate)
  - Dependencies T046、T047。固定基準、核准 v2、互動確認、產品固定版本與驗收包齊全後，由未參與 UI 實作的審查者讀最新 diff、七個畫面對照、各輸入方式的自查及實際人工確認。核對更新限同路由、手機專用面板、桌機原版面及快選位置，跨畫面一致性和差異均已處理。
  - 問題交回實作者修正，受影響畫面重驗並複審。在 `validation.md` 記錄結論。產品行為測試通過與此關卡各自收證。

## Phase 7: 驗收後基準回填

- [ ] T049 回填已驗收的新增支出產品基準
  - Dependencies T046、T047、T048。對照目前基準與 v2 固定起點，保留其他 plan 已整合內容。更新 `specs/ui-baseline/split-ledger.pen` 相關新增支出 frame／元件、`specs/ui-baseline/previews/` 與 `specs/ui-baseline/evidence/` 的同版相關證據，以及 `specs/ui-baseline/{expense-create-baseline,README}.md` 的產品 commit、裝置／角色／畫面範圍、差異與紀錄。
  - 手機回填摘要、兩種底部面板與套用後狀態，桌機回填加快選後的原版面及分攤區。同畫面或共享元件衝突回交 UI owner 核對，涉及設計意圖變動回到相應確認與產品驗證。自查 canvas、索引及圖檔版本一致以解鎖 T050。
- [ ] T050 subagent review (baseline backfill)
  - Dependencies T049。由未實作回填者核對基準 diff、採納的產品 commit、T047／T048 驗收範圍、可編輯 frame、預覽與索引，確認其他基準的成果獲保留。同版證據和更新紀錄一致才完成 011。
