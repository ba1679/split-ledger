# 任務規劃：多帳號共享旅行帳本

**Plan package** `specs/plans/010-shared-trip-ledgers`

**核心輸入** `spec.md`、`plan.md`、`research.md`、`truth-delta.md`、`dsl-refine-review.md`、`specs/truth/techstack.md`、`specs/truth/contracts/**`、`specs/truth/data/data-model.dbml`、`specs/truth/features/**` 與適用的 `ui/ui-plan.md`。

## 任務綁定契約

- 依 `truth-delta.md` 追溯資料、API 與介面驗收。Phase 2 建共用入口。Phase 3 只寫測試層。產品 migration、路由、授權、帳務與 Web 行為在對應實作 phase 完成。
- 本輪沿用 Fastify、Better Auth Google、PostgreSQL、Web Crypto、Vitest、Playwright Test 與 playwright-bdd。技術 truth 新增的是運用方式，無新增套件或工具配置，因此省略 Phase 1 Setup。
- 先跑後端波，再跑 B 類 Web 波。兩波各自完成 Phase 3 審查，僅解鎖對應實作。後端四份既有 feature 只調整描述範圍，既有 bindings 全數找到，逐檔安排回歸。另有一筆既有旅行清單的嚴格回應比對需要對齊新版 API schema。
- 所有勾選均須保存版本、命令、實際範圍、結果與證據。增量排程沿用本文件 ID 和有效證據，共用契約改動時重驗依賴範圍。

## UI 分流、資源模式與 session checkpoints

- **A** 涵蓋 migration、回填、交易及服務端驗證，依 DBML、OpenAPI 與研究決策完成，無獨立 UI。
- **B** 涵蓋現有新增支出表單、原支出詳情、帳本的個人花費與應收應付、個人分類分析。固定基準及路由見 Phase 4J。沿用現有欄位、導航和雙語資源。資料及行為變更無設計基準回填。
- **C** 涵蓋邀請與登入返回、共享旅行清單、管理／認領／審核／移除／退出、未連結狀態及舊版支出與查證回饋。d5 以使用者手改版為準，24 張預覽已重新比對。共享管理按鈕配色已確認，T167 處理其餘 C 類畫面與行為的確認。這些依賴等確認後先補介面 truth，再增量排 Phase 3、實作、代表畫面、人工驗收及基準回填。互動原型不製作。 [UI 索引](ui/ui-plan.md)
- **資源契約** 規劃機記憶體 18 GiB，採 `standard`，上限為一位實作者、一位未參與受審實作的 reviewer、一個重型工作、每次 runner 一個 worker。先 API，再 Web Chromium，最後跑選定的 WebKit。實作入口重新核對記憶體、壓力、Node、瀏覽器及測試 DB，必要時切換 `low-memory-16gb`，保留範圍與 review。由 `handoff.md` 登記代理 ID、使用中服務／PID、命令、停止及確認退出狀態。只回收本次啟動的資源。
- 到達下列 checkpoint 時，保存 `handoff.md`，內容包含 branch／HEAD、工作樹與未追蹤檔案、task／slice、驗證 log、review findings、尚未執行的矩陣與下一步。產品與 UI 交付證據放 `validation.md`。本文件的人工與自動證據各自記錄。

| Checkpoint | 完成條件 | 交接的下一範圍 |
| --- | --- | --- |
| 後端測試層 T130 | 所列後端 StepDef 和清單契約對齊均獨立 review 通過，保存全量生成、focused RED 與未到達步驟的具體原因 | T144 migration，接邀請、授權及帳務 |
| 後端實作 T163 | 五份新增 feature 與四份既有 feature 均依 Phase 4A–4I 完成，鎖序、回填和相容證據保存 | B 類 T131 起。前端 C 繼續等 T167 |
| B 類測試層 T143 | B 類四例均已綁定，既有路徑與 RED 證據已獨立 review | T164 |
| B 類第一組畫面及其餘畫面 T164–T165 | 先比對新增表單的同尺寸手機畫面，再交同一 feature 的原支出詳情、個人花費／應收應付與分析。保存對照、差異和相關已知缺陷 smoke | T166。本次 B 類沿現有版型。C 類代表畫面及套用同版型的工作由確認後的增量 tasks 接手 |
| 本波整合 T166 | 就緒範圍的完整回歸與證據完成 | 保留分類、C 類人工、最終 UI gate 與基準回填的續跑依賴，完整交付待增量 |

## 驗證範圍與責任

政策來源為 `research.md` 決策 4、`spec.md` SC-001～005／NFR-001～003 與 `.agents/skills/shared/testing-delivery.md`。新 step 沿用 focused feature 的同一案例。既有合成 Google provider 只代替外部身分服務，後端用真 session 和權威 DB。Vitest 用於純函式，並行交易與失敗回滾保留一次指定技術檢查，重用現有交易 hook。各層不複製整張權限矩陣。

| 範圍與來源 | 環境、風險與獨立證據 | 責任 |
| --- | --- | --- |
| 邀請與帳本存取，FR-001～003、013～014／SC-001 | API project、隔離 PostgreSQL、自有與受邀／未授權獨立 session。查邀請身分、一次生效、跨旅行縮圖及資源隔離、管理拒絕。來源為同名 acceptance 及 Phase 4A–4B | 實作者保存 focused log、資料快照及回應去識別後的證據 |
| 原同行者認領，FR-007～009／SC-003 | API 真 DB 驗連結及精確投影，對照舊支出、份額、還款、結清。B 類 Web 驗既有資訊位置及同一登入者的個人視角。來源為「認領既有同行者」及 Phase 4C／4J | 實作者 |
| 共同記帳、版本、操作查證與結束共享，FR-004～006、010～012、014／SC-002、004、005 | API 驗建立者、支出版本、回執、撤權後舊寫入及生命週期。Chromium 390×844 跑 B 類四例。WebKit 手機只選新增保存的付款／分攤觸控。桌機 Chromium 1440×900 選已連結總覽持有多幣別的代表案例。來源為對應 acceptance 及 Phase 4D–4E／4J | 實作者 |
| DBML 回填與並發不變量，NFR-001／SC-005 | 舊 migration 到新版本的整趟帳務快照、真 DB 上使用 barrier／交易 hook 驗鎖序、唯一鍵及交易回滾。無法用預先安排的單一請求代替這項技術驗證 | T144、T163 |
| 真實 Google、同裝置切換及跨裝置旅程、桌機完整呈現、繁中／英文長字串、鍵盤及 VoiceOver，NFR-002～003 | 完整 C 類產品需另提供固定版本、兩個測試用 Google 帳號、對應 frame、同資料截圖、步驟、預期和差異。一個旅程沿用同一 fixture 與驗收包。自動通過、待人工、使用者已確認分開記 | C 增量排集中人工確認，由使用者驗收。只阻擋完整產品交付、UI gate 與基準回填 |

**Runner 入口** 使用 `.node-version` 的 Node 24.22.2、repo 的 pnpm 11.25.0。測試 DB 沿用 `apps/api/tests/support/database.ts` 的隔離環境（port 54330）。先在 repo 根目錄用 `pnpm exec bddgen -c apps/api/playwright.config.ts` 或 `pnpm exec bddgen -c apps/web/playwright.config.ts` 生成。對應 Test Scope 以 `pnpm exec playwright test -c apps/api/playwright.config.ts '模組/原檔名.feature.spec.js' --project=api --workers=1` 執行。Web 用 `apps/web/playwright.config.ts` 及指定 project。先 `--list` 核對案例，再跑。手機尺寸與觸控以 fixture 顯式設定，不能只切換 Chromium／WebKit project 就算手機。單句未能整檔生成時僅用暫存隔離設定探查綁定，正式 config 保留 `fail-on-gen`，review 前執行原 config。

## Phase 2: Foundational

**Goal** 建立產品與測試共用的入口及骨架。

- [X] T001 建立資料和 API 型別落點
  - Read `truth-delta.md` 的 /data-plan 與 /api-plan、`specs/truth/data/data-model.dbml`、`apps/api/src/db/{schema,auth-schema,migrate}.ts`、`apps/api/src/app.ts` 與 `apps/api/src/modules/splitting/trip-scope.ts`。
  - 只做：確認共享模組的依賴注入、操作者與擁有者的型別邊界、操作回執與權限入口的落點。必要時加入不改變現有行為的型別／骨架。
  - 不做：新增正式 migration、掛上可用共享路由、改寫授權、交易及帳務。
  - Evidence: 沿用 `buildApp` 的同一 DB／Auth 依賴注入，後續共享 路由在同一註冊區接入。授權從 `trip-scope.ts` 延伸，行為層保留登入操作者和旅行 owner 各自識別。收據由 sharing 寫入交易擁有，正式 schema 交 T144。現有接點足夠，未增加空的產品 module。Node 24.22.2 的 API typecheck 通過，現有 ignore 已涵蓋生成檔與證據。
- [X] T002 建立多帳號共用測試骨架
  - Read `apps/api/tests/support/{fixtures,database,seed,world,google}.ts`、`apps/api/tests/support/splitting/access-fixture.ts`、`apps/api/tests/support/trip-management/access-fixture.ts`、`apps/web/tests/support/fixtures.ts`。
  - 只做：建立共享測試 context、每帳號對應 session／瀏覽器 context、權威資料與快照 helper 的入口，沿用既有隔離 DB 與 teardown。
  - 不做：寫任一句 Arrange／Act／Assert、建立試用產品路由、用假授權或影子 schema 讓本輪案例過關。
  - Evidence: `LedgerWorld.sharing.invitations` 按案例隔離邀請 ID 與 token。多帳號使用現有 `world.users`、`seedIdentity`、`seedSession`、瀏覽器 context 與隔離 DB。API `fixtures.spec.ts` 通過 1/1。
- [X] T003 固定 B 類 Web 的測試及產品落點
  - Read `apps/web/src/app/App.tsx`、`apps/web/src/features/expenses/ExpenseForm.tsx`、`apps/web/src/features/trips/TripLedger.tsx`、`apps/web/src/features/expenses/analysis/TripExpenseAnalysis.tsx`、`apps/web/tests/support/{fixtures,expense-helpers}.ts` 與 `dsl-refine-review.md`。
  - 只做：預留共用表單／閱讀的測試 context 及既有手機與語系選項的接線。線上流程沿原 route 與元件。
  - 不做：新增共享導航、未連結提示、衝突或待查證畫面，亦不決定共享分類集合。
  - Evidence: 既有 `browser.ts` 的具名登入、`expense-helpers.ts`、`fixtures.ts` 的 browser locale/viewport 與現有 App routes 足以承接 B 類，不新增重複骨架。Chromium 既有手機支出表單 smoke 通過 1/1。

## Phase 3: Test Alignment & Implementation

**Goal** 完成全部已排程 feature 所用的新 bindings，維護受 API 投影影響的既有嚴格斷言。此階段只動測試層。

**DSL 參照**

- 組內列出唯一權威 `dsl.md`。task 中的 `{參數}` 是權威句型，實作須由 Examples/資料表取值。依 `StepDef 實作語意` 落地；Given 建權威前態並回寫識別，When 只執行該案例的一個動作，Then 驗回應／呈現與必要的 DB、再讀或拒絕後不變。舊 feature 若命中介面根共用句，沿用其原權威位置及既有 binding。
- 盤點以實際 repo runner 完成。後端 201 個未綁定展開句歸入 125 個 DSL，前端 12 個歸入 12 個 DSL。所有缺綁定都出自六份新 feature。既有旅行清單的完整比對另對齊一筆。

**Markers**

- `[BDD-RED]` 定義尚未綁定的 DSL。用對應案例驗證能執行，保留實際產品差異。若目前已滿足某個既有條件，保留該步通過的證據。
- `[BDD-ALIGN]` 更新與新版權威契約不一致的既有測試投影，保留原驗收強度。本輪無語意刪除，因此無 `[BDD-REMOVE]`。

**Shared Must Read** `truth-delta.md` 的 /dsl-refine 及對應 /api-plan 列、`dsl-refine-review.md`、兩端 runner config、各區的 fixture／既有 step、對應 DSL 列。

**Boundary** 允許改 StepDef、直接依賴的 fixture／assertion 與必要的測試工具。共用 fixture 的缺表或缺欄位沿用 `requireProductTable` 模式，產出明確的產品契約 RED，無未定義／歧義、裸 SQL 錯誤、跳過案例或測試啟動錯誤。遇 schema RED 阻斷 Given 時查核同案例所有後續 step 皆已綁定、可用且語意完整，保存第一個實際失敗與暫未到達的原因，產品 migration 後重跑。共用型別和 oracle 從原資料建立，不能從受測回應反餵預期。

