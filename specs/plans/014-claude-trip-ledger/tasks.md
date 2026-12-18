# 任務規劃：用 Claude 記帳與查結算

**Plan package**：`specs/plans/014-claude-trip-ledger`

**核心輸入**：[spec](spec.md)、[plan](plan.md)、[research](research.md)、[truth delta](truth-delta.md)、[驗收追溯](dsl-refine-review.md)、[核准 UI](ui/ui-plan.md)，以及 `specs/truth/techstack.md` 和下列各 Feature 的 contracts、data、feature、DSL。

## 任務綁定契約

- 七份 feature 及其 DSL 均為 `/dsl-refine` ADD。113 個新句型均在 Phase 3，依句型只新增一次 StepDef。Wave 1 與 Wave 2 共用一批測試審查，通過後各 Feature 依明列前置執行。
- A 類 MCP／資料行為與 C 類旅帳 Web 流程走 BDD。B 類 Claude 對話、相片、追問、原生核准、聊天回覆由實際客戶端驗收，逐項對照 [15 個 acceptance Example](dsl-refine-review.md#原驗收追溯)。協定互通、部署與冷啟動另依 research 取得工程證據。
- `/mcp` 的 bearer 與旅帳同源 Web session 是各自的授權入口。兩者共用目前旅行權限及帳務服務。查證、重送與撤銷依原識別。遇契約或設計矛盾時把具體缺口回交對應 owner，保留其餘無相依工作。

## UI 分流、資源模式與 session checkpoints

- 沿用 `low-memory-16gb` 執行模式，規劃時觀測 RAM 為 18 GiB。執行者於 `handoff.md` 記入當輪主代理與固定審查者 ID（未指派先留空）、`vm_stat`／swap／程序基線及受管 session、PID、用途、關閉能力及退出結果。最多主代理加一位未參與受審變更的審查者，同時一個重型工作、一個 worker。依序跑 API、手機 Chromium、代表 WebKit／桌機，按實際退出與可歸屬程序回收檢查後換工作。承接現有 [資源契約](../../../.agents/skills/shared/low-memory-execution.md) 與 [續跑契約](../../../.agents/skills/shared/session-handoff.md)。
- C 類基準為產品及共用 Pen commit `c268525904367c79e5b6286c85cdf2f679a059fc`。設計為 `014-ui-v2`，`claude-connections.pen` SHA-256 `f3797d8050c5d949f550c3c565b2d2b983d16b229e1aba641b0a944501ef7939`。使用者 2026-12-17「設計 ok，請建議下一步」涵蓋八個 frame。Prototype 無選用。八個產品畫面之比對狀態目前皆為 `pending`，畫面、元件與資料依據見 4F、4G。正式 OAuth 相容性及產品驗收依下游任務取證。基準回填限驗收後的 C 類畫面及共享設定入口。 [核准紀錄與預覽](ui/ui-plan.md)
- Web UI 實作、審查及驗收前讀 `.agents/skills/web-accessibility/SKILL.md` 與測試交付 Rule 5。既有 Chromium 設定焦點通過限當時基準，不擴張至本功能。

| Checkpoint | 完成條件／驗證 | 下一範圍與紀錄 |
| --- | --- | --- |
| 測試層 | T121 審查通過，7 份 feature 展開 69 案，全部 StepDef 可執行，失敗僅為受測行為。 | 後端 4A–4E。在 `handoff.md` 記 RED 證據與下一任務。 |
| 兩組後端 | T131 完成。六工具與五 Web 操作的案例及受影響舊路徑全綠。 | 4F 用正式 Web 契約跑授權路徑。記待做的 Provider 部署驗證。 |
| 第一個 C 類代表畫面 | T132 完成手機同意頁比對、登入返回、觸控與鍵盤自查。 | 完成同意頁整理和 4G。於 `validation.md` 保存畫面及差異。 |
| 其餘前端 | T135 完成設定、管理與撤銷的 Test Scope、跨引擎 smoke 及畫面證據。 | 正式建置驗證及集中人工驗收。 |
| 最終整合 | T138 取得固定待驗收版本及整合證據，T139–T140 各自保存確認或待驗分支。 | T141 UI gate 依實際 UI 確認結果。基準回填依 Phase 8。 |

## 驗證範圍與責任

依 [測試交付契約](../../../.agents/skills/shared/testing-delivery.md) 以隔離 PostgreSQL、真 HTTP 與正常 API 路由建態。所有 runner 使用同一待驗 commit 及 `--workers=1`。已定位的既有測試重用下表入口，各 Feature 再列具體範圍。

| 範圍 | 驗證層與環境 | 入口及證據 |
| --- | --- | --- |
| API | 新 MCP 與 Web feature 使用隔離 DB。用官方 SDK 驅動 MCP。Web API 經當前帳號 session、OAuth 走測試 Provider 及受控回呼。另驗打到資料庫的權威結果。 | `pnpm test:api --project=api --workers=1 "<feature 檔名>"`。以名稱或 `-g` 縮小開發範圍，完成跑該 feature 全部案例。 |
| 手機 Chromium | 390×844 觸控 context 主跑兩份 Web feature。網路遺失在瀏覽器交付層控制，保留真實後端寫入結果。登入回呼使用本機可控替身。 | `pnpm test:web --project=chromium --workers=1 "<feature 檔名>"`。用現有 fixture 依場景設定 mobile viewport／touch。保留 trace、畫面與焦點斷言。 |
| WebKit／桌機 | 手機 WebKit 只選 Google 登入返回、瀏覽器表單同意交接與 Escape 回焦。桌機 Chromium 選全站入口、開 dialog 與安全焦點，沿用同案例以桌機 context 取證。 | 同一 Web BDD 入口以 `--project=webkit` 或 `--project=chromium` 及 `-g` 選指定案例。使用既有 project 與清楚區分的 viewport profile，避免把桌面預設裝置誤記手機。 |
| 既有回歸 | 共享旅行權限、個人及均分支出、操作收據、結算、現有 Google 登入、設定及共用 dialog 焦點。 | 4A–4G 指定 feature，最終執行 T136。設定焦點另跑 `pnpm test:web-support --project=chromium --workers=1 focus-behavior.spec.ts -g "trip and language menus retain focus"`。 |
| 工程／互通 | 測試站實際 OAuth／Claude 協商、授權生命周期競態、Railway 冷／暖請求及可回查結果。 | T137–T138 記測試入口、套件版本、client 註冊、實測狀態及耗時。冷暖為比較量測，規格未定速度門檻。 |
| 集中人工 | Claude 網頁 Free → iPhone App，旅帳手機／桌機及 VoiceOver。人員以同版且預置資料的待驗環境操作。 | T139–T140。在 `validation.md` 分記自動化通過、待人工與使用者已確認（含範圍、版本與差異）。 |

重用現有 auth、sharing、expenses、settlement 的 fixture 與權威查核。每個 DSL task 以相應 feature focused run 驗證。額外測試只補已有案例未涵蓋的獨立失敗模式，例如可控制的撤銷與 token 交換重疊。冷啟動測試改用同一測試站依序記首個及下一個工具請求，不擴寫針對各工具的重複測速案例。

## Phase 1: Setup

**Goal**：鎖定相容的 SDK／Provider 技術組合與可重現的隔離環境。

- [X] T001 驗證 MCP SDK v2 與 Node、Fastify、TypeScript 的相容性並鎖定依賴。
  - Read：`specs/truth/techstack.md` 遠端 MCP 入口、`research.md` 決策 1、`apps/api/package.json`。
  - 在 `@split-ledger/api` 採 `@modelcontextprotocol/server`、`@modelcontextprotocol/fastify`、採用 Node handler 時的 `@modelcontextprotocol/node`。測試 client 使用 dev dependency `@modelcontextprotocol/client`。依實際選用 adapter 與 schema 要求鎖 peer 版本、更新 `pnpm-lock.yaml` 並驗證可建置。 [SDK 套件及 exports](https://ts.sdk.modelcontextprotocol.io/v2/get-started/packages) · [Fastify adapter](https://ts.sdk.modelcontextprotocol.io/v2/serving/fastify.html)
- [X] T002 驗證並鎖定 Better Auth OAuth Provider，配置隔離技術環境。
  - Read：`research.md` 決策 2、`apps/api/src/modules/auth/index.ts`、`apps/api/src/config/index.ts`、`apps/api/src/db/auth-schema.ts`、`specs/truth/data/data-model.dbml` 的授權持久化。
  - 配對現有 `better-auth` 1.7 版本線與 `@better-auth/oauth-provider`，驗 peer 相容及 PostgreSQL 所需 schema 生成方式。設定隔離 PostgreSQL、測試 issuer／HTTPS 回呼及測試憑據注入，使用設定範例與既有秘密管理。此階段做技術驗證。正式 schema migration 與對外授權行為在 4D 落地。 [Provider 安裝及 schema](https://better-auth.com/docs/plugins/oauth-provider)
- [X] T003 以隔離環境完成技術 smoke。
  - Dependencies：T001、T002。於非產品 smoke host 用 Streamable HTTP 驗 `initialize`、版本協商及 `tools/list`，並驗 Provider 可載入、技術 metadata 和接收 form-encoded request。記版本、命令及退出結果。沒有帳務工具、產品授權與資料寫入。

## Phase 2: Foundational

**Goal**：準備後續產品及測試共用落點。Dependencies：T003。

- [X] T004 預留 API 與帳務共用邊界。
  - Read：`apps/api/src/app.ts`、`apps/api/src/modules/auth/index.ts`、`apps/api/src/modules/expenses/write-scope.ts`、`apps/api/src/modules/splitting/trip-scope.ts`、`apps/api/src/modules/settlement/read.ts`。
  - 只做：規劃並建置實際會使用的 `mcp`／`mcp-connections` 模組入口、已認證操作者與既有服務的型別邊界。
  - 不做：產品端點、工具、授權判定及資料寫入。
- [X] T005 準備後端 fixture 與 StepDef 落點。
  - Read：`apps/api/tests/support/fixtures.ts`、`apps/api/tests/steps/{sharing,expenses,settlement}/`、`apps/api/playwright.config.ts`。
  - 只做：接上兩帳號／旅行／帳務建態、隔離 Provider 或 DB 測試建態、可控時鐘、OAuth 回呼觀察與 SDK HTTP client 的 teardown。在 `apps/api/tests/steps/{mcp,mcp-connections}/` 預留落點。
  - 不做：StepDef、情境斷言及產品行為。
- [X] T006 預留 Web 路由、設定入口與共用元件落點。
  - Read：`apps/web/src/app/App.tsx`、`apps/web/src/components/AppShell.tsx`、`apps/web/src/components/FormDialog.tsx`、`apps/web/src/features/sharing/TripSharing.tsx`、`ui/ui-plan.md`。
  - 只做：準備 C 類新頁面與前端 API／文字資源介面，辨識 Fastify 正式建置的 SPA 深連結入口，沿用現有 AppShell、Button、FormDialog。
  - 不做：產品上可操作的導航、同意與撤銷狀態。
- [X] T007 準備 Web BDD fixture 與 StepDef 落點。
  - Read：`apps/web/tests/support/fixtures.ts`、`apps/web/tests/steps/auth/`、`apps/web/tests/support/focus-behavior.spec.ts`、`apps/web/playwright.config.ts`。
  - 只做：重用資料與帳號 fixture，預備原請求登入返回、合法本機回呼接收器、指定 request／connection ID 的延遲或回應遺失支援，安置 `apps/web/tests/steps/mcp-connections/`，測試替身限外部邊界。
  - 不做：StepDef、斷言及產品顯示狀態。

## Phase 3: Test Alignment & Implementation

**Goal**：先把本輪新增句型對齊真實入口與權威資料。Dependencies：T004–T007。

**DSL 參照**：每組下的 `dsl.md` 為該組句型唯一權威，未用介面根 DSL。以任務上的原句查表，讀 Gherkin 參數、DataTable、預設與實作語意。Given 建態需查權威狀態，When 保留唯一 Act 原資料，Then 依該列查回應、權威資料或可觀察 UI 與禁止副作用條件。

**Markers**：本輪全部 `[BDD-RED]`，新增 StepDef 後可執行，失敗定位到未實作或不符的產品行為。既有定義無語意變更或移除，因此沒有 `[BDD-ALIGN]`／`[BDD-REMOVE]` 任務。

**Shared Must Read**：三組下列權威 DSL 的任務句、對應 feature、`truth-delta.md` 的 `/dsl-refine` ADD 列、各組現有 fixture 入口（T005／T007）。每句以匹配的 feature 和案例作 focused 驗證，必要時等同一案例的其他 StepDef 接齊後聯跑。

**Boundary**：只改 StepDef、測試斷言及直接依賴的測試 helper。禁止以測試替身回傳 GREEN 產品結果，或新增逐句重複的 support spec。清楚區分未做的產品端點與測試自身建態錯誤。

**Parallel Hint**：T008–T120 依三組測試檔可分工，沿現行資源模式逐筆實作、驗證及回寫。T121 由未參與本批測試改動的固定審查者執行，前置為三組完整測試。

### 後端 MCP 帳務工具

Read：`specs/truth/features/backend/mcp/dsl.md` 對應下方各句，重用T005 的 MCP client、帳本與權威 DB fixture及本 feature 的 focused run。

- [X] T008 [P] [BDD-RED] `"{帳號}"有有效的旅帳讀取授權及以下旅行：`
- [X] T009 [P] [BDD-RED] `"{帳號}"查詢可用旅行`
- [X] T010 [P] [BDD-RED] `可用旅行列出兩趟東京旅行的穩定識別與日期且不含私人旅行`
- [X] T011 [P] [BDD-RED] `"{帳號}"可讀取"{旅行}"且成員狀態如下：`
- [X] T012 [P] [BDD-RED] `"{帳號}"查詢"{旅行}"成員`
- [X] T013 [P] [BDD-RED] `成員選項包含阿凱與小安的穩定識別且本人是阿凱`
- [X] T014 [P] [BDD-RED] `"{帳號}"可讀取"{旅行}"但未連結本人同行者`
- [X] T015 [P] [BDD-RED] `成員清單的本人識別為空`
- [X] T016 [P] [BDD-RED] `"{帳號}"可寫入"{旅行}"且阿凱與小安為啟用成員`
- [X] T017 [P] [BDD-RED] `"{帳號}"準備"{旅行}"的支出：`
- [X] T018 [P] [BDD-RED] `準備結果固定操作與支出的識別及憑據且帳本沒有新支出`
- [X] T019 [P] [BDD-RED] `"{帳號}"有"{旅行}"已準備的午餐操作且仍可寫入`
- [X] T020 [P] [BDD-RED] `"{帳號}"提交原午餐操作`
- [X] T021 [P] [BDD-RED] `午餐提交成功並保存以下帳務：`
- [X] T022 [P] [BDD-RED] `"{帳號}"的午餐原操作已入帳且原回應遺失`
- [X] T023 [P] [BDD-RED] `"{帳號}"重送原午餐操作`
- [X] T024 [P] [BDD-RED] `原操作回覆成功且午餐仍只有一筆`
- [X] T025 [P] [BDD-RED] `"{帳號}"查證原午餐操作`
- [X] T026 [P] [BDD-RED] `原操作查證為已提交且午餐仍只有一筆`
- [X] T027 [P] [BDD-RED] `"{帳號}"有"{旅行}"待確認的午餐操作且沒有可查收據`
- [X] T028 [P] [BDD-RED] `原操作仍待確認且不能宣稱未入帳`
- [X] T029 [P] [BDD-RED] `"{帳號}"可寫入"{旅行}"但小安已停用`
- [X] T030 [P] [BDD-RED] `支出準備被拒絕且沒有新支出`
- [X] T031 [P] [BDD-RED] `"{帳號}"的午餐操作已準備但小安已停用`
- [X] T032 [P] [BDD-RED] `支出提交被拒絕且沒有新支出或成功收據`
- [X] T033 [P] [BDD-RED] `"{帳號}"以不同內容重送原午餐操作`
- [X] T034 [P] [BDD-RED] `操作識別衝突且午餐仍只有一筆`
- [X] T035 [P] [BDD-RED] `"{帳號}"可讀取"{旅行}"並連結本人，最新安排如下：`
- [X] T036 [P] [BDD-RED] `"{帳號}"查詢"{旅行}"本人應付`
- [X] T037 [P] [BDD-RED] `本人應付僅有以下原幣別安排且帳務未變：`
- [X] T038 [P] [BDD-RED] `"{帳號}"可讀取"{旅行}"並連結本人但無本人應付`
- [X] T039 [P] [BDD-RED] `本人應付狀態為未連結且安排為空`
- [X] T040 [P] [BDD-RED] `本人應付狀態為已連結且安排為空`
- [X] T041 [P] [BDD-RED] `"{帳號}"的旅帳授權為"{授權狀態}"`
- [X] T042 [P] [BDD-RED] `"{帳號}"呼叫"{工具}"工具`
- [X] T043 [P] [BDD-RED] `工具請求未經授權且帳務未變`
- [X] T044 [P] [BDD-RED] `"{帳號}"的旅帳授權只有"{範圍}"範圍`
- [X] T045 [P] [BDD-RED] `工具請求因範圍不足被拒且帳務未變`
- [X] T046 [P] [BDD-RED] `"{帳號}"的連線有效但"{旅行}"共享權已撤銷`
- [X] T047 [P] [BDD-RED] `旅行不可見且不洩漏帳務`
- [X] T048 [P] [BDD-RED] `"{帳號}"的午餐操作已準備但"{旅行}"共享權已撤銷`
- [X] T049 [P] [BDD-RED] `旅行不可見且沒有新支出或成功收據`
- [X] T050 [P] [BDD-RED] `"{帳號}"準備缺少"{欄位}"的午餐支出`

### 後端 Web 授權與連線

Read：`specs/truth/features/backend/mcp-connections/dsl.md` 對應下方各句，重用T005 的雙帳號、授權與受控回呼 fixture及本 feature 的 focused run。

- [X] T051 [P] [BDD-RED] `旅伴有一筆可用的 Claude 授權請求`
- [X] T052 [P] [BDD-RED] `旅伴的 Claude 授權請求 "{請求狀態}"`
- [X] T053 [P] [BDD-RED] `預覽授權的人使用 "{存取情境}"`
- [X] T054 [P] [BDD-RED] `授權決定來自 "{送出情境}"`
- [X] T055 [P] [BDD-RED] `旅伴預覽原授權請求`
- [X] T056 [P] [BDD-RED] `授權預覽只列本人帳號及 Claude 的已驗證權限`
- [X] T057 [P] [BDD-RED] `授權預覽因 "{存取情境}" 受阻`
- [X] T058 [P] [BDD-RED] `本次預覽沒有核發授權或變更連線`
- [X] T059 [P] [BDD-RED] `旅伴送出 Claude 授權決定 "{選擇}"`
- [X] T060 [P] [BDD-RED] `原請求的一次性授權碼返回原 Claude 授權流程`
- [X] T061 [P] [BDD-RED] `Claude 完成授權前沒有新連線可用`
- [X] T062 [P] [BDD-RED] `原 Claude 授權流程收到拒絕結果且既有連線仍可用`
- [X] T063 [P] [BDD-RED] `失效的授權決定留在旅帳且未核發新授權`
- [X] T064 [P] [BDD-RED] `授權決定因 "{送出情境}" 被拒且原請求保持可用`
- [X] T065 [P] [BDD-RED] `旅伴已有可用的 Claude 連線`
- [X] T066 [P] [BDD-RED] `旅伴的連線帳號情境為 "{情境}"`
- [X] T067 [P] [BDD-RED] `旅伴查詢自己可用的 Claude 連線`
- [X] T068 [P] [BDD-RED] `可用 Claude 連線清單為 "{情境}"`
- [X] T069 [P] [BDD-RED] `旅伴的原 Claude 連線目前 "{狀態}"`
- [X] T070 [P] [BDD-RED] `旅伴已用新連線取代原 Claude 連線`
- [X] T071 [P] [BDD-RED] `旅伴指定另一帳號的 Claude 連線`
- [X] T072 [P] [BDD-RED] `撤銷要求來自外部網站`
- [X] T073 [P] [BDD-RED] `旅伴查證原 Claude 連線`
- [X] T074 [P] [BDD-RED] `旅伴撤銷原 Claude 連線`
- [X] T075 [P] [BDD-RED] `原 Claude 連線查證為 "{狀態}"`
- [X] T076 [P] [BDD-RED] `原 Claude 連線已撤銷且其憑據皆失效`
- [X] T077 [P] [BDD-RED] `本人的新 Claude 連線仍可使用`
- [X] T078 [P] [BDD-RED] `原連線維持到期且無法再使用`
- [X] T079 [P] [BDD-RED] `旅伴查不到指定連線且原擁有者的連線保持可用`
- [X] T080 [P] [BDD-RED] `撤銷要求被拒且原 Claude 連線仍可使用`
- [X] T081 [P] [BDD-RED] `連線變更前後的帳務紀錄一致`

### 旅帳 Web 授權與連線

Read：`specs/truth/features/frontend/mcp-connections/dsl.md` 對應下方各句，重用T007 的登入回呼、瀏覽器與交付故障 fixture及本 feature 的 focused run。

- [X] T082 [P] [BDD-RED] `旅伴從有效的 Claude 請求進入 Google 登入`
- [X] T083 [P] [BDD-RED] `旅伴完成此旅帳登入`
- [X] T084 [P] [BDD-RED] `原授權頁顯示已登入帳號與 Claude 讀寫權限`
- [X] T085 [P] [BDD-RED] `旅伴已看見本人可操作的 Claude 授權頁`
- [X] T086 [P] [BDD-RED] `旅伴選擇 "{授權操作}"`
- [X] T087 [P] [BDD-RED] `此次同意只送出一次並返回原 Claude 授權流程`
- [X] T088 [P] [BDD-RED] `此次拒絕返回原 Claude 授權流程而沒有新連線`
- [X] T089 [P] [BDD-RED] `原 Claude 授權請求 "{情境}"`
- [X] T090 [P] [BDD-RED] `旅伴開啟原 Claude 授權頁`
- [X] T091 [P] [BDD-RED] `旅帳顯示授權已失效並保留返回旅帳入口`
- [X] T092 [P] [BDD-RED] `Claude 授權頁顯示暫時無法載入`
- [X] T093 [P] [BDD-RED] `旅伴重試載入原 Claude 授權請求`
- [X] T094 [P] [BDD-RED] `旅伴的全站設定已開啟且本人有可用的 Claude 連線`
- [X] T095 [P] [BDD-RED] `旅伴的全站設定已開啟且連線清單暫時無法載入`
- [X] T096 [P] [BDD-RED] `旅伴的全站設定已開啟且本人沒有可用連線`
- [X] T097 [P] [BDD-RED] `旅伴開啟 "{設定入口}"`
- [X] T098 [P] [BDD-RED] `連線管理頁聚焦標題並顯示目前 Claude 狀態與權限`
- [X] T099 [P] [BDD-RED] `連線管理頁顯示載入失敗與重試入口`
- [X] T100 [P] [BDD-RED] `連線管理頁顯示尚未連接服務`
- [X] T101 [P] [BDD-RED] `旅伴正在管理目前可用的 Claude 連線`
- [X] T102 [P] [BDD-RED] `旅伴開啟撤銷 Claude 的確認視窗`
- [X] T103 [P] [BDD-RED] `撤銷視窗說明影響並將焦點放在 "{初始操作}"`
- [X] T104 [P] [BDD-RED] `撤銷 Claude 的確認視窗已開啟`
- [X] T105 [P] [BDD-RED] `旅伴以 "{方式}" 取消撤銷`
- [X] T106 [P] [BDD-RED] `撤銷視窗關閉且焦點返回原操作`
- [X] T107 [P] [BDD-RED] `原 Claude 連線仍可使用`
- [X] T108 [P] [BDD-RED] `撤銷視窗已開啟且本次撤銷回應與立即查證結果將遺失`
- [X] T109 [P] [BDD-RED] `旅伴確認撤銷 Claude 連線`
- [X] T110 [P] [BDD-RED] `連線管理頁保留原撤銷結果待確認`
- [X] T111 [P] [BDD-RED] `撤銷結果待確認且權威狀態顯示原連線已撤銷`
- [X] T112 [P] [BDD-RED] `旅伴重新查證原 Claude 撤銷結果`
- [X] T113 [P] [BDD-RED] `連線管理頁顯示原 Claude 連線已撤銷`
- [X] T114 [P] [BDD-RED] `原 Claude 連線無法再使用且帳務紀錄一致`
- [X] T115 [P] [BDD-RED] `撤銷結果待確認且權威狀態顯示原連線仍可用`
- [X] T116 [P] [BDD-RED] `旅伴可再次撤銷同一個原連線`
- [X] T117 [P] [BDD-RED] `撤銷視窗已開啟且本次撤銷將被拒絕`
- [X] T118 [P] [BDD-RED] `撤銷視窗保留原因與針對原連線的重試操作`
- [X] T119 [P] [BDD-RED] `旅伴從連線管理返回全站設定`
- [X] T120 [P] [BDD-RED] `全站設定重新開啟並聚焦已連接的服務`


- [X] T121 subagent review (phase quality gate)
  - Dependencies：T008–T120。確認已跑兩個 DSL 拓樸稽核，API 與 Web 各自以現有 bddgen 生成七份 feature。核對全部 69 個展開案例已綁定，test scope 的失敗限產品行為與斷言，無 undefined、fixture、匯入或 runner 錯誤。
  - 查每個案例的唯一 Act、精確金額、授權／帳本權威 oracle、UI 原請求與焦點斷言，以及共用 fixture 沒有替代受測行為。保存命令、案例與預期 RED，修正並獨立複核後解鎖 4A–4G。

## Phase 4A: ADD Feature File - backend/mcp/旅行與成員查詢.feature

**Goal**：經獨立 MCP 授權查詢目前可讀旅行、可用成員與本人識別。

**Shared Must Read**：`specs/truth/features/backend/mcp/旅行與成員查詢.feature`、同模組 `specs/truth/features/backend/mcp/dsl.md` 的旅行／成員列、`truth-delta.md` 對應 ADD。`plan.md` MCP／OAuth 介面與 A 類、`specs/truth/contracts/groups/mcp.yaml` 的 transport、授權及前兩個工具、`specs/truth/contracts/components/schemas/mcp.yaml` 的 selector／清單、`specs/truth/data/data-model.dbml` 的授權綁定。畫面比對不適用。

**Boundary**：在 Fastify 掛載 SDK 與 bearer 驗證，帳號由有效 grant 解析，持續驗資源、scope、授權有效性及當下旅行／成員狀態。查詢保留穩定 ID、名稱及日期。沿用共有權限資料來源，排除私有、垃圾桶與停用資料。真實 OAuth 授權發行由 4D 補齊。

**Test Scope**：API 入口以「旅行與成員查詢」全 3 案驗同名旅行、目前開放成員及未知本人連結。既有 `specs/truth/features/backend/account/旅行共享存取隔離.feature` 驗跨帳號共享邊界。

- [X] T122 [BDD-GREEN] 讓查詢 Test Scope 全綠。Dependencies：T121。
- [X] T123 [BDD-REFACTOR] 整理 transport、認證及工具接線，沿用既有旅行 scope 查詢並重跑 Test Scope。Dependencies：T122。

## Phase 4B: ADD Feature File - backend/mcp/支出準備提交與查證.feature

**Goal**：準備給出原操作憑據，提交一筆精確支出。遺失回應後可查證或重送同一操作。

**Shared Must Read**：`specs/truth/features/backend/mcp/支出準備提交與查證.feature`、`specs/truth/features/backend/mcp/dsl.md` 的支出相關列、`truth-delta.md` 對應 ADD。`plan.md` MCP／帳務資料介面、`research.md` 決策 3–4。`specs/truth/contracts/groups/mcp.yaml` 的三項支出工具、`specs/truth/contracts/components/schemas/mcp.yaml` 的 PreparedExpense／ExpenseOperationResult、`specs/truth/contracts/groups/expenses.yaml`、`specs/truth/data/data-model.dbml` 的操作收據。畫面比對不適用。

**Boundary**：準備僅正規化欄位、配置 ID 及驗完整性與帳號綁定的憑據。提交沿用現有帳務服務、鎖與交易並保存精確份額和收據。提交／重播均重驗當下授權及旅行寫權，首次寫入重驗成員，原操作查證走當下讀權。以原操作與指紋去重，查無收據保持待確認。工具說明及副作用標示支援客戶端遵守明示記帳與核准，外部聊天行為由 T140 驗證。

**Test Scope**：API「支出準備提交與查證」全 11 個展開案例，覆蓋缺欄位、準備無寫入、精確 JPY 份額、回應遺失、原憑據重送、待確認、停用成員及指紋衝突。重用 `specs/truth/features/backend/expenses/共享支出寫入.feature`、`specs/truth/features/backend/expenses/shared-expenses-and-personal-compatibility.feature` 檢查原 HTTP 行為及收據。

- [X] T124 [BDD-GREEN] 讓支出準備、提交、查證及既有支出回歸全綠。Dependencies：T123。
- [X] T125 [BDD-REFACTOR] 共用支出輸入、交易及操作收據路徑，重跑 Test Scope。Dependencies：T124。

## Phase 4C: ADD Feature File - backend/mcp/本人應付與授權邊界.feature

**Goal**：同一帳務快照查本人最新原幣應付，拒絕當下失權及無效 token。

**Shared Must Read**：`specs/truth/features/backend/mcp/本人應付與授權邊界.feature`、`specs/truth/features/backend/mcp/dsl.md` 的本人應付／授權列、`truth-delta.md` 對應 ADD。`plan.md` MCP／OAuth／資料介面、`specs/truth/contracts/groups/mcp.yaml` 的 get_my_payables 及 401／403、`specs/truth/contracts/components/security.yaml` 的 McpOAuth、`specs/truth/contracts/groups/settlement.yaml`、`specs/truth/data/data-model.dbml` 的本人應付投影。畫面比對不適用。

**Boundary**：沿用結算服務當前模式，以同一 read-only 快照解析本人及付款安排。精確保留原幣別，區分尚未連結與已連結零筆。授權、scope 與現行旅行權限失效時拒絕查詢與寫入且不洩漏資料。

**Test Scope**：API「本人應付與授權邊界」全 15 個展開案例（含原幣及帳號隔離、無效 bearer、scope、撤銷及共享權變更）。重用 `specs/truth/features/backend/settlement/currency-balances-and-payment-simplification.feature` 與 `specs/truth/features/backend/sharing/同行者認領與個人帳務.feature`。

- [X] T126 [BDD-GREEN] 讓本人應付與授權 Test Scope 全綠。Dependencies：T123、T125。
- [X] T127 [BDD-REFACTOR] 整理帳號身分及同快照讀取入口，驗回歸。Dependencies：T126。

## Phase 4D: ADD Feature File - backend/mcp-connections/授權預覽與決定.feature

**Goal**：既有 Google 帳號完成一次明確選擇。從可驗證的流程回呼並完成獨立 MCP 授權。

**Shared Must Read**：`specs/truth/features/backend/mcp-connections/授權預覽與決定.feature`、`specs/truth/features/backend/mcp-connections/dsl.md` 的預覽與決定列、`truth-delta.md` 對應 ADD。`plan.md` OAuth 介面、`research.md` 決策 2，`specs/truth/contracts/groups/mcp-connections.yaml` 的 GET／POST consent、`specs/truth/contracts/groups/mcp.yaml` 的 OAuth 邊界、`specs/truth/contracts/components/schemas/mcp-connections.yaml`、`specs/truth/data/data-model.dbml` 的 Provider 生命週期。畫面比對由 4F 負責。

**Boundary**：於既有 Fastify／Better Auth 接通受保護資源及授權 metadata、Provider code＋PKCE、兌換與 refresh。把鎖定版本生成的 schema 與實際 FK／索引及授權代次需求逐項核對，依現有 Drizzle migration 流程落地並驗新建及既有資料升級。保留原 Google session 與 Origin 保護，對 token form encoding 保真。瀏覽器只帶不透明原 requestId，驗歸屬、原 client／redirect／scope／resource 與一次性決定。回呼由 Provider 產生，首次 token 交換才生效。錯誤留在旅帳，避免在日誌或 referrer 揭露憑據。

**Test Scope**：API「授權預覽與決定」全 11 個展開案例。驗跨帳號／瀏覽器、同意／拒絕、失效與 Origin。既有 `specs/truth/features/backend/account/accounts-and-access.feature` 回歸 Google／Web session，沿用正式 migrations 及隔離測試站的 OAuth 往返。真 Claude 互通由 T137 驗。

- [X] T128 [BDD-GREEN] 整合 Provider 與同意 API，讓 Test Scope 全綠。Dependencies：T121、T002。可與 A 類產品工作依資源排程。
- [X] T129 [BDD-REFACTOR] 整理 auth 路由、表單與 OAuth forwarding，重跑 Test Scope 與 migration 升級自查。Dependencies：T128。

## Phase 4E: ADD Feature File - backend/mcp-connections/查詢與撤銷本人連線.feature

**Goal**：本人查目前連線與原連線狀態，撤銷後斷開該次授權。

**Shared Must Read**：`specs/truth/features/backend/mcp-connections/查詢與撤銷本人連線.feature`、`specs/truth/features/backend/mcp-connections/dsl.md` 的連線查詢與撤銷列、`truth-delta.md` 對應 ADD。`plan.md` OAuth／連線介面、`specs/truth/contracts/groups/mcp-connections.yaml` 的 list／get／delete、`specs/truth/contracts/components/schemas/mcp-connections.yaml` 狀態模型、`specs/truth/data/data-model.dbml` 的授權代次持久化。畫面比對由 4G 負責。

**Boundary**：只列本人可用連線，依原 ID 查 active／revoked／expired。撤銷同源且可安全重送，原 access／refresh／未兌現 code 皆失效，不能由並行交換或刷新恢復。新授權新 ID，舊撤銷無法影響新連線及帳務。

**Test Scope**：API「查詢與撤銷本人連線」全 11 個展開案例，含各原狀態、隔離、指定撤銷、原 ID 重送及新舊代次。再跑 4C 的失效 bearer／共享權案例。依 T137 的受控重疊 smoke 補證 Provider 競態。

- [X] T130 [BDD-GREEN] 實作清單、查證及撤銷，讓 Test Scope 全綠。Dependencies：T127、T129。
- [X] T131 [BDD-REFACTOR] 整理 grant 狀態、連線代次及撤銷一致性，重跑 4D／4E 的授權回歸。Dependencies：T130。

## Phase 4F: ADD Feature File - frontend/mcp-connections/登入與授權Claude.feature

**Goal**：從 Claude 發起請求，未登入先經既有 Google，返回原請求確認本人與權限，完成同意或拒絕。

**Shared Must Read**：`specs/truth/features/frontend/mcp-connections/登入與授權Claude.feature`、`specs/truth/features/frontend/mcp-connections/dsl.md` 的同意／拒絕與重試列、`truth-delta.md` 對應 ADD。`plan.md` 旅帳同意介面的 C 類、`ui/ui-plan.md` 同意／登入與焦點契約、核准設計的 `mHUn9`／`V4EiIA` 與預覽、固定基準的 `login/language/mobile`（`pqjS7`）、`specs/truth/contracts/groups/mcp-connections.yaml` 的 consent，及 `.agents/skills/web-accessibility/SKILL.md`。

**受影響畫面與完成證據**：以 `/connections/consent?requestId=...` 直達與登入返回，接入 `apps/web/src/app/App.tsx`、既有登入、i18n 及 Fastify 正式 SPA 導航。手機 `mHUn9` 為第一個代表畫面，另對照桌機 `V4EiIA`。在 `validation.md` 留同資料、同尺寸畫面、帳號及權限位置、同意主操作與拒絕、鍵盤及觸控、暫時／失效狀態和差異。先完成手機自查，再進 4G。

**Boundary**：只開可信原請求、用同源原生表單返回 Provider 回呼，忙碌防重送。請求失效時不留可操作的同意。錯誤與重試有可辨識狀態。外部接收器僅核對旅帳離開點。

**Test Scope**：手機 Chromium「登入與授權Claude」全 6 個展開案例。手機 WebKit 選「未登入的旅伴完成 Google 登入」與「本人在有效授權頁同意」重驗導航／表單。既有 `specs/truth/features/frontend/auth/google-login-and-account-isolation.feature` 走 Chromium 回歸。T139 驗人工桌機長內容及 VoiceOver，T138 驗真 Google 往返。

- [X] T132 [BDD-GREEN] 讓同意 Test Scope 全綠，完成 `mHUn9` 代表畫面自查。記錄焦點進標題、Tab／Shift+Tab 順序、Enter／Space、失效標題回焦、觸控點按及焦點可見／未被遮蔽。Dependencies：T129、T121。
- [X] T133 [BDD-REFACTOR] 整理同意頁、登入返回及狀態呈現，共用既有控制，複查兩個同意畫面與 Test Scope。Dependencies：T132。

## Phase 4G: ADD Feature File - frontend/mcp-connections/管理與撤銷Claude連線.feature

**Goal**：在全站設定管理本人連線，確認、取消、撤銷及查證都依原 ID。

**Shared Must Read**：`specs/truth/features/frontend/mcp-connections/管理與撤銷Claude連線.feature`、`specs/truth/features/frontend/mcp-connections/dsl.md` 的管理與撤銷列、`truth-delta.md` 對應 ADD。`plan.md` 旅帳連線管理的 C 類、`ui/ui-plan.md` 設定／管理／撤銷及焦點規則、核准設計的 `MpPoS`／`vw1zs`、`pNAr2`／`vRcnB`、`D5SJH`／`yE7aC` 與預覽、固定基準的 App settings `yBZx4`／`w1GD3L`。`specs/truth/contracts/groups/mcp-connections.yaml` 的 list／get／delete，及 `.agents/skills/web-accessibility/SKILL.md`。

**受影響畫面與完成證據**：AppShell 的全站設定在語系與登出之間新增入口。管理頁用實際 Web 路由連回設定並回焦，範圍含載入、空清單、錯誤、Claude 讀寫權限及撤銷結果。按已確認的畫面使用既有 `FormDialog` 與 Button 變體，正向、錯誤及待確認都從原連線實況取值。在 `validation.md` 留手機設定／管理／撤銷共三組比對及桌機代表 smoke，記使用路由、裝置、資料、畫面 ID、預期／實際／差異與處置。

**Boundary**：當前帳號的最新狀態決定 UI。初始焦點為 outline「保留連線」，Escape 或取消後回原入口。撤銷待確認先查原 ID，安全處理 active、revoked、expired、無回應。避免自動重送或以新連線 ID 替代。既有設定導航、分隔及關閉交互沿用共用元件。

**Test Scope**：手機 Chromium「管理與撤銷Claude連線」全 12 個展開案例。手機 WebKit 執行「保留連線按鈕或 Escape」的 Escape 例。桌機 Chromium 選「由設定入口查看已連接的 Claude」及「已連線的旅伴打開確認視窗」。重用設定焦點 support 及 `specs/truth/features/frontend/sharing/共享邀請與旅帳協作.feature` 核對共用確認流程。

- [X] T134 [BDD-GREEN] 讓管理 Test Scope 全綠。完成 `D5SJH` 的觸控與鍵盤代表自查，核對留在 dialog 的 Tab 雙向、Escape、取消回焦、忙碌及結果聚焦。Dependencies：T131、T133。
- [X] T135 [BDD-REFACTOR] 整理 AppShell 入口與管理狀態，重跑 Test Scope 並核對設定頁、管理頁及 dialog 對照證據。Dependencies：T134。

## Phase 5: 工程交付與整合驗證

- [X] T136 [REGRESSION] 取得待驗版本的產品整合證據。
  - Dependencies：T127、T131、T133、T135。依 [驗收追溯](dsl-refine-review.md) 跑兩個介面拓樸稽核、`pnpm typecheck`、`pnpm lint`、`pnpm build`、`pnpm test:unit`、後端 `pnpm test:api --workers=1` 全回歸、Web `pnpm test:web --project=chromium --workers=1` 主回歸（含新旅程手機 context），另執行 4F／4G 選定的 WebKit、桌機及共用焦點回歸。以 `pnpm test:deployment --workers=1 runtime.spec.ts` 重用正式建置啟動、升級既有 DB 與 SPA 深連結的驗證入口。若既有案例未查新路由，補同意及管理直達與 OAuth／API 回應未被 SPA 吞掉的斷言。若 CI 有既定更廣範圍，照常保留。保存實際案例、環境、版本、命令、通過／失敗／跳過與 log。
- [X] T137 驗證實際 Claude Free 與 OAuth Provider 互通。
  - Dependencies：T127、T131、T133。依 `research.md` 決策 1–2 與互通風險，在可丟棄的 HTTPS 測試站優先試 CIMD，若目標帳號不支援則驗受限制的 DCR。以真實 Free 網頁連上、列出六工具並實際呼叫可讀工具。記實際版本與 metadata、redirect、resource、PKCE、form-urlencoded 兌換及刷新。可控重疊驗撤銷與 refresh／未兌現 code 交換，確認舊授權不復活、其他帳號仍可用。使用權限不足時由測試帳號持有人執行登入步驟。失敗保存證據並回到 014 範圍決策。
- [X] T138 整理正式建置驗收包並量測 Railway 冷暖請求。
  - Dependencies：T136、T137。依 `spec.md` FR-009／NFR-001、`research.md` 決策 5 及 [原驗收追溯](dsl-refine-review.md)。在隔離待驗站，從原請求走真 Google 返回、Claude 連接→一筆測試文字支出→本人應付→撤銷→原對話重試，核對兩個角色與帳務。記完整版本、入口、測試資料、工具與畫面證據。於 Railway 隔離環境分別記休眠後第一個及下一個有效請求的時間與結果，另保留回應遺失後同一操作只入帳一筆的證據。帳本用假收據及測試資料。把 Claude／iPhone 與 UI 的操作、預期、實際及未驗項目分開列在 `validation.md`。該檔與對應 trace／截圖供 T139、T140 使用。

## Phase 6: 集中人工驗收

- [X] T139 [USER-CONFIRM] 使用者驗收旅帳 Web 授權與連線管理。
  - 前置：T138 的同版驗收包。來源：`ui/ui-plan.md` 八個 frame、`spec.md` FR-009、Rule 4／5。使用者確認桌機完整布局、窄版與長內容、視覺及 VoiceOver，驗收登入返回、管理、撤銷／回焦及錯誤。保存明確確認的產品版本、通過範圍、未驗項目、差異和原回覆。通過解鎖 T141。
- [X] T140 [USER-CONFIRM] 使用者驗收 Claude Free＋iPhone 的記帳與查結算。
  - 前置：T138、可用的 Free 測試帳號與 iPhone。來源：`spec.md` FR-001–009、NFR-001、SC-001–003 及 [15 個驗收情境](dsl-refine-review.md#原驗收追溯)。按表取得純文字、清楚／歧義／內含指示照片、取消、原生核准（如出現）、待確認／原操作查證、同名旅行、本人應付與撤權結果。記 Claude 方案、iOS／App、產品版本、對話觀察、寫入前後筆數及份額。未能觸發的核准或故障注入分支標明待驗，依實際證據回研究確認。必要結果及使用者確認齊備始可關閉整體 014。T141 依 Web 驗收可獨立進行。

## Phase 7: UI design quality gate

- [X] T141 subagent review (ui quality gate)
  - Dependencies：T133、T135、T136、T139。固定未參與受審 UI 的審查者讀 `ui/ui-plan.md`、固定基準 Pen／預覽、核准原回覆、待驗產品版本、`validation.md` 新畫面對照、鍵盤與觸控、使用者桌機及無障礙確認。核對八個 frame、共享管理入口與 dialog、一致性、關鍵狀態及未決差異。以逐項收斂的證據通過，問題由原實作者修正及再驗。

## Phase 8: 驗收後基準回填

- [X] T142 回填完成產品驗收的共用基準。
  - Dependencies：T136、T139、T141。以同版的產品驗收證據、自查、固定起點與最新共用基準比較。只整合 `specs/ui-baseline/split-ledger.pen` 內已驗收的設定入口、同意頁、管理頁及撤銷確認（手機／桌機）、對應預覽與 `specs/ui-baseline/README.md` 的產品 commit、涵蓋範圍、差異及更新紀錄。保留其他 plan 已驗收項目，同範圍衝突回相應 owner。輸出可追溯的更新 diff 和比對。
- [X] T143 subagent review (baseline backfill)
  - Dependencies：T142。由未參與回填的審查者核對版本、已驗收範圍、最新基準整合、同版預覽及 README 索引，差異收斂後保存審查證據。關閉 014 另須 T140 的真機驗收完成。
