# 系統分析規劃：多帳號共享旅行帳本

## 專案結構

### 文件結構

```text
specs/plans/010-shared-trip-ledgers/
├── spec.md
├── research.md
├── plan.md
├── truth-delta.md
├── features/acceptance/
├── ui/                  # C 類設計及確認交付
└── tasks.md              # 後續排程產物

specs/truth/
├── techstack.md
├── contracts/            # OpenAPI 根檔、功能分組與元件
├── data/                 # DBML 與圖稿入口
└── features/             # 下游介面層驗收與 DSL
```

### 原始碼結構

```text
apps/web/src/
├── app/
├── api/
├── features/
└── i18n/
apps/api/src/
├── modules/
└── db/
packages/shared/
```

**結構決策** 沿用單一 Web／Fastify API 及 PostgreSQL 的工作區。Web 承接同源登入返回與各角色旅程，API 負責旅行級政策與帳務，資料層保存邀請、授權、認領及操作結果。Google provider 是既有第三方驗證邊界。連結由擁有者轉傳。技術決策見 [research.md](research.md)，truth owner 寫入位置見 [truth-delta.md](truth-delta.md)。

## 分析流程規劃

### 系統介面的盤點

共 4 個系統介面。

| 介面 | 端點類型 | 主要介面 | 需求依據 | 責任 |
| --- | --- | --- | --- | --- |
| 共享旅行 Web | 前端 Web | 邀請接受、角色進入帳本、認領與審核、共享管理、退出、未連結的個人帳務與存取失效 | FR-001～FR-012、NFR-002～003 | C 由 `/ui-plan`，B 由功能驗證承接 |
| Google 登入及回到邀請 | 第三方身分服務及 Web 接點 | 既有 Google OAuth、同源邀請返回、伺服端提供可驗證的目前帳號身分 | FR-002、FR-013 | 既有 Better Auth；登入返回的可見行為納入 Web C 交接，驗證來源納入 API |
| 共享與帳務契約 | 後端 HTTP API | 邀請、共享、認領、個人投影、旅行清單／縮圖／帳務讀取的授權擴充、支出建立者操作和查證 | FR-001～FR-014、NFR-003 | `/api-plan` |
| 共享與既有帳務資料 | PostgreSQL 資料端 | 邀請、共享關係、帳號對同行者、支出建立者、並行操作、撤權及旅行生命週期 | FR-002、FR-005～FR-012、FR-013、NFR-001／003 | `/data-plan` |

既有 OpenAPI 的旅行、支出、分析、同行者、還款、結算與普通縮圖多以擁有者及 active 狀態為門檻。帳號分類、垃圾桶管理及結算寫入保留原有範圍。既有 DBML 的旅行擁有者與帳務 FK，以及分帳以穩定同行者身分計算，是後續相容性依據。允許受邀帳號使用的範圍依本輪規格逐項查核。 [OpenAPI](../../truth/contracts/openapi.yaml) · [DBML](../../truth/data/data-model.dbml) · [Acceptance](features/acceptance/)

### UI 影響分流與交接依據

- **固定基準 v0.5** repo commit `a17e69d1a0c07f8083a003ce46240deb9d8e7825` 的 `specs/ui-baseline/split-ledger.pen`，產品來源 `bc887714be69aea9e2bdbffc7109313623d9e3d3`。畫面與同版預覽見 [v0.5 索引](../../ui-baseline/trip-ledger-overview-baseline.md)。
- **固定基準 v0.3** repo commit `8fc9f94134c66ffd29918014b950894b1007aa86` 的 `specs/ui-baseline/split-ledger.pen`，產品來源 `f9698f91ba5a64827fe8e6801bb48207c59502d8`。畫面與同版預覽見 [v0.3 索引](../../ui-baseline/expense-create-baseline.md)。
- **登入基準 v0.4** repo commit `c9003e9f72002da712a256cd84c9a424347daaf9` 的 `specs/ui-baseline/split-ledger.pen`，僅採仍適用的登入畫面。 [v0.4 索引](../../ui-baseline/language-selector-baseline.md)
- **現況補查** 邀請、共享與認領為新流程。同行者、結算、分析、編修／刪除缺少適用的完整可編輯基準。以 `b916047c2e7311b2bcfd2ebd79fefc67ddd6f7a4` 的產品路由、程式及既有驗收為參照，受影響的畫面現況核對留在 plan-side UI 交接。代表尺寸 390×844 與 1440×900。
- **本輪設計差異** 查閱 `specs/ui-baseline` 的 v0.5 旅行清單、帳本及 AppShell。提案只畫共享需要的入口、角色操作及狀態，並保留判讀這些變更所需的畫面上下文。「共享與邀請」入口位於擁有者的「同行者」頁。共享成員從「同行者」頁的成員名單下方退出，入口對齊區塊右緣並使用 danger 文字樣式。手機保留浮動「記一筆」與底部導覽，桌機保留側欄、頁首記帳入口及摘要格局。無既有完整畫面的新流程沿用已驗收的共用元件與版面規則。其餘範圍以固定基準的畫面或元件 ID 引用。
- **雙語確認** 依 FR-001～014／NFR-002 與 Plan 008 FR-003、FR-006，設計確認涵蓋繁中及英文的主要共同旅程、操作與回饋。使用相同的旅行及支出資料、代表裝置尺寸，以便核對文案換行、焦點、長電郵與主要操作；使用者輸入原文照原樣呈現。 [既有雙語規格](../008-bilingual-interface/spec.md)