**Parallel Hint** 每筆 `[P]` 原則可分派，但共用 helper／StepDef 檔由同一編輯者整合，依賴的 fixture 先完成。依單一全域資源契約逐筆驗證回寫，review 由一位未改受審程式的審查者完成。禁止因一句 DSL 另開 support 成功案例或代理。

### Phase 3A: 後端測試層

T004–T129 依賴 T001–T002。入口為 API project。

#### API 授權邀請

**範圍** `specs/truth/features/backend/sharing/旅行邀請與授權.feature` 的全部規則。權威為 `specs/truth/features/backend/sharing/dsl.md`。新增 StepDef 落點 `apps/api/tests/steps/sharing/`，重用 `apps/api/tests/support/{google,seed,world}.ts`。同模組三份 feature 的共用句以第一次列出的 ID 為準。

- [X] T004 [P] [BDD-RED] `Given 甲擁有尚未與乙共享的日本旅行`
  - Evidence: 聚焦真 PostgreSQL 的原 Given，通過 1/1。沿用兩個獨立登入帳號及 owner 旅行，為下一步保存操作前的邀請 UUID 和 token。
- [X] T005 [P] [BDD-RED] `When 甲為乙建立日本旅行邀請`
  - Evidence: 原 Given–When 聚焦案例可執行，送出一次真實 POST。舊 API 回 404，產品契約斷言由 T006 接續。證據 `checks/T005.log`。
- [X] T006 [P] [BDD-RED] `Then 只保存一份指定乙的待接受邀請`
  - Evidence: 完整來源案例已綁定，對現有 API 以預期 201、實際 404 觸發產品 RED。後續斷言比對最小回應、SHA-256 摘要、唯一待接受邀請及無 share。證據 `checks/T006.log`。
- [X] T007 [P] [BDD-RED] `Given 甲已為乙的 Google 帳號建立日本旅行的待接受邀請`
  - Evidence: 來源案例經合成 Google provider 完成兩個真登入 session 與同行者前態，在缺 trip_invitations 的明確 migration 斷言進入預期 RED。證據 `checks/T007.log`。
- [X] T008 [P] [BDD-RED] `When 甲查閱日本旅行邀請清單`
  - Evidence: 原案例已綁定，在 migration 前態 RED。以同一 Given 的已存在 owner 旅行替代待接受資料，隔離執行並核對單次真 GET；舊 API 尚無路由。證據 `checks/T008.log`、`checks/T008-act.log`。
- [X] T009 [P] [BDD-RED] `Then 邀請清單包含指定乙的待接受摘要`
  - Evidence: 原案例已綁定，前態等 migration。隔離到既有旅行執行 Then 時如預期以 200 對 404 進入產品 RED；斷言固定待接受投影且排除額外憑證欄位。證據 `checks/T009.log`、`checks/T009-assert.log`。
- [X] T010 [P] [BDD-RED] `When 帳號"{帳號}"預覽日本旅行的原邀請`
  - Evidence: 兩個來源情境已綁定，均進入 migration RED。以已存在的乙 session 隔離執行一次預覽 POST，舊 API 尚無端點。證據 `checks/T010.log`、`checks/T010-act.log`。
- [X] T011 [P] [BDD-RED] `Then 原邀請預覽的結果為"{預覽結果}"`
  - Evidence: 來源 outline 的兩個分支皆已綁定。在隔離執行乙分支時取得預期 200／實際 404 的產品 RED。核對安全投影及資料不變的斷言已加入。證據 `checks/T011.log`、`checks/T011-assert.log`。
- [X] T012 [P] [BDD-RED] `Given 乙已接受日本旅行邀請且使用同一 Google 帳號的另一個 session`
  - Evidence: 來源案例驗同一穩定帳號下取得不同 Google 登入 session，再進入缺共享表的預期 RED。邀請與共享 fixture 用同一 SQL 交易單位建立。證據 `checks/T012.log`。
- [X] T013 [P] [BDD-RED] `When 乙以同一 Google 帳號重新登入後預覽已接受邀請`
  - Evidence: 原案例已綁定。獨立保留第二個真 session 而省略尚不存在的共享資料前態時，已執行唯一預覽 POST。證據 `checks/T013.log`、`checks/T013-act.log`。
- [X] T014 [P] [BDD-RED] `Then 原邀請指向同一趟已加入的旅行`
  - Evidence: 原案例已生成；用第二個 session 隔離執行時，Then 得到預期 200／實際 404 的產品 RED。斷言查原旅行、回應不快取及唯一授權。證據 `checks/T014.log`、`checks/T014-assert.log`。
- [X] T015 [P] [BDD-RED] `When 帳號"{帳號}"接受日本旅行的原邀請`
  - Evidence: 兩個來源情境均完成生成及綁定，其第一個 RED 是待接受前態缺共享表。Act 保存原授權快照並使用該列帳號送唯一 POST，需 T144 才能走到 snapshot／Act。證據 `checks/T015.log`。
- [X] T016 [P] [BDD-RED] `Then 接受原邀請的結果為"{接受結果}"`
  - Evidence: 來源案例和兩個 Then 分支均已綁定。在真 DB 的 migration 前態均為預期 RED，保留後續重跑。斷言驗成功的登入帳號、原邀請、唯一授權與拒絕後原快照。證據 `checks/T016.log`。
- [X] T017 [P] [BDD-RED] `When 甲撤回日本旅行的原邀請`
  - Evidence: 原案例已綁定；隔離執行已送一次帶 owner session、可信 Origin 和操作 UUID 的真 DELETE。證據 `checks/T017.log`、`checks/T017-act.log`。
- [X] T018 [P] [BDD-RED] `Then 待接受邀請變成已撤回且沒有共享關係`
  - Evidence: 原案例已生成；隔離執行 Then 時得到預期 204／實際 404 的產品 RED。後續斷言核對原邀請撤回時間、未接受與無共享關係。證據 `checks/T018.log`、`checks/T018-assert.log`。
- [X] T019 [P] [BDD-RED] `Given 乙的日本旅行邀請已被撤回`
  - Evidence: 兩個來源案例皆已綁定並執行到缺共享表的 RED。fixture 先核對 Google 身分及原邀請 token，具備撤回資料和寫入前快照。證據 `checks/T019.log`。
- [X] T020 [P] [BDD-RED] `When 乙預覽已撤回的日本旅行邀請`
  - Evidence: 原案例已綁定，在 migration 前態 RED。隔離驗證執行原 token 的真預覽 POST。證據 `checks/T020.log`、`checks/T020-act.log`。
- [X] T021 [P] [BDD-RED] `Then 預覽回覆邀請不可用且沒有帳本資料`
  - Evidence: 原案例可生成；隔離執行 Then 得到預期 409／實際 404。斷言包含 INVITATION_UNAVAILABLE、無帳務欄位及前後快照一致。證據 `checks/T021.log`、`checks/T021-assert.log`。
- [X] T022 [P] [BDD-RED] `When 乙嘗試接受已撤回的日本旅行邀請`
  - Evidence: 原案例的 Act 已綁定。隔離驗證以乙 session、原 token 及新操作 UUID 送一次真 POST。證據 `checks/T022.log`、`checks/T022-act.log`。
- [X] T023 [P] [BDD-RED] `Then 已撤回邀請拒絕接受且未新增任何共享關係`
  - Evidence: 原案例已綁定，隔離執行 Then 得到預期 409／實際 404。資料庫以原撤回快照驗證未重新加入及無部分提交。證據 `checks/T023.log`、`checks/T023-assert.log`。

#### API 旅行與帳務隔離

**範圍** `specs/truth/features/backend/account/旅行共享存取隔離.feature` 的全部規則。權威為 `specs/truth/features/backend/account/dsl.md`。沿用 `apps/api/tests/steps/account/phase-1b/`、`apps/api/tests/support/splitting/{access-fixture,unauthorized-rejection}.ts` 與 `apps/api/tests/support/trip-management/{access-fixture,access-result}.ts` 的權威快照及請求。

- [X] T024 [P] [BDD-RED] `Given 甲擁有含帳務資料的日本旅行與另一趟台南旅行`
  - Evidence: 來源 Given 聚焦執行通過 1/1。兩趟旅帳使用真 API 保存的支出、還款及結清，DB 驗原始資料與獨立登入。證據 `checks/T024.log`。
- [X] T025 [P] [BDD-RED] `Given 乙只有日本旅行的有效共享權限`
  - Evidence: 代表來源案例可生成，在真 DB 前態驗到共享 migration 尚未加入。已準備同旅行的 accepted invitation 與唯一 share 交易，包含其他旅行與丙無有效共享的權威斷言。證據 `checks/T025.log`。
- [X] T026 [P] [BDD-RED] `When 乙查閱日本旅行的"{帳務資源}"`
  - Evidence: 來源讀取矩陣的路徑已綁定，代表案例進入 migration RED。以乙 session 對既有旅行隔離驗證，送出單次詳情 GET。證據 `checks/T026.log`、`checks/T026-act.log`。
- [X] T027 [P] [BDD-RED] `Then 共享讀取回傳日本旅行的"{帳務資源}"`
  - Evidence: 代表讀取已生成，在原來源為 migration RED；隔離執行詳情 Then 得到預期 200／實際 404。保留十種授權資源之原身份、金額、時序或內容斷言。證據 `checks/T027.log`、`checks/T027-assert.log`。
- [X] T028 [P] [BDD-RED] `Given 日本旅行另有一筆已結束的共享`
  - Evidence: 獨立執行已結束共享的 Given，在相同真 DB 得到明確 migration RED。前態對照為丙的 ended 關係，保存其 share ID。證據 `checks/T028.log`。
- [X] T029 [P] [BDD-RED] `When 甲列出日本旅行的共享成員`
  - Evidence: 原共享資料對照等 migration。使用已有旅行的 owner session 隔離實際 GET 分享清單，確認請求只送一次。證據 `checks/T029-act.log`。
- [X] T030 [P] [BDD-RED] `Then 共享成員清單只有一筆乙的有效權限`
  - Evidence: 隔離執行 Then 得到預期 200／實際 404 的產品 RED。有效回應完整比對乙的穩定授權識別與未認領狀態，排除已結束的丙。證據 `checks/T030-assert.log`。
- [X] T031 [P] [BDD-RED] `Given 甲在日本旅行已登記小美對甲 JPY 100 還款`
  - Evidence: 用真 DB 隔離驗證來源 fixture 通過。已有原 JPY 100 獨立實付，未重演目標讀取或新增第二筆。證據 `checks/T031.log`。
- [X] T032 [P] [BDD-RED] `When 乙重新查閱已登記還款的"{還款資料}"`
  - Evidence: 隔離驗證兩個 outline 分支均可執行。各自使用乙 session 發單一真 GET 到還款清單或結算，授權前態等 T144。證據 `checks/T032-act.log`。
- [X] T033 [P] [BDD-RED] `Then 讀取"{還款資料}"反映原還款`
  - Evidence: 代表 Then 已綁定並得到現有私有 API 的 404 產品 RED。兩分支以原實付／目前餘額核對。證據 `checks/T033-assert.log`。
- [X] T034 [P] [BDD-RED] `Given 甲與乙共享的日本旅行中小美尚欠甲 JPY 500`
  - Evidence: 原案例以真 API 保存唯一 JPY 1000 均分支出，建立共享時出現預期缺表 RED。保留兩端識別、來源與帳務 revision。證據 `checks/T034.log`。
- [X] T035 [P] [BDD-RED] `When 甲在日本旅行登記小美向甲還款 JPY 100`
  - Evidence: 來源 Given–When 完整綁定。真 DB 已寫入合法欠款；共享前態是預期 migration RED，保留 Act 供遷移後真實重跑。證據 `checks/T035.log`。
- [X] T036 [P] [BDD-RED] `Then 帳本新增一筆獨立還款且小美尚欠甲 JPY 400`
  - Evidence: 來源案例所有步驟均可生成，真 DB 於新增共享表前態為 RED。Then 查一筆權威實付與 revision，再讀 JPY 400 結算。證據 `checks/T036.log`。
- [X] T037 [P] [BDD-RED] `Given 日本旅行對目前登入者的關係為"{關係}"`
  - Evidence: 代表 active 情境以既有資料進入明確 migration RED。依 Examples 保存不同帳號、授權及旅行狀態；永久刪除使用正式生命週期命令。證據 `checks/T037.log`。
- [X] T038 [P] [BDD-RED] `When 目前登入者查閱自己的旅行清單`
  - Evidence: 以原案例的乙登入與旅行資料隔離執行一次真實清單 GET。原授權前態在 migration 後重跑。證據 `checks/T038-act.log`。
- [X] T039 [P] [BDD-RED] `Then 清單中日本旅行的筆數為"{筆數}"`
  - Evidence: 代表正向案例以真清單進入預期一筆、實際零筆的產品 RED。已有無重複、其他旅行隔離與 collaborator 投影斷言。證據 `checks/T039-assert.log`。
- [X] T040 [P] [BDD-RED] `Given 讀取目標的共享情境為"{隔離情境}"`
  - Evidence: 代表待接受案例可生成且達到真 DB migration RED。共用原旅行狀態安排，保存兩旅行在請求前的帳務與共享資料。證據 `checks/T040.log`。
- [X] T041 [P] [BDD-RED] `When 目前登入者直接讀取受保護的"{資源}"`
  - Evidence: 代表案例用乙登入向甲旅行發單次真 GET。其餘路徑沿來源 target 映射，於整檔 review 產生並核對。證據 `checks/T041-act.log`。
- [X] T042 [P] [BDD-RED] `Then 受保護資源回覆找不到且不揭露原內容`
  - Evidence: 原案例前態為 migration RED。隔離執行時，既有 API 已通過 404 與無資料外露的斷言，再於新版共享快照的缺表斷言進入 RED。證據 `checks/T042.log`、`checks/T042-assert.log`。
- [X] T043 [P] [BDD-RED] `When 乙嘗試日本旅行的擁有者操作"{操作}"`
  - Evidence: `7717407` 上以 Node 24.22.2／pnpm 11.25.0 及 PostgreSQL 18.3 生成並執行全部七組來源 Given–When。七組均在合法共享前態缺 `trip_invitations` 得到預期 migration RED。已核對各分支的乙 session、Origin、請求資料及寫入前快照。遷移後重跑以實際送出七組操作。命令與輸出見 `checks/T043.log`。
- [X] T044 [P] [BDD-RED] `Then 擁有者操作被拒且相關設定或帳務未變更`
  - Evidence: 七組來源案例均生成至 Then，執行時在共享前態得到預期 migration RED。新增 404／最小錯誤回應、不外露帳本及帳號識別、兩趟旅行來源與操作收據快照一致的斷言，遷移後重跑。以 `7717407` 加本 task diff、Node 24.22.2、pnpm 11.25.0 與 PostgreSQL 18.3 驗證。命令與輸出見 `checks/T044.log`。

#### API 認領與帳務投影

**範圍** `specs/truth/features/backend/sharing/同行者認領與個人帳務.feature` 的全部規則。權威為 `specs/truth/features/backend/sharing/dsl.md`。沿用 `apps/api/tests/support/{splitting,category-analysis}/` 的實付、結清、資料來源與分析 oracle。

- [X] T045 [P] [BDD-RED] `Given 乙已加入日本旅行但未連結同行者，原同行者小美有歷史帳務`
  - Evidence: 真 API 及隔離 PostgreSQL 保存四筆 JPY／USD／TWD 支出、原同行者份額、JPY 100 還款與 TWD 足額結清。來源案例在後續共享前態得到預期缺 `trip_invitations` RED，未連結斷言待 T144 後重跑。`7717407` 加測試 diff，命令與輸出見 `checks/T045.log`。
- [X] T046 [P] [BDD-RED] `When 乙申請認領原同行者小美`
  - Evidence: 已綁定原案例，以乙的 session 送出唯一認領請求並保留原同行者及操作識別。實際 HTTP 等 T144 後重跑。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T046.log`。
- [X] T047 [P] [BDD-RED] `Then 認領待審核且乙的共享連結仍為空`
  - Evidence: 原 Then 已綁定，核對 201 投影、pending 的認領識別、有效未連結 share 及完整帳務快照。斷言待遷移後重跑。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T047.log`。
- [X] T048 [P] [BDD-RED] `Given 乙的原同行者認領尚待審核`
  - Evidence: 已綁定同一 share 及原小美 ID 的 pending fixture，待 T144 後重跑 INSERT。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T048.log`。
- [X] T049 [P] [BDD-RED] `When 乙查閱未連結時的日本旅行個人總額`
  - Evidence: 已綁定個人總額讀取，以乙 session 查同一日本旅行及 personal scope。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T049.log`。
- [X] T050 [P] [BDD-RED] `Then 未連結的個人總額回傳空陣列`
  - Evidence: 已綁定 200／空 totals 投影，資料庫核對原 share 仍未連結且同一申請仍待審。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T050.log`。
- [X] T051 [P] [BDD-RED] `When 乙查閱未連結時的日本旅行分類分析`
  - Evidence: 已綁定乙 session 對同一旅行的單次分析 GET。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T051.log`。
- [X] T052 [P] [BDD-RED] `Then 未連結時個人分析為零且仍有團體花費`
  - Evidence: 已綁定各幣別個人零值及原團體金額、分類識別和觀看者欄位的精確斷言。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T052.log`。
- [X] T053 [P] [BDD-RED] `Given 日本旅行另有一位停用及一位已被其他成員連結的同行者`
  - Evidence: 新增停用同行者及丙的已連結同行者前態，丙的核准與連結同一 SQL 交易保存。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T053.log`。
- [X] T054 [P] [BDD-RED] `When 乙查閱日本旅行可認領同行者名單`
  - Evidence: 已綁定以乙 session 讀取同一旅行的候選名單。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T054.log`。
- [X] T055 [P] [BDD-RED] `Then 名單只有啟用且未連結的原同行者小美`
  - Evidence: 已綁定完整候選回應，只容許原小美的身分與名稱。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T055.log`。
- [X] T056 [P] [BDD-RED] `Given 選定乙對原小美 ID 的待審核申請`
  - Evidence: 沿用已綁定的 pending fixture，保留乙目前 share、原小美 ID 與指定 claimId 供核准。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T056.log`。
- [X] T057 [P] [BDD-RED] `When 甲嘗試核准指定的認領申請`
  - Evidence: 已綁定快照後由甲送出唯一核准請求。正向來源案例已執行，重加與衝突分支隨 T059／T064 補齊前態再驗。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T057.log`。
- [X] T058 [P] [BDD-RED] `Then 核准將乙連至原小美且完整保存帳務`
  - Evidence: 已綁定 200、原認領操作收據、原 ID 連結及帳務來源完整不變的斷言。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T058.log`。
- [X] T059 [P] [BDD-RED] `Given 乙的舊共享已結束，重加後以新共享提出對原小美的申請`
  - Evidence: 重加前態保留已結束 share 及歷史核准，用不同邀請與 active share 重建同一同行者的 pending claim；原案例已生成至核准 Act。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T059.log`。
- [X] T060 [P] [BDD-RED] `Then 新共享沿用原小美而舊共享維持結束`
  - Evidence: 已綁定新認領與收據的完整比對，另核對不同 share／claim ID、舊 share 結束及舊核准歷史。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T060.log`。
- [X] T061 [P] [BDD-RED] `Given 乙已經核准連結歷史帳務中的原小美 ID`
  - Evidence: 三組讀取案例已生成；已核准前態沿用原同行者 ID，保留 TWD 結清並用獨立 oracle 核對三幣別未清餘額。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T061.log`。
- [X] T062 [P] [BDD-RED] `When 乙查閱認領後的"{個人資源}"`
  - Evidence: 個人總額、分類分析及應付安排的三個來源分支皆已綁定，分別以乙 session 送單一 GET。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T062.log`。
- [X] T063 [P] [BDD-RED] `Then 讀取"{個人資源}"取得原小美帳務`
  - Evidence: 原小美的精確個人金額、分類觀看者與已扣還款的應付安排斷言均完成綁定，讀取後比對原 DB 快照。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T063.log`。
- [X] T064 [P] [BDD-RED] `Given 指定認領已遇到"{變化}"`
  - Evidence: 已綁定競爭者先連結、同行者停用及申請人撤權三種真 DB 前態；先保存申請，再建立對應變動並擷取全連結快照。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T064.log`。
- [X] T065 [P] [BDD-RED] `Then 認領未核准且既有連結沒有變更`
  - Evidence: 全部衝突分支已綁定 409、乙未連結、原申請與連結及帳務不變、無核准收據的查證。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T065.log`。
- [X] T066 [P] [BDD-RED] `Given 乙已連結小美而另有啟用未連結的同行者`
  - Evidence: 已綁定乙的核准連結及不同 ID 的可用同行者，保留原小美連結供拒絕斷言使用。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T066.log`。
- [X] T067 [P] [BDD-RED] `When 乙嘗試另認領日本旅行的另一位同行者`
  - Evidence: 已綁定另一目標 ID、新申請與操作識別，以乙 session 送唯一 POST 並先保存連結及申請快照。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T067.log`。
- [X] T068 [P] [BDD-RED] `Then 再認領遭拒且原連結維持`
  - Evidence: 已綁定 409、原小美仍是唯一連結、沒有新增申請三項斷言。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T068.log`。
- [X] T069 [P] [BDD-RED] `When 甲拒絕指定的日本旅行認領申請`
  - Evidence: 已綁定甲對指定原 claim 的單次拒絕請求，供後續查驗保留新 operationId。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T069.log`。
- [X] T070 [P] [BDD-RED] `Then 認領已拒絕且乙仍未連結`
  - Evidence: 已綁定拒絕收據、拒絕時間、仍有效且未連結的原 share，並核對帳務快照。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T070.log`。
- [X] T071 [P] [BDD-RED] `Given 乙的原申請已拒絕而其他成員另有申請`
  - Evidence: 已綁定乙的被拒申請及丙另有申請，個別綁定不同有效 share，保留乙的原 claim ID。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T071.log`。
- [X] T072 [P] [BDD-RED] `When 乙查閱日本旅行的本人認領申請`
  - Evidence: 已綁定以乙 session 讀取指定日本旅行的申請清單。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T072.log`。
- [X] T073 [P] [BDD-RED] `Then 乙看到自己的被拒申請`
  - Evidence: 已綁定精確比對乙原被拒申請的最小投影，清單排除丙的申請。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T073.log`。
- [X] T074 [P] [BDD-RED] `Given 乙已有被拒申請並有另一位可認領同行者`
  - Evidence: 已綁定已拒原申請、另一位可用同行者及原連結和申請快照。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T074.log`。
- [X] T075 [P] [BDD-RED] `When 乙重新申請認領另一位可用同行者`
  - Evidence: 已綁定以乙 session 為新目標送單次請求，產生不同申請及操作 UUID。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T075.log`。
- [X] T076 [P] [BDD-RED] `Then 新申請待審核且舊拒絕仍可查證`
  - Evidence: 已綁定新 201 回應、新 pending 與舊 rejected 並存、同一有效 share 仍未連結的斷言。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T076.log`。

#### API 共同支出與查證

**範圍** `specs/truth/features/backend/expenses/共享支出寫入.feature` 的全部規則。權威為 `specs/truth/features/backend/expenses/dsl.md`。沿用 `apps/api/tests/steps/expenses/phase-1b/`、`apps/api/tests/support/splitting/{expense-fixture,transaction-fault-fixture}.ts` 與 `apps/api/tests/support/trip-management/pending-operation.ts`。

- [X] T077 [P] [BDD-RED] `Given 甲擁有日本旅行，乙與丙是有效共享成員，小美仍可認領`
  - Evidence: 真 API 建立原小美，核對甲乙丙不同帳號與 session；兩筆未連結有效 share 等 T144 後重跑。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T077.log`。
- [X] T078 [P] [BDD-RED] `When 乙新增甲代付並由甲與小美平分的未分類車票`
  - Evidence: 已綁定乙的單次寫入，保留操作和支出 UUID，明確以甲付款及甲和小美各半分攤。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T078.log`。
- [X] T079 [P] [BDD-RED] `Then 車票保存為乙建立且兩人各分攤 JPY 300`
  - Evidence: 綁定乙建立、甲付款、未分類、兩名原同行者各 JPY 300，以及唯一支出與帳務 revision 增一次的斷言。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T079.log`。