| 範圍 | UI 分流與理由 | 畫面、路由與依據 | 來源與驗證責任 |
| --- | --- | --- | --- |
| 邀請入口、Google 登入返回、接受與結果 | C，新增導航及可見狀態 | 邀請入口與目標路由由 UI 設計；登入 `/`，v0.4 `login/language/mobile`（`pqjS7`，[預覽](../../ui-baseline/previews/language-login-mobile.png)）；`Login.tsx` 目前返回 `/trips` | FR-001～003、013、NFR-002～003；`/ui-plan`，核對正確帳號、換帳號、不可用邀請及未知結果 |
| 共享清單、管理入口、角色操作及退出 | C，改變可見入口與狀態 | `/trips`、`/trips/:tripId`；v0.5 `trips/main`、`trips/edit`、`ledger/main` 及現有桌機側欄／手機導航，使用 v0.5 索引對應的兩端預覽 | FR-003、005、010～014；`/ui-plan`，核對擁有者管理與成員退出後舊頁回應 |
| 認領、審核、未連結投影 | C，新增申請／審核及個人區塊的未連結狀態 | 現有 `/trips/:tripId/members`、`/trips/:tripId`、`/trips/:tripId/analysis`、`/trips/:tripId/settlement`；v0.5 `ledger/main`，其餘補查現況 | FR-007～009；`/ui-plan`，核對待處理、拒絕與成功回饋 |
| 支出編修資格及舊版本回饋 | C，角色影響操作入口，衝突需可見回饋 | `/trips/:tripId`、`/trips/:tripId/expenses/:expenseId`；v0.5 `ledger/expenses` 與固定產品的編修表單 | FR-005～006、NFR-003；`/ui-plan`，核對無權編修及重新讀取 |
| 新增表單原有欄位、選項與已連結的帳務呈現 | B，沿用表單及統計呈現，改變取數範圍與讀取身分；未連結時同樣透過既有欄位選擇付款人與分攤者 | `/trips/:tripId/expenses/new` 的 v0.3 `expenses/create/shared` 桌機 `XKz6N`／手機 `c01mB`，及 v0.5 `ledger/main`。分析、結算沿固定產品與現行 feature | FR-003～004、009、014；Web 行為及手機／桌機同尺寸回歸，含長名稱、金額與兩語系。若需新增控制或可見狀態，將該範圍轉 C |
| 資料回填、交易序列及資料一致性 | A，持久化與一致性保障無獨立畫面 | PostgreSQL DBML、既有分攤及交易；使用者能觀察的結果分別由上述流程驗證 | FR-005～006、008～013；資料／API 各自驗證回填及交錯操作 |

### 分析流程的安排

#### Wave 1

- 平行分析共享旅行 Web 的 C 類設計、既有 Google 登入接點的帳號與返回能力，以及共享資料建模。B 類同時定位既有畫面。Google 登入的回傳與穩定帳號依 [research.md](research.md) 決策 1。
- UI 從 C 類操作入口、角色、生效時機、同行者認領及恢復路徑收斂必要畫面。前端登入確認不改 Google 協定。設計需獲使用者確認，影響對應前端 DSL 與確認了才可定案的呈現。
- 共享資料的內部建模可從已確認 FR、DBML 與 research 決策 2、3 展開，無須等待視覺稿。資料設計應承接 API 必需的授權與結果狀態，提供 Wave 2 介面決策依據。

#### Wave 2

- 共享與帳務 API 確認既有欄位、操作與錯誤相容性，規劃旅行清單授權、私人縮圖、分類使用範圍、個人帳務投影、原有擁有者操作、共享命令及查證。邀請、認領、撤權與生命週期依 Wave 1 資料持久化決策；既有旅行級授權盤點可先分析。
- 受邀帳號判定與服務端資源權限屬已確認的業務規則，可獨立於畫面排版。只有需由 UI 決定的可見行為或新增回饋格式才依賴 C 類交接。API 與資料 owner 核對操作生效順序和投影界線後，後端 DSL 可先細化已完成的業務範圍。
- **全員編修的擴充點** 本輪依 FR-005，將支出編修與刪除權限收斂到同一處。寫入保留實際操作者、原建立者、支出識別與版本的區分，讓後續可在同交易加入變更歷程，並一併放寬編修權限。 [擴充決策](research.md#支出寫入與歷程擴充)
- **待澄清** FR-004／FR-014 尚未定義共享成員記帳時可選的分類集合。現行分類由擁有者跨旅行管理。選用這趟旅行目前使用的分類、擁有者的完整分類，或另外維護旅行級分類，會改變資料曝露、契約與介面責任。帳務明細可顯示已有分類名稱，未分類可保存。只延後依賴分類選項範圍的讀取／寫入規則、可能的資料關係及驗收。

### Planner 交接與就緒

共同輸入包括 `specs/plans/010-shared-trip-ledgers/`、`specs/truth/`、`specs/plans/010-shared-trip-ledgers/truth-delta.md`、固定產品 `b916047c2e7311b2bcfd2ebd79fefc67ddd6f7a4`、FR／NFR 與 4 份驗收檔。

| Planner | 交接重點 | 接續依賴 |
| --- | --- | --- |
| `/ui-plan` | Wave 1 的 C 範圍及上表基準 ID、預覽、現況補查；繁中與英文均涵蓋登入前後、邀請、角色導覽、認領、退出及帳務狀態。列出重用基準與版本差異 | C 類前端 DSL／tasks 等對應設計確認 |
| `/data-plan` | Wave 1 的新增資料關係及既有 DBML；沿用穩定 ID、擁有者 FK 與原幣別帳務，處理既有建立者回填、撤權／復原／purge、交錯操作 | 可先處理已確認的業務狀態；交接可供 API 定案的約束 |
| `/api-plan` | Wave 2 的共享命令及現有 API 群組，盤點讀寫權限矩陣、帳務投影、相容性及查證的存取界線 | API 讀取與授權盤點可先行；依賴的狀態與版本待 data owner 交接。C 類可見回饋依對應 UI 交接 |

後端 `/dsl-refine` 可在相應 API／data truth 完成後按範圍開始。前端 B 類可沿固定依據前進，仍須先滿足自身行為 truth。C 類和依賴它的 `/tasks` 等對應設計確認。邀請是否自動到期保留為規格中的待定細節，已確認的撤回、重新邀請、垃圾桶與永久刪除行為可先定案。

**本輪交接結果**

- 技術研究已記錄沿用的登入與測試架構、帳務與共享資料責任、交易與查證策略。
- `/data-plan` 已更新 [資料模型](../../truth/data/data-model.dbml)與圖表配置。DBML 成功轉譯為含 20 張表的 PostgreSQL SQL，實際 migration 及回填驗證留實作階段。
- `/api-plan` 已更新 [OpenAPI](../../truth/contracts/openapi.yaml)。Redocly 可解析並打包 54 個操作。分類選項及共享成員寫入時適用的分類範圍仍待產品決策。
- `/ui-plan` 的 d1 重新繪製帳本共用版面，並將手機浮動「記一筆」改放到內容卡。依使用者回饋，沿 v0.5 延伸的 d5 包含繁中與英文各 12 張手機／桌機預覽。使用者已確認從「同行者」進「共享與邀請」的方向。d5 版面待確認。 [UI 設計索引](ui/ui-plan.md)
- `/dsl-refine` 已細化後端與有固定依據的 B 類前端，可交 `/tasks`。C 類前端及分類選項的續跑範圍見 [介面規格交接](dsl-refine-review.md)。