- [X] T080 [P] [BDD-RED] `When 乙新增車票時省略付款及分攤者`
  - Evidence: 已綁定除付款與份額欄位外完整的乙 POST，保留唯一操作識別。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T080.log`。
- [X] T081 [P] [BDD-RED] `Then 省略共同支出必要欄位遭拒且沒有新增帳務`
  - Evidence: 已綁定 400 與整份 DB 帳務快照不變，涵蓋零新增的分攤、支出及相同 revision。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T081.log`。
- [X] T082 [P] [BDD-RED] `Given 乙在日本旅行建立了由甲代付的車票`
  - Evidence: 四個原編修分支已生成；合法前態以同一交易保存乙建立的車票、交通分類、甲建立餐費與每筆原分攤，正式欄位由 T144 提供。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T082.log`。
- [X] T083 [P] [BDD-RED] `Given 目前編修情境為"{情境}"`
  - Evidence: 四例皆已綁定，逐分支保存原帳務、原付款人或其新版及重新加入的新連結；原建立者維持乙。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T083.log`。
- [X] T084 [P] [BDD-RED] `When 在日本旅行以"{編修}"編修車票`
  - Evidence: 四個來源列均已綁定；以指定帳號、當前 revision 和新操作 UUID 各送單次合法 PATCH。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T084.log`。
- [X] T085 [P] [BDD-RED] `Then 車票的保存結果符合"{保存結果}"`
  - Evidence: 四列已綁定成功投影、建立者不變、指定欄位與 DB 一致、原分攤不變及兩種 revision 各增一次。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T085.log`。
- [X] T086 [P] [BDD-RED] `Given 日本旅行已有小美的原還款和結清`
  - Evidence: 兩個刪除者的原案例已生成；保存獨立 JPY 還款、另一幣別 TWD 支出與足額結清的真 API 流程已綁定，等待共享前態。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T086.log`。
- [X] T087 [P] [BDD-RED] `When 帳號"{刪除帳號}"以目前版本刪除車票`
  - Evidence: 已綁定甲、乙各用自身 session 與目前版本送單次無本文的 DELETE。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T087.log`。
- [X] T088 [P] [BDD-RED] `Then 車票及分攤移除且原還款與結清保留`
  - Evidence: 已綁定刪除 204、僅原車票與份額移除、帳務 revision 遞增，以及甲乙重新讀取的支出與結算。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T088.log`。
- [X] T089 [P] [BDD-RED] `Given 越權編修的情境為"{操作者與目標}"`
  - Evidence: 四列已生成，已綁定選擇丙與乙的會話和目標。乙改餐費前以原小美的連結及份額建立可讀但不可寫的前態。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T089.log`。
- [X] T090 [P] [BDD-RED] `When 共享成員提交"{寫入}"`
  - Evidence: 已綁定各列前態選擇的 session、支出及當前版本。每列送單次合法 PATCH 或無本文 DELETE。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T090.log`。
- [X] T091 [P] [BDD-RED] `Then 越權編修被拒且兩筆支出保存最後成功結果`
  - Evidence: 四列皆綁定 404／最小錯誤投影、未外露目標，以及兩筆支出、份額與帳務快照一致。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T091.log`。
- [X] T092 [P] [BDD-RED] `Given 甲已將乙的車票金額更新到 JPY 800`
  - Evidence: 已綁定保留乙建立者的新 JPY 800 版本與兩筆 JPY 400 份額，另記舊 revision。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T092.log`。
- [X] T093 [P] [BDD-RED] `When 乙使用"{畫面版本}"車票版本送出"{寫入}"`
  - Evidence: 已綁定舊畫面和刷新版本，並依來源列由乙送出單次更名 PATCH 或 DELETE。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T093.log`。
- [X] T094 [P] [BDD-RED] `Then 支出版本檢查結果為"{版本結果}"`
  - Evidence: 已綁定舊版衝突與新版成功，以 DB 快照和擁有者再讀核對 JPY 800、原份額、建立者與版本。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T094.log`。
- [X] T095 [P] [BDD-RED] `Given 車票原始提交已保存收據，但乙客戶端未收到回應`
  - Evidence: 已綁定真提交產生的原 UUID／指紋與最小收據，fixture 丟棄回應，後續只讀 DB；無網路斷線模擬。T082 共用前態已改用正式 API 建立原車票，不自行計算產品指紋。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T095.log`。
- [X] T096 [P] [BDD-RED] `Given 查證時乙的共享狀態為"{存取情境}"`
  - Evidence: 已綁定保留有效共享與撤權兩種前態，保留同一 operationId 並保存查證前授權資料。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T096.log`。
- [X] T097 [P] [BDD-RED] `When 帳號"{查證帳號}"查證乙原操作`
  - Evidence: 三列皆已綁定乙或丙的真 session，對同一原操作 UUID 只送一次查證 GET。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T097.log`。
- [X] T098 [P] [BDD-RED] `Then 操作查證回覆"{查證結果}"`
  - Evidence: 已綁定本人在撤權前後皆只見最小收據、其他帳號 404、查證不改原帳務或授權快照。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T098.log`。
- [X] T099 [P] [BDD-RED] `Given 車票已有乙原請求與落地的操作收據`
  - Evidence: 已綁定真建立命令保留的 payload、原操作 UUID 與 DB 已提交收據，並查證資料只有原車票及兩個份額。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T099.log`。
- [X] T100 [P] [BDD-RED] `When 乙用原操作 UUID 重送"{請求內容}"`
  - Evidence: 已綁定以乙重送原請求。相同列保留完整 payload；不同列只更改項目，兩列沿用原操作 UUID。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T100.log`。
- [X] T101 [P] [BDD-RED] `Then 重送回覆"{重送結果}"且維持單筆車票`
  - Evidence: 已綁定原最小收據與操作衝突兩列，驗帳務快照與各自 session 讀取的同一筆車票。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T101.log`。

#### API 結束共享與生命週期

**範圍** `specs/truth/features/backend/sharing/共享結束與旅行生命週期.feature` 的全部規則。權威為 `specs/truth/features/backend/sharing/dsl.md`。沿用 `apps/api/tests/support/trip-management/{commands,lifecycle-result,preservation,baseline}.ts`。待審取消、原邀請拒絕及舊畫面寫入，用同一共享歷史 fixture。

- [X] T102 [P] [BDD-RED] `Given 乙在日本旅行有有效共享、原車票與「{認領狀態}」的認領紀錄`
  - Evidence: 四列皆已生成。共用前態依列建立核准或待審認領，保留甲乙會話、原邀請、乙車票與其他歷史帳務。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T102.log`。
- [X] T103 [P] [BDD-RED] `When 日本旅行以"{結束方式}"結束乙的共享`
  - Evidence: 四列已綁定實際使用者的兩個命令入口，甲移除帶 header UUID、乙退出帶本文 UUID。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T103.log`。
- [X] T104 [P] [BDD-RED] `Then 共享已結束、連結已清除且歷史來源原封保存`
  - Evidence: 已綁定兩種操作及兩種認領前態的 204、連結清除與認領保存或取消，以及完整帳務來源不變。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T104.log`。
- [X] T105 [P] [BDD-RED] `Given 乙已結束日本旅行的共享且保有原邀請和車票的識別`
  - Evidence: 已綁定保留 accepted 邀請、原車票及乙會話，於設定 ended share 前保存舊版本與未送出的操作資料。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T105.log`。
- [X] T106 [P] [BDD-RED] `When 乙送出撤權前準備的車票更新`
  - Evidence: 已綁定乙以舊版本及未用過的操作識別送單次合法 PATCH。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T106.log`。
- [X] T107 [P] [BDD-RED] `Then 舊畫面寫入回覆找不到且車票與分攤維持`
  - Evidence: 已綁定找不到、無原支出資料，以及原車票、份額與版本完整不變。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T107.log`。
- [X] T108 [P] [BDD-RED] `When 乙用新操作識別接受已結束共享的舊邀請`
  - Evidence: 已綁定以乙用原 token、新操作識別送一次接受命令。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T108.log`。
- [X] T109 [P] [BDD-RED] `Then 原邀請無法啟用新的共享`
  - Evidence: 已綁定 409／最小錯誤、無帳本資料與僅原已結束共享世代。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T109.log`。
- [X] T110 [P] [BDD-RED] `Given 甲另行核發一份仍待接受的新邀請給乙`
  - Evidence: 已綁定同旅行及同一乙帳號的另一個 pending 邀請，保留不同 UUID 與 token。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T110.log`。
- [X] T111 [P] [BDD-RED] `When 乙接受日本旅行新核發的邀請`
  - Evidence: 已綁定以原乙帳號帶新邀請 token 與新操作 UUID，送單次接受 POST。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T111.log`。
- [X] T112 [P] [BDD-RED] `Then 僅新共享關係有效且可重新認領原同行者`
  - Evidence: 已綁定 201、新一代有效且未連結 share、舊世代與核准歷史保留、同一原小美仍可認領及原帳務。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T112.log`。
- [X] T113 [P] [BDD-RED] `Given 日本旅行有有效成員乙、已退出的丙與待接受邀請的丁`
  - Evidence: 已綁定乙連結有效、丙已退出與丁待接受的帳號和邀請資料，保存帳務及四類共享來源快照。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T113.log`。
- [X] T114 [P] [BDD-RED] `When 甲將有共享的日本旅行移入垃圾桶`
  - Evidence: 已綁定甲以目前生命週期 revision、原旅行 ID 與新 operationId 送單次移入命令。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T114.log`。
- [X] T115 [P] [BDD-RED] `Then 旅行進垃圾桶且共享來源保留`
  - Evidence: 已綁定 200、deleted_at 與 lifecycle revision，以及乙、丙、丁和原帳務全部保留。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T115.log`。
- [X] T116 [P] [BDD-RED] `Given 甲的日本旅行已在垃圾桶`
  - Evidence: 三列已綁定移入垃圾桶的 DB 前態及版本，保存授權和帳務來源。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T116.log`。
- [X] T117 [P] [BDD-RED] `When 垃圾桶期間送出"{請求}"`
  - Evidence: 已綁定丁接受、乙記帳與乙認領的三個單次命令及各自的新操作識別。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T117.log`。
- [X] T118 [P] [BDD-RED] `Then 垃圾桶中的"{請求}"被拒且沒有部分寫入`
  - Evidence: 三列已綁定各自拒絕狀態、無帳本內容、無部分帳務、授權及收據寫入。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T118.log`。
- [X] T119 [P] [BDD-RED] `When 甲復原有共享的日本旅行`
  - Evidence: 已綁定甲使用垃圾桶中的最新 lifecycle revision 與新 operationId 送出單次復原命令。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T119.log`。
- [X] T120 [P] [BDD-RED] `Then 旅行重新啟用且已退出者維持退出`
  - Evidence: 已綁定復原的 active 狀態及版本，逐筆驗乙原有效連結、丙已退出與丁待接受，無新增共享世代。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T120.log`。
- [X] T121 [P] [BDD-RED] `Given 日本旅行已復原且丁未接受原邀請`
  - Evidence: 已綁定同旅行復原及同一丁邀請仍未接受／撤回，保留原 token。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T121.log`。
- [X] T122 [P] [BDD-RED] `When 丁預覽復原旅行的原邀請`
  - Evidence: 已綁定丁用原 token 送出單次預覽。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T122.log`。
- [X] T123 [P] [BDD-RED] `Then 丁取得同一趟旅行的待接受預覽`
  - Evidence: 已綁定同一原旅行的不可快取 pending 預覽與共享、認領、邀請及收據資料不變。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T123.log`。
- [X] T124 [P] [BDD-RED] `When 甲永久刪除有共享的日本旅行`
  - Evidence: 已綁定甲以垃圾桶目前 lifecycle revision 與新操作 UUID 送單次 purge。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T124.log`。
- [X] T125 [P] [BDD-RED] `Then 旅行、邀請及共享關係皆自帳務來源移除`
  - Evidence: 已綁定原旅行 ID 下沒有帳務、縮圖或共享業務資料，並驗合法的原共享操作收據保存。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T125.log`。
- [X] T126 [P] [BDD-RED] `Given 日本旅行已永久刪除而丁仍持有原邀請 token`
  - Evidence: 已綁定單獨案例的已登入丁與原邀請、將測試旅行真實 purge 的前態，驗 DB 原邀請消失且 token 留在 fixture。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T126.log`。
- [X] T127 [P] [BDD-RED] `When 丁嘗試接受永久刪除旅行的原邀請`
  - Evidence: 已綁定丁用永久刪除前的原 token 與新操作 UUID 送出單次接受。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T127.log`。
- [X] T128 [P] [BDD-RED] `Then 原邀請回覆找不到且不建立共享關係`
  - Evidence: 已綁定 404 與最小回應，拒絕後原邀請、認領及共享仍不存在且未新寫收據。 來源案例在共享前態得到預期缺 `trip_invitations` RED。命令與輸出見 `checks/T128.log`。

#### 既有旅行清單契約對齊

- [X] T129 [P] [BDD-ALIGN] `Then 清單只包含 "{狀態}" 的本人旅行`
  - Read `specs/truth/features/backend/trips/dsl.md` 對應列、`specs/truth/contracts/components/schemas/{trips,sharing}.yaml` 的 Trip／MyTripAccess、`apps/api/tests/steps/trips/trip-management/T017.ts`、`apps/api/tests/support/trip-management/lists.ts`。
  - 在既有 owner fixture 的 active 列驗完整 `access` 值，含 owner、原 ownerMemberId 與 null activeShareId。垃圾桶 owner 投影和其全部舊欄位維持精確比對。保留分頁順序、無漏重、外帳號隔離及前後資料不變。聚焦 `trips/旅行垃圾桶與復原.feature.spec.js`，預期舊回應缺 `access` 為契約 RED。
  - Evidence: 正式 API 生成成功，聚焦 7 例有 4 通過、3 為預期 RED。三個差異皆僅為 active 投影缺 `access`，包括兩個垃圾桶案例內的 active 選單交叉核對。命令與輸出見 `checks/T129.log`。

- [X] T130 subagent review (後端測試層 quality gate)
  - Dependencies: T004–T129。review 五份新增 API feature 及 T129 涉及的舊清單案例。核對權威 DSL、資料 fixture、請求帳號／版本、單一 Act、DB oracle 和 RED log。完整 API bddgen 與 `--list` 無未定義或歧義，舊模組 bindings 仍能生成。發現問題修正後重審。通過解鎖 T144 及各項明列依賴的後端實作。
  - Evidence: 獨立複審無未解決 findings。正式 `bddgen`／`--list` 共 36 檔、489 例，無未綁定或歧義。Node 24.22.2／pnpm 11.25.0／PostgreSQL 18.3 下，以單一 API worker 執行 14 檔 264 例，162 通過，102 個預期 RED（98 缺共享 migration、1 邀請建立缺路由、3 active 旅行少 `access` 欄位）。支援測試 25/25、API 測試檔 ESLint 及 `git diff --check` 通過。全測試 typecheck 仍有 4 個未修改的 Web 測試錯誤。審查、版本及命令見 `checks/T130-review.md`、`checks/T130-source.txt` 和 `checks/T130-*-reviewed.log`。T144 後重跑未能到達的共享行為。

### Phase 3B: B 類 Web 測試層

T131–T142 依賴 T002、T003、T163。後端須先能供應真實 Web 測試前態。驗本波 B 類四例。C 類依 T167，未納入本次測試層。

#### Web B 類表單與原帳務位置

**範圍** `specs/truth/features/frontend/expenses/共享記帳與已連結帳務.feature` 的全部規則。權威為 `specs/truth/features/frontend/expenses/dsl.md`。沿用 `apps/web/tests/steps/expenses/phase-1b/`、`apps/web/tests/steps/expenses/category-analysis/` 與 `apps/web/tests/support/{fixtures,expense-helpers,category-analysis/options}.ts`。用現有真 API／隔離 DB 和手機 context。

- [X] T131 [P] [BDD-RED] `Given 未連結同行者的乙已在日本旅行新增表單填好未分類車票`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T131.log`。
- [X] T132 [P] [BDD-RED] `When 乙提交已填好的共同支出`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T132.log`。
- [X] T133 [P] [BDD-RED] `Then 帳本顯示已保存的 JPY 600 車票`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T133.log`。
- [X] T134 [P] [BDD-RED] `Given 乙已在日本旅行保存一筆由甲代付的共同車票`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T134.log`。
- [X] T135 [P] [BDD-RED] `When 甲開啟該筆車票的支出詳情`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T135.log`。
- [X] T136 [P] [BDD-RED] `Then 車票詳情顯示甲付款及甲與小美各分攤 JPY 300`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T136.log`。
- [X] T137 [P] [BDD-RED] `Given 乙已連結日本旅行的原同行者小美且有既有分攤及還款`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T137.log`。
- [X] T138 [P] [BDD-RED] `When 乙開啟日本旅行帳本總覽`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T138.log`。
- [X] T139 [P] [BDD-RED] `Then 個人花費列出原小美的分幣別份額`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T139.log`。
- [X] T140 [P] [BDD-RED] `Then 應收應付列出原小美目前應付甲的金額`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T140.log`。
- [X] T141 [P] [BDD-RED] `When 乙開啟日本旅行的分類花費分析`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T141.log`。
- [X] T142 [P] [BDD-RED] `Then 日圓個人分析顯示原小美的交通 JPY 300 與餐飲 JPY 200`
  - Evidence: 已核對精確 DSL 綁定及 TypeScript 語法，情境執行統一見 T143。見 `checks/T142.log`。

- [X] T143 subagent review (B 類 Web 測試層 quality gate)
  - Dependencies: T131–T142。review B 類四例的真 API 保存、回讀、畫面位置、原語系與 fixture。完整 Web bddgen 與 `--list` 無未定義或歧義，Chromium 390×844 focused run 有明確產品 RED 或既已滿足的斷言證據。驗證過程不得把未決分類或 C 類回饋塞入測試。發現問題修正後重審，通過只解鎖 T164。
  - Evidence: Web bddgen 與 list 成功，Chromium 聚焦 1 通過、3 例預期產品 RED。獨立複審無待修。見 `checks/T143-review.md`、`checks/T143-reviewed.log`。

## 後端實作前置：資料遷移與相容性

- [X] T144 [ENGINEERING] 落地共享資料 migration 與舊支出回填
  - Dependencies: T130。Read `truth-delta.md` /data-plan、`specs/truth/data/data-model.dbml` 的四個共享實體、雙欄位回填、限制與鎖序，`research.md` 決策 2～3，`apps/api/src/db/{schema,migrate}.ts`、`apps/api/drizzle/`。
  - 新增下一號正式 migration 與 Drizzle 對應，沿用既有 migration runner。以原旅行擁有者回填支出建立者，初始化單筆版本。先建相容 schema 再加 FK 與必填限制。落實同旅行 FK、狀態檢查、必要 partial unique／索引及收據與旅行清除的生命週期。核對既有寫入、交易或部署相容方式，舊 migration 檔及 checksum 保留。
  - 證據為隔離 PostgreSQL 的兩條路徑，空 DB 全遷移及舊 DB 遷移升級。重用 `apps/api/tests/support/trip-management/trip-migration.spec.ts` 的舊版前態和 `createWorkerDatabase`。對照多幣別支出、原識別與擁有者、成員付款分攤、還款、結清、調整、縮圖及 IDs。比較重跑無重複效果。驗已確認的唯一性與 FK，並保存 migration log 和前後快照。真 PostgreSQL 的新增 migration 風險才另做 focused support 驗證。

  - Evidence: PostgreSQL 18.3 空庫與 0003／0005 舊庫升級、重跑與清除驗證，共 3 筆支援測試通過。既有支出 API 13 例通過，API typecheck 與修改檔 ESLint 通過。見 [T144 驗證紀錄](validation.md#t144--共享資料遷移)。

## Phase 4A: ADD Feature File - backend/sharing/旅行邀請與授權.feature

**Goal** 只有旅行擁有者可建／撤回待接受邀請。指定的已驗證 Google 帳號才可預覽與明確接受，有效邀請只產一個共享關係。

**Shared Must Read** `specs/truth/features/backend/sharing/旅行邀請與授權.feature`、`specs/truth/features/backend/sharing/dsl.md` 的邀請列與共用前態，`truth-delta.md` 對應 /dsl-refine 與 /api-plan、`plan.md` 的 Google 與後端介面，`research.md` 決策 1、3。契約為 `specs/truth/contracts/groups/sharing.yaml` 的 invitations、invitationPreview、acceptInvitation、sharingOperation，及 `specs/truth/contracts/components/schemas/sharing.yaml`、`specs/truth/contracts/components/parameters.yaml`；資料為 `specs/truth/data/data-model.dbml` 的 invites、shares 與收據。

**Boundary** 此 phase 僅 A 類 API，真實 Google 登入返回畫面在 C 類。原 `/api/me` 投影、可信 Origin、ID 與私密憑證界線保留，邀請自動到期維持待定。

**Test Scope** 以 API 入口跑 `sharing/旅行邀請與授權.feature.spec.js` 全例，含待接受、同名第三方、第二個同帳號 session、撤回及結果。重用 `auth`／`account` 現有登入與會話行為，真 Google 交集中人工。

- [X] T145 [BDD-GREEN] 實作邀請、接受與撤回
  - Dependencies: T130、T144。依現有 `apps/api/src/modules/auth/index.ts` 驗伺服端 Google 身分。於 `apps/api/src/app.ts` 接路由，在共享模組實作摘要比對、限制預覽回應、同交易接受／撤回與原操作帳號的最小收據。確保 credential 不進回應、URL 參數或產品日誌。跑 Test Scope。
  - Evidence: 真 PostgreSQL 邀請 API 10/10 通過，API typecheck 通過。起始 RED 與驗證見 `checks/T145-red.log`、`checks/T145-green.log`。

- [X] T146 [BDD-REFACTOR] 收斂邀請身分、交易與回執的共用程式
  - Dependencies: T145。保持 private、no-store 和錯誤投影，重跑 Test Scope 並保存證據。

  - Evidence: 共用 owner 寫入鎖序、收據重送及受邀帳號判斷，邀請 10 例及登入帳號回歸 6 例皆通過，API typecheck 通過。見 `checks/T146.log`。

## Phase 4B: ADD Feature File - backend/account/旅行共享存取隔離.feature

**Goal** 有效共享只包含目前旅行的允許讀取與帳務。旅行、同行者、共享、還款登記與結清管理仍由擁有者執行。

**Shared Must Read** `specs/truth/features/backend/account/旅行共享存取隔離.feature`、`specs/truth/features/backend/account/dsl.md` 的共享區及 `truth-delta.md` 對應 /dsl-refine 與 /api-plan。回追 `plan.md` 後端 HTTP／資料介面，`specs/truth/contracts/openapi.yaml` 的旅行授權、`specs/truth/contracts/groups/{trips,trip-management,members,expenses,sharing,repayments,settlement}.yaml` 的相應讀寫操作與 `specs/truth/contracts/components/schemas/{trips,sharing}.yaml` 的 access；`specs/truth/data/data-model.dbml` 的旅行生命週期、共享索引與同旅行鏈結。

**Boundary** API only。分類名稱隨帳務回應，其他旅行資源及帳號層分類清單或管理須隔離。未決的共享分類選項和 C 類導覽仍待前置。

**Test Scope** API `account/旅行共享存取隔離.feature.spec.js` 全例，以及 owner 旅行清單的 `trips/旅行垃圾桶與復原.feature.spec.js`（T129）。含 active／pending／ended／垃圾桶／purged、錯帳號及錯置子資源、縮圖 HTTP 快取標頭、管理寫入拒絕與 owner 還款。

- [X] T147 [BDD-GREEN] 實作授權讀取與擁有者寫入邊界
  - Dependencies: T130、T146。從 `apps/api/src/modules/splitting/trip-scope.ts`、`trips/index.ts`、`trips/management/image-routes.ts`、對應 member／expense／repayment／settlement 模組及共享清單端點切入。逐請求依登入帳號、旅行、實際資源、狀態判斷，同一讀快照內授權和取資料。旅行清單、詳情及建立後回應對齊 Trip schema，垃圾桶摘要維持原契約。保護 owner 專屬操作，驗 cursor scope 和未授權／不存在的等價拒絕。跑 Test Scope。
  - Evidence: 共享隔離與既有垃圾桶清單合計 46/46，API typecheck 通過。見 `checks/T147-green.log`。

- [X] T148 [BDD-REFACTOR] 收斂旅行讀取確認與管理動作的共用 scope
  - Dependencies: T147。保留跨旅行／帳號、圖片和舊垃圾桶契約，重跑 Test Scope。

  - Evidence: 共用管理交易的 owner 行鎖與收據判斷，既有讀取授權與寫入界線保持。邀請、共享隔離與垃圾桶重跑 56/56。見 `checks/T148.log`。

## Phase 4C: ADD Feature File - backend/sharing/同行者認領與個人帳務.feature

**Goal** 擁有者核准後以原同行者識別提供個人帳務，申請、拒絕及競爭不改帳務來源或共享資格。

**Shared Must Read** `specs/truth/features/backend/sharing/同行者認領與個人帳務.feature`、同模組 `specs/truth/features/backend/sharing/dsl.md` 的認領與投影列、`truth-delta.md` 對應 /dsl-refine、/api-plan 與 /data-plan；`plan.md` 後端 HTTP／資料及 `research.md` 決策 2～3。讀 `specs/truth/contracts/groups/{sharing,expenses,members,settlement}.yaml` 的 claims／personal totals／analysis／使用中判斷／結算，及 `specs/truth/data/data-model.dbml` 的 claims、linked_member_id、source 契約。

**Boundary** 不改原付款人、份額、還款、結清或支出建立者。認領管理、未連結提示及狀態呈現屬 C，既有個人投影 UI 屬 4J。

**Test Scope** API `sharing/同行者認領與個人帳務.feature.spec.js` 全例及 4H 個人統計回歸。涵蓋可認領名單、待決、拒絕後重試、曾退出後以原 ID 重新認領、停用及競爭、原幣精確結果。

- [X] T149 [BDD-GREEN] 實作認領與原同行者帳務投影
  - Dependencies: T130、T148。共享模組實作申請／核准／拒絕及候選。交易鎖內核對目前授權和同行者資格、競爭只核准一個。重用 `apps/api/src/modules/expenses/{personal-totals.ts,analysis/}` 和原精確分攤／結算來源，補個人讀者投影並處理已連結同行者的引用。跑 Test Scope。
  - Evidence: 認領與個人帳務及既有分類分析 38/38。見 `checks/T149-green.log`。

- [X] T150 [BDD-REFACTOR] 整理相同快照的認領與個人身份解析
  - Dependencies: T149。來源與投影各有獨立責任，重跑 Test Scope。

  - Evidence: 共用同快照個人同行者解析，認領及分類範圍重跑 38/38。見 `checks/T150.log`。

## Phase 4D: ADD Feature File - backend/expenses/共享支出寫入.feature

**Goal** 已共享即可記帳。擁有者可維護旅行支出，成員只更新或刪除本人建立的支出。驗版本與操作結果。

**Shared Must Read** `specs/truth/features/backend/expenses/共享支出寫入.feature`、`specs/truth/features/backend/expenses/dsl.md` 的共享寫入區，`truth-delta.md` 對應 /dsl-refine、/api-plan、/data-plan。回追 `plan.md` 的後端 API、`research.md` 決策 2～3 與「支出寫入與歷程擴充」、`specs/truth/contracts/groups/expenses.yaml`、`specs/truth/contracts/components/schemas/expenses.yaml`、`specs/truth/contracts/components/parameters.yaml` 與 `specs/truth/data/data-model.dbml` 的 expenses、分攤、receipt。

**Boundary** 保留擁有者私人旅行舊請求相容、穩定支出 ID／建立者、原幣別精度、既有實付及結清。維持未分類及原分類讀取。分類選項、任意他人支出編修、成員可讀修改歷程和 C 類畫面不在此 phase。

**Test Scope** API `expenses/共享支出寫入.feature.spec.js` 全例，回歸 `expenses/shared-expenses-and-personal-compatibility.feature.spec.js` 與 `apps/api/tests/support/trip-management/partial-expense-patch.spec.ts`（既有 support config）。

- [X] T151 [BDD-GREEN] 實作帶建立者與單筆版本的支出協作
  - Dependencies: T130、T150。於 `apps/api/src/modules/expenses/index.ts` 及共用寫入 scope 核對已登入操作者與旅行狀態、是否可改該筆、版本與 fingerprint。同次提交保存立刻生效的最小結果。支出拒絕及舊請求維持帳務完整，重送不可造成重複或恢復授權。跑 Test Scope。
  - Evidence: 共享支出與既有支出 API 33/33，舊最小 PATCH 支援測試 1/1，API typecheck 通過。見 `checks/T151-green.log`、`checks/T151-support.log`。

- [X] T152 [BDD-REFACTOR] 統一更新／刪除的擁有者與建立者判斷
  - Dependencies: T151。保留穩定的 actor／資源／版本與同交易邊界，供後續歷程擴充。重跑 Test Scope。

  - Evidence: 共享編修與刪除共用版本及建立者檢查，支出 API 33/33、支援測試 1/1。見 `checks/T152.log`。

## Phase 4E: ADD Feature File - backend/sharing/共享結束與旅行生命週期.feature

**Goal** 移除、退出、垃圾桶、復原、永久刪除依當下狀態限制共享，原帳務與既有有效關係依契約保留。

**Shared Must Read** `specs/truth/features/backend/sharing/共享結束與旅行生命週期.feature`、`specs/truth/features/backend/sharing/dsl.md` 的生命週期列與 `truth-delta.md` 對應 /dsl-refine、/api-plan、/data-plan。回追 `plan.md` 的共享與持久化介面，`specs/truth/contracts/groups/{sharing,trip-management}.yaml`、`specs/truth/data/data-model.dbml` 的撤權、復原、purge 與最小收據註記。

**Boundary** API only。結束一筆共享須取消該次 pending claim 並清除連結，保留歷史與支出建立者。垃圾桶暫停存取。不可從過去的成功回執重新開啟共享。

**Test Scope** API `sharing/共享結束與旅行生命週期.feature.spec.js` 及 4G 的舊隔離。覆蓋退出／移除、撤權後寫入、新邀請新關係、暫停與復原及永久刪除。重用現有 `trips/旅行垃圾桶與復原.feature.spec.js` 和 support lifecycle 交易驗證。

- [X] T153 [BDD-GREEN] 實作退出、移除與生命週期的授權收斂
  - Dependencies: T130、T152。共享模組與 `apps/api/src/modules/trips/management/lifecycle.ts` 一律採旅行鎖與既有生命週期規則，處理原 invitations、shares、claims 與 purge 的 FK／清除順序。final 交易狀態、帳務保存與收據均按 Test Scope 核對。
  - Evidence: 共享與垃圾桶 API 107/107，生命週期並行、回滾與 migration 支援測試 7/7。見 `checks/T153.log`。
- [X] T154 [BDD-REFACTOR] 整理撤權與帳本生命週期共用判斷
  - Dependencies: T153。保留狀態查證、重送、鎖序及歷史來源，重跑 Test Scope。
  - Evidence: 退出及移除共用撤權、認領清除與收據寫入；API 107/107，支援 7/7。見 `checks/T154.log`。

## Phase 4F: MODIFY Feature File - backend/account/splitting-data-access-isolation.feature

**Goal** 維持未獲旅行授權與未登入者的既有隔離。

**Shared Must Read** `specs/truth/features/backend/account/splitting-data-access-isolation.feature`、`specs/truth/features/backend/account/dsl.md` 的分帳旅行的未授權與未登入句型、`truth-delta.md` 對應 /dsl-refine 標題調整列。回追 `plan.md` 的共享授權／HTTP，以及 `specs/truth/contracts/openapi.yaml` 的授權邊界，`specs/truth/data/data-model.dbml` 的 scope。既有 StepDef 參照 `apps/api/tests/steps/account/phase-1b/` 和 `apps/api/tests/support/splitting/{access-fixture,unauthorized-rejection}.ts`；共用 scope 保留相同 404 與登入邊界。

**Boundary** 既有步驟語意與已承諾回應維持，描述改動對應到已安排的共享授權實作。此 phase 回歸 A 類後端介面。

**Test Scope** API `account/splitting-data-access-isolation.feature.spec.js` 全例。覆蓋讀取、owner-only 寫入、匿名及前後狀態不變。對照 T147 的有效分享新案例。

- [X] T155 [BDD-GREEN] 驗證本 phase 的既有契約在新版授權下為綠
  - Dependencies: T130、T154、T148。如共用產品改動造成回歸，在原介面修正並對整個 Test Scope 保存全綠證據。
  - Evidence: 既有帳號隔離全綠。見 `checks/T155.log`。
- [X] T156 [BDD-REFACTOR] 核對本 phase 的共用授權與既有契約
  - Dependencies: T155。若已有單一路徑且 Test Scope 全綠，記錄無需重構。若需收斂產品碼，重跑 Test Scope。
  - Evidence: 維持既有讀取、未登入與 owner-only 路徑，無需重構。見 `checks/T155.log`、`checks/T147.log`。

## Phase 4G: MODIFY Feature File - backend/trips/垃圾桶存取與擁有者隔離.feature

**Goal** 維持垃圾桶 owner 專屬行為及未授權圖片／旅行隔離。

**Shared Must Read** `specs/truth/features/backend/trips/垃圾桶存取與擁有者隔離.feature`、`specs/truth/features/backend/trips/dsl.md` 的旅行狀態、owner／未授權請求、`truth-delta.md` 對應 /dsl-refine 標題調整列。回追 `plan.md` 的後端 HTTP 介面，`specs/truth/contracts/groups/trip-management.yaml` 的 active/trash 縮圖及 owner 生命週期，`specs/truth/data/data-model.dbml` 的 trips／thumbnail。既有 StepDef 參照 `apps/api/tests/steps/trips/trip-management/`、`apps/api/tests/support/trip-management/{access-fixture,access-result,lists}.ts`；沿用現有狀態與縮圖保護。

**Boundary** 既有步驟語意與已承諾回應維持，描述改動對應到已安排的共享授權實作。此 phase 回歸 A 類後端介面。

**Test Scope** API `trips/垃圾桶存取與擁有者隔離.feature.spec.js` 全例。涵蓋未授權、匿名及本人垃圾桶。另跑 `trips/旅行垃圾桶與復原.feature.spec.js` 的分頁及 owner 路徑。

- [X] T157 [BDD-GREEN] 驗證本 phase 的既有契約在新版授權下為綠
  - Dependencies: T130、T154、T156。如共用產品改動造成回歸，在原介面修正並對整個 Test Scope 保存全綠證據。
  - Evidence: 既有垃圾桶隔離、復原及分頁全綠。見 `checks/T157.log`。
- [X] T158 [BDD-REFACTOR] 核對本 phase 的共用授權與既有契約
  - Dependencies: T157。若已有單一路徑且 Test Scope 全綠，記錄無需重構。若需收斂產品碼，重跑 Test Scope。
  - Evidence: 生命週期與縮圖沿既有 owner 隔離，垃圾桶暫停共享讀取，無需重構。見 `checks/T157.log`。

## Phase 4H: MODIFY Feature File - backend/expenses/分類花費精確統計.feature

**Goal** 維持旅行 owner 的精確分類資料。

**Shared Must Read** `specs/truth/features/backend/expenses/分類花費精確統計.feature`、`specs/truth/features/backend/expenses/dsl.md` 的個人／團體分類金額與來源投影、`truth-delta.md` 對應 /dsl-refine 標題調整列。回追 `plan.md` 的後端讀取、`specs/truth/contracts/groups/expenses.yaml` 與 `specs/truth/contracts/components/schemas/expenses.yaml` 的分析投影，`specs/truth/data/data-model.dbml` 的分類／份額。既有 StepDef 參照 `apps/api/tests/steps/expenses/category-analysis/` 和 `apps/api/tests/support/category-analysis/{oracle,read}.ts`；強制重用精確算術與私有分類防護。

**Boundary** 既有步驟語意與已承諾回應維持，描述改動對應到已安排的共享授權實作。此 phase 回歸 A 類後端介面。

**Test Scope** API `expenses/分類花費精確統計.feature.spec.js` 全例。涵蓋原分類與個人／團體份額。另跑 `expenses/分類分析存取邊界.feature.spec.js` 和 `apps/api/tests/support/category-analysis/read.spec.ts` 的一致快照。

- [X] T159 [BDD-GREEN] 驗證本 phase 的既有契約在新版授權下為綠
  - Dependencies: T130、T150、T158。如共用產品改動造成回歸，在原介面修正並對整個 Test Scope 保存全綠證據。
  - Evidence: 既有分類統計、存取邊界及一致快照全綠。見 `checks/T159.log`。
- [X] T160 [BDD-REFACTOR] 核對本 phase 的共用授權與既有契約
  - Dependencies: T159。若已有單一路徑且 Test Scope 全綠，記錄無需重構。若需收斂產品碼，重跑 Test Scope。
  - Evidence: 原精確分類查詢與授權快照繼續由同一路徑產出，無需重構。見 `checks/T159.log`。

## Phase 4I: MODIFY Feature File - backend/settlement/結算說明可翻譯資料.feature

**Goal** 維持翻譯資料的舊契約與未授權／本人垃圾桶拒絕。

**Shared Must Read** `specs/truth/features/backend/settlement/結算說明可翻譯資料.feature`、`specs/truth/features/backend/settlement/dsl.md` 的原結算回應與說明 query、`truth-delta.md` 對應 /dsl-refine 標題調整列。回追 `plan.md` 的結算讀取／寫入邊界及 `specs/truth/contracts/groups/settlement.yaml` 的 include、既有投影與寫入權限，`specs/truth/data/data-model.dbml` 的結算來源。既有 StepDef 參照 `apps/api/tests/steps/settlement/explanation-details.ts` 與 `apps/api/src/modules/settlement/read.ts`；保留原欄位集合、帳務精度與相同快照。

**Boundary** 既有步驟語意與已承諾回應維持，描述改動對應到已安排的共享授權實作。此 phase 回歸 A 類後端介面。

**Test Scope** API `settlement/結算說明可翻譯資料.feature.spec.js` 全例。涵蓋新舊兩種結算投影、同 revision、非法 include、未登入／未授權及 owner 垃圾桶。另跑 `settlement/payment-history-reconstruction-and-transaction-consistency.feature.spec.js`。

- [X] T161 [BDD-GREEN] 驗證本 phase 的既有契約在新版授權下為綠
  - Dependencies: T130、T148、T160。如共用產品改動造成回歸，在原介面修正並對整個 Test Scope 保存全綠證據。
  - Evidence: 原結算說明及還款歷史交易回歸全綠。見 `checks/T161.log`。
- [X] T162 [BDD-REFACTOR] 核對本 phase 的共用授權與既有契約
  - Dependencies: T161。若已有單一路徑且 Test Scope 全綠，記錄無需重構。若需收斂產品碼，重跑 Test Scope。
  - Evidence: 結算新舊欄位及授權維持原共用快照，無需重構。見 `checks/T161.log`。

## 後端波驗證與交接

- [X] T163 [REGRESSION] 驗證後端實作、回填與並行交易
  - Dependencies: T144、T146、T148、T150、T152、T154、T156、T158、T160、T162。
  - 依 `spec.md` SC-001、003～005 及 NFR-001、`research.md` 決策 2～4、DBML 交易註記執行全部 API BDD（`pnpm test:api`）、`pnpm test:support --workers=1`、`pnpm test:unit`，分開保存實際清單與 log。核對舊私人帳本、金額、縮圖、還款／結清和生命週期。
  - 重用 `apps/api/tests/support/trip-management/operation-race.spec.ts` 與 `apps/api/tests/support/splitting/transaction-fault-fixture.ts` 的控制方式。在 PostgreSQL 的獨立請求驗同旅行鎖下接受對撤回、兩個認領核准、支出寫入對撤權及相同操作重送的提交順序。檢查最後資料、唯一鍵、收據與無部分提交。這些交易順序是單一 Act feature 的獨立風險，不重寫各介面的普通成功排列。
  - 若 4B／4C 改變分類分析 SQL、讀取快照或授權 join，另跑 `pnpm exec playwright test -c specs/plans/007-category-expense-charts/checks/cost.config.ts --workers=1` 比對現既有資料尺度與成本。結果正確性和一致快照必須通過。成本界線變動另記相同資料和查詢策略理由，無相關 SQL 變動則記觸發條件未成立。
  - 於 `validation.md` 保存 migration、API、support、並行與純函式證據，確認測試資源清理，再依 checkpoint 交接 B 類。
  - Evidence: 後端 489 例全跑並修復唯一失敗的舊版本斷言，受影響 feature 再跑 14/14。支援 403/403、並行 6/6、單元 39/39、成本 3/3。見 `validation.md`。

## Phase 4J: ADD Feature File - frontend/expenses/共享記帳與已連結帳務.feature

**Goal** 已共享的乙使用既有表單記帳。擁有者讀原支出詳情，已連結成員以原同行者讀個人帳務。

**Shared Must Read** `specs/truth/features/frontend/expenses/共享記帳與已連結帳務.feature`、`specs/truth/features/frontend/expenses/dsl.md` 的對應區，`truth-delta.md` 對應 /dsl-refine、/api-plan。回追 `plan.md` 的 B 分流、`dsl-refine-review.md`、`spec.md` FR-003～004、009、014，`specs/truth/contracts/groups/{expenses,settlement,members,trips}.yaml` 的讀取／新增與 `specs/truth/contracts/components/schemas/{expenses,trips,sharing}.yaml` 的帳號／旅行／個人投影。呈現依下列固定版本。

| 畫面／資訊位置 | 固定依據與回歸 |
| --- | --- |
| `/trips/:tripId/expenses/new` 的既有金額、付款人、分攤與未分類欄位，`ExpenseForm` | v0.3 repo `8fc9f94134c66ffd29918014b950894b1007aa86`，`specs/ui-baseline/split-ledger.pen` 的 `expenses/create/shared` 手機 `c01mB`／桌機 `XKz6N`，同版 `specs/ui-baseline/expense-create-baseline.md` 的新支出預覽。 |
| `/trips/:tripId` 的 `ledger/main` 個人花費、應收應付，以及既有路徑下 `ExpenseShares` 顯示的付款／分攤 | v0.5 repo `a17e69d1a0c07f8083a003ce46240deb9d8e7825`，同版 `specs/ui-baseline/split-ledger.pen` 的手機 `j4FlQR`／桌機 `K4fUl`，`specs/ui-baseline/trip-ledger-overview-baseline.md` 的對應預覽。既有支出詳情與清單捲動位置依固定產品 `b916047c2e7311b2bcfd2ebd79fefc67ddd6f7a4` 的 `TripLedger`、`ExpenseShares` 及舊 feature。 |
| `/trips/:tripId/analysis`，沿既有摘要入口開 `TripExpenseAnalysis` 的個人圖／分類明細。總覽摘要驗應收應付，既有完整結算頁繼續回歸 | 固定產品 `b916047c2e7311b2bcfd2ebd79fefc67ddd6f7a4`、`specs/truth/features/frontend/expenses/分類分析入口與數值.feature`、`specs/truth/features/frontend/settlement/currency-balances-and-payment-simplification.feature`。 |

**Boundary** 只接合既有模組的合法取數、付款／分攤、未分類保存、原資訊位置與雙語相容。使用帳號／旅行隔離的資料鍵。沿用既有元件與定位，不增加共享導航、未連結畫面、編修資格入口或待查證狀態。保留 owner 原有分類行為，成員可選分類範圍不得由前端猜測。

**Test Scope** Web `expenses/共享記帳與已連結帳務.feature.spec.js` 四例以 Chromium 390×844 執行。WebKit 390×844 只選「乙記錄甲代付且由甲和小美平分的車票」驗付款／分攤觸控及保存。桌機 Chromium 1440×900 選「小美的帳號接續先前的分攤及還款」驗多幣別摘要及佈局。這些是瀏覽器模擬。用同一固定資料按上述入口執行，保留舊 `expenses/shared-expenses-and-share-display.feature.spec.js`、`expenses/分類分析入口與數值.feature.spec.js`／`分類分析權限與生命週期.feature.spec.js`、結算回歸。截圖用 zh-TW 及 en 的代表長名稱與金額，不因語系重複全批 Playwright BDD。

- [X] T164 [BDD-GREEN] 用既有 Web 表單與原帳務位置承接共享資料
  - Dependencies: T143、T163。以 `ExpenseForm.tsx`、`TripLedger.tsx`、`ExpenseShares.tsx`、`TripExpenseAnalysis.tsx` 及既有 client／session scope 接契約。
  - 先做新增表單並比較同資料、同尺寸的基準與產品，保留兩語系主要欄位及長內容證據。其餘原帳務位置以同方法比對。於 `validation.md` 記 frame／固定 Git、實作 Git、尺寸、資料條件、預期與實際圖及差異處理。完成全部 Test Scope。
  - Evidence: Chromium 4/4，WebKit 觸控 1/1，桌機代表 1/1，既有回歸 47/47。雙語、兩尺寸與固定版比較見 `validation.md`。
- [X] T165 [BDD-REFACTOR] 收斂前端資料查詢與既有狀態重用
  - Dependencies: T164。回歸表單、總覽、分析的帳號／旅行 query 和翻頁相容。維持原呈現，重跑 Test Scope 並更新受改動畫面對照。
  - Evidence: 帳號與旅行詳情 query 共用相同資料鍵；三組 B 類矩陣全綠，既有 55 例中 53 通過，兩個分頁幾何斷言修正後該 feature 重跑 5/5。現況雙語畫面重拍 8/8。見 `checks/T165-*.log`。

## 本波工程驗收與後續關卡

- [X] T166 [REGRESSION] 驗證目前獨立可交付的 API 與 B 類 Web 範圍
  - Dependencies: T163、T165。來源為 `plan.md` 的 A／B 分流與 `spec.md` 對應 FR／NFR。用最終本波 commit 確定已列的 API／Web 功能及既有回歸。T163 的結果若相依共用程式變更，按影響範圍重新取得。
  - 先產生並列出完整 Web BDD，依序跑現有 Chromium 與 WebKit 既有範圍，新增 B 類案例依 4J 矩陣選取。既有案例與已知第二瀏覽器缺陷回歸保留，命令與選取逐組存檔。依序執行 `pnpm typecheck`、`pnpm lint`、`pnpm format:check`、`pnpm build`、`pnpm test:smoke`。保留精確金額、權限及語系相容證據。
  - 通過條件為本波所有適用自動檢查及 B 類畫面差異紀錄完成。標示全 plan 尚有 C 類、分類選項與人工驗收依賴，保留未完成的矩陣和證據入口。
  - Evidence: API 495/495，Chromium 既有範圍合計 299/299，WebKit 既有 24/24、已知圖表觸控 4/4，B 類手機／桌機代表組通過。工程五項通過，B 類畫面差異及執行矩陣見 [驗證紀錄](validation.md)。

- [X] T167 [USER-CONFIRM] 確認 C 類 d5 版畫面與互動註記
  - 來源為 `plan.md` 的 C 分流及 [d5 設計、24 張預覽和行為註記](ui/ui-plan.md)。手改版 SHA-256 為 `e191a77fe7ad2901cf4e530a318e13326a2759465ab7065e40425581b5c45489`，預覽已逐張比對。共享與邀請的繁中／英文手機及桌機按鈕配色沿用使用者 2026-12-03 的確認。
  - 其餘 C 類確認者為使用者。確認範圍包含其他共享入口、右側 danger 退出、邀請／認領／撤權與版本狀態。保存對應畫面、版本、日期與原回覆。既有的「同行者」進入「共享與邀請」方向沿用原確認。
  - 只解鎖對應 C 類 `/dsl-refine` 及增量 `/tasks`。T001–T166 不依賴這次設計確認。
  - Evidence: 2026-12-04 使用者回覆「核准 d5 剩餘畫面與互動」。核准版本、24 個 frame 及原文記於 [UI 設計與畫面交接](ui/ui-plan.md)。

| 待續範圍 | 實際前置與續跑 |
| --- | --- |
| 共享成員新增或改寫時的分類選項 | 規格 owner 依 `plan.md` FR-004／014 待澄清事項取得範圍決策，回交 API／資料 owner，再補 `/dsl-refine` 及增量 tasks。分類管理隔離、帳務上的既有分類名稱及未分類仍由本波驗證。 |
| C 類表單、舊畫面失效與共享旅程 | T167 後依 `ui/ui-plan.md` 的固定 frame／預覽及 `dsl-refine-review.md` 增量補 feature / DSL、獨立測試 review。代表畫面之後才套用共用版型，保留同資料、同尺寸雙語證據。 |
| 完整產品人工驗收與基準 | C 與分類的適用實作就緒後，為真實雙 Google 帳號、手機／桌機、繁中／英文長文案、鍵盤及 VoiceOver 另排一項使用者集中確認。版本、操作與結果存 `validation.md`。其後執行全 plan 完整回歸及一次獨立 UI quality gate，並以已驗收產品版本增量回填 `specs/ui-baseline/**` 的相關畫面、元件、索引、預覽及 README。保留其他 plan 更新，由未參與回填者核對版本與差異。這些相依工作留待增量排程。 |
| 邀請固定期限與修改歷程 | 固定期限是 `spec.md` 的非阻塞待定細節，成員可讀歷程由後續 spec 定義。全員編修與刪除已納入 T225 驗收修正，沿用實際操作者、原建立者、同筆版本、單一權限檢查及交易／回執邊界。 |

## 確認後增量 Phase 3A — 旅行分類讀寫測試

依 [分類決策](spec.md#已確認的分類範圍)、[truth-delta](truth-delta.md) 及 backend/expenses 的旅行分類 feature、模組 DSL。測試以真實 API、有效共享與獨立 DB；沿用既有帳務與共享 fixtures。每次一條 DSL 綁定，之後獨立審查。此波依賴 T163 及分類範圍確認。

- [X] T168 [P] [BDD-RED] `Given 乙可存取日本旅行且交通已分類但餐飲只在台南旅行有支出`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T168.log`。
- [X] T169 [P] [BDD-RED] `Given 甲已結束乙的日本旅行共享`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T169.log`。
- [X] T170 [P] [BDD-RED] `When 乙讀取日本旅行的支出分類選項`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T170.log`。
- [X] T171 [P] [BDD-RED] `Then 只回傳目前交通分類識別與名稱`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T171.log`。
- [X] T172 [P] [BDD-RED] `Then 日本旅行分類選項回傳通用的找不到`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T172.log`。
- [X] T173 [P] [BDD-RED] `When 乙新增分類為{string}的日本旅行支出`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T173.log`。
- [X] T174 [P] [BDD-RED] `Given 乙已在日本旅行保存未分類支出`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T174.log`。
- [X] T175 [P] [BDD-RED] `Given 甲已清除日本旅行唯一一筆支出的交通分類`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T175.log`。
- [X] T176 [P] [BDD-RED] `When 乙將自己的日本旅行支出改為交通`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T176.log`。
- [X] T177 [P] [BDD-RED] `Then 同一筆支出保存交通分類及乙的建立者身分`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T177.log`。
- [X] T178 [P] [BDD-RED] `Then 分類不可用且帳務與操作收據不變`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T178.log`。

- [X] T179 subagent review
  - Dependencies: T168–T178。正式 bddgen 與 list、聚焦 RED 或現有行為證據、修正與獨立複審。
  - Evidence: 正式 495 例清單，分類聚焦 4 個預期產品 RED、2 個既有拒絕案例通過；獨立複審無待修。見 `checks/T179-reviewed-red.log`。


## 確認後增量 Phase 3B — C 類 Web 測試

依 T167、T165、[d5 設計](ui/ui-plan.md) 及 frontend/sharing 的共享 feature、模組 DSL。使用相同 B 類真實 API、隔離資料庫與瀏覽器登入 fixture。Chrome 390×844 為主。新增每個 step 的綁定、前態、操作或結果核對後獨立審查。產品改動於 Phase 4。

- [X] T180 [P] [BDD-RED] `Given 甲在日本旅行的共享與邀請頁填好乙的 Google 電郵`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T180.log`。
- [X] T181 [P] [BDD-RED] `When 甲建立該邀請`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T181.log`。
- [X] T182 [P] [BDD-RED] `Then 頁面顯示待接受與可複製的本次邀請連結`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T182.log`。
- [X] T183 [P] [BDD-RED] `Given 甲在日本旅行的共享與邀請頁開啟原邀請的撤回確認`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T183.log`。
- [X] T184 [P] [BDD-RED] `When 甲確認撤回`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T184.log`。
- [X] T185 [P] [BDD-RED] `Then 原邀請離開待接受清單且連結失效`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T185.log`。
- [X] T186 [P] [BDD-RED] `Given 甲從日本旅行的共享與邀請頁開啟移除乙的確認`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T186.log`。
- [X] T187 [P] [BDD-RED] `When 甲確認移除乙`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T187.log`。
- [X] T188 [P] [BDD-RED] `Then 乙失去旅行存取且原帳務保留`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T188.log`。
- [X] T189 [P] [BDD-RED] `Given 日本旅行的原邀請在乙登入後顯示可接受`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T189.log`。
- [X] T190 [P] [BDD-RED] `When 乙接受邀請`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T190.log`。
- [X] T191 [P] [BDD-RED] `Then 乙進入日本旅行且可從旅行清單辨識共享旅行`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T191.log`。
- [X] T192 [P] [BDD-RED] `Given 日本旅行有一份給乙的有效邀請且丙已登入`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T192.log`。
- [X] T193 [P] [BDD-RED] `When 丙開啟邀請連結`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T193.log`。
- [X] T194 [P] [BDD-RED] `Then 畫面只允許切換 Google 帳號且不顯示日本旅行資料`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T194.log`。
- [X] T195 [P] [BDD-RED] `Given 訪客開啟有效邀請且下一次 Google 登入使用指定帳號`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T195.log`。
- [X] T196 [P] [BDD-RED] `When 訪客從原邀請登入`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T196.log`。
- [X] T197 [P] [BDD-RED] `Then 畫面可接受原邀請且 token 未送到 OAuth callback`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T197.log`。
- [X] T198 [P] [BDD-RED] `Given 未連結的乙已從日本旅行的帳本進入同行者並選取小美`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T198.log`。
- [X] T199 [P] [BDD-RED] `When 乙送出認領`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T199.log`。
- [X] T200 [P] [BDD-RED] `Then 同行者畫面顯示等待甲審核且原個人帳務仍未連結`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T200.log`。
- [X] T201 [P] [BDD-RED] `Given 甲在日本旅行的共享頁看見乙認領小美的待審申請`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T201.log`。
- [X] T202 [P] [BDD-RED] `When 甲核准乙的認領`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T202.log`。
- [X] T203 [P] [BDD-RED] `Then 乙的已連結身分是原小美且歷史份額未修改`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T203.log`。
- [X] T204 [P] [BDD-RED] `Given 乙從日本旅行的同行者頁開啟退出確認`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T204.log`。
- [X] T205 [P] [BDD-RED] `When 乙確認退出`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T205.log`。
- [X] T206 [P] [BDD-RED] `Then 乙回到旅行清單且日本旅行舊連結無法查看帳務`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T206.log`。
- [X] T207 [P] [BDD-RED] `Given 乙有日本旅行的共享權限且車票由甲建立`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T207.log`。
- [X] T208 [P] [BDD-RED] `When 乙在帳本開啟甲的車票`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T208.log`。
- [X] T209 [P] [BDD-RED] `Then 既有付款與分攤可讀且沒有編修或刪除操作`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T209.log`。
- [X] T210 [P] [BDD-RED] `Given 乙已開啟自己建立的車票並填入草稿且甲已另行修改支出`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T210.log`。
- [X] T211 [P] [BDD-RED] `When 乙保存原版本的草稿`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T211.log`。
- [X] T212 [P] [BDD-RED] `Then 畫面保留草稿並提供重新讀取目前版本`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T212.log`。
- [X] T213 [P] [BDD-RED] `Given 乙編輯自己的車票且瀏覽器會遺失保存回應`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T213.log`。
- [X] T214 [P] [BDD-RED] `When 乙提交車票編輯`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T214.log`。
- [X] T215 [P] [BDD-RED] `Then 介面依原操作收據查證且只保存一次`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T215.log`。
- [X] T216 [P] [BDD-RED] `Given 乙開啟日本旅行新增支出且交通已有支出但餐飲只用於其他旅行`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T216.log`。
- [X] T217 [P] [BDD-RED] `When 乙展開現有分類選擇器`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T217.log`。
- [X] T218 [P] [BDD-RED] `Then 可見交通與未分類且不顯示其他旅行的餐飲`
  - Evidence: 精確 DSL 綁定及 TypeScript 語法校驗。見 `checks/T218.log`。

- [X] T219 subagent review
  - Dependencies: T180–T218。正式 bddgen 與 list、聚焦 RED 或現有行為證據、修正與獨立複審。
  - Evidence: 正式重新生成並列出 980 例。聚焦的 13 個 C 類案例皆有明確產品 RED，無未定義句型或 fixture 注入錯誤，獨立測試碼複審無待修。見 `checks/T219-final-red.log`。


## 確認後增量 Phase 4A — 旅行支出分類選項

**Shared Must Read** 後端分類新增 feature 與模組 DSL、[分類決策](spec.md)、[truth-delta](truth-delta.md)、OpenAPI expenses 及 DBML expenses。**Test Scope** 新增 API 六例、原共享支出寫入與分類存取隔離，驗撤權、交易與分類來源。

- [X] T220 [BDD-GREEN] 實作旅行已使用分類的讀取與保存驗證
  - Dependencies: T179、T163。使用旅行與原擁有者範圍的來源，寫入共用交易鎖，驗證 Test Scope。
  - Evidence: 旅行分類 6 例加共享支出及授權隔離共 65/65，API 型別通過。見 `checks/T220.log`。

- [X] T221 [BDD-REFACTOR] 核對分類選項讀寫共用範圍及私人帳本相容
  - Dependencies: T220。重跑 Test Scope。
  - Evidence: 選項查詢和寫入範圍重用同旅行來源，含舊跨帳本分類共 79/79。見 `checks/T221.log`。


## 確認後增量 Phase 4B — C 類 Web 共用旅帳

**Shared Must Read** 前端共享新增 feature、DSL、[d5 介面交接](ui/ui-plan.md)、OpenAPI sharing／expenses／trips 及 [truth-delta](truth-delta.md)。**Test Scope** 新增 Web feature 全例以 Chromium 390×844 執行，至少邀請及認領代表情境再跑 WebKit 390×844，桌機 Chromium 1440×900 走擁有者管理。保留既有登入、帳號切換、付款分攤、生命週期與語系回歸。先以共享與邀請代表畫面同尺寸、雙語核對 d5，再核對其餘畫面與長內容。

- [X] T222 [BDD-GREEN] 實作邀請、共享旅行、認領與原支出版本回饋
  - Dependencies: T219、T221、T167。依 C 類 d5 原入口、結果查證、資源重驗及帳號範圍完成 Test Scope 與自查。
  - Evidence: C 類 Chromium 13/13、代表 WebKit 2/2、桌機 2/2，保存 d5 同尺寸的 24 張雙語產品畫面。見 `validation.md`。

- [X] T223 [BDD-REFACTOR] 收斂共享查詢、確認對話及原操作查證
  - Dependencies: T222。重跑 Test Scope 並保存同版配置差異。
  - Evidence: 最後 Chromium 17/17、WebKit 3/3、桌機 3/3。六個邀請、草稿與快取復原回歸，24 張畫面重拍。獨立複查無代辦。見 `checks/T223-*.log`。

- [X] T224 [REGRESSION] 完整計畫整合與獨立 UI quality gate
  - Dependencies: T223、T166。核對全部 API／Web 適用自動檢查、兩瀏覽器、兩語系、d5 差異、交易與權限，獨立 reviewer 查核，存 validation.md。
  - Evidence: 最終 189 個產品檔案雜湊核對通過。正式 API、Web 選取矩陣、前後端支援、單元、工程五項、B／C 類兩瀏覽器與 24 張 d5 同版畫面驗證完成，獨立複查無未結事項。見 [整合回歸](validation.md#t166t224-整合回歸與獨立審查)。

- [X] T225 [USER-CONFIRM] 實機產品驗收
  - Dependencies: T224。由使用者在兩個真 Google 帳號、手機和桌機核對邀請返回、認領、撤權、重新進入、鍵盤和 VoiceOver。保存版本與確認範圍。
  - Evidence: 2026-12-05 使用者明確確認 T225 通過，指出受邀帳號實測部分付款、付清、刪除後返回總覽及 TWD 摘要均正常。驗收版本與原回覆見 [T225 產品實機驗收入口](validation.md#t225-產品實機驗收入口)。

- [X] T226 [REGRESSION] 回填並獨立核對已驗收的 UI 基準
  - Dependencies: T225。保留原 frames 和其餘 plan 版本，只更新本輪受影響畫面、元件、索引及 README，另由未執行回填者查驗。
  - Evidence: baseline-v0.6 新增 92 個同版雙語／雙尺寸畫面與 6 個共用元件；2,644 個舊節點內容一致，四張舊代表畫面重匯逐位元組相同。獨立唯讀複查通過。見 [基準回填驗證](validation.md#t226-ui-基準回填)。
