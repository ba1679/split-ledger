# 系統分析規劃：用 Claude 記帳與查結算

## 專案結構

| 位置 | 責任 |
| --- | --- |
| `specs/plans/014-claude-trip-ledger/` | [規格](spec.md)、[技術研究](research.md)、[驗收情境](features/acceptance/)、本計畫、[Truth Delta](truth-delta.md) 與後續 `ui/`、`tasks.md` |
| `specs/truth/` | `contracts/` 由 `/api-plan` 維護，`data/` 由 `/data-plan` 維護，各 owner 將變更回填本計畫的 `truth-delta.md` |
| `apps/api/src/` | 既有 Fastify 服務承載 MCP 與 OAuth。支出、旅行權限、操作收據及結算沿用既有帳務服務 |
| `apps/web/src/` | 既有登入、首頁全站設定和共用元件作為同意與撤銷連線的設計脈絡 |
| `packages/shared/` | 現有精確金額與分帳運算 |

## 分析流程規劃

### 系統介面的盤點

共 **5 個介面**。Claude 是外部客戶端，Google 登入沿用既有整合。HTTP MCP 工具與 OAuth 各自具備獨立的請求、錯誤及驗證責任，因此分列。

| 介面 | 端點類型與主要責任 | 需求依據 | 負責流程 |
| --- | --- | --- | --- |
| Claude 對話與連接器 | 外部客戶端。加入遠端連接器、iPhone 輸入文字／照片、追問及原生核准，回覆入帳狀態或本人應付款 | FR-001–008、NFR-001，使用者選擇 Claude Free＋iPhone | 沿用 Claude 原生介面，由 014 真機驗證承接 |
| OAuth 與連線授權 | 後端 HTTP 授權邊界。探索、同意、交換、刷新、撤銷、帳號及資源範圍驗證。Web 操作採本人旅帳 session，MCP 工具採授予該資源的 token | FR-009，研究決策 2 | `/api-plan` |
| MCP 帳務工具 | 後端 MCP 契約。查授權旅行及成員、準備與提交單筆支出、查證原操作、查本人應付，傳遞成功、拒絕及待查證結果 | FR-001–009，研究決策 1、3、4 | `/api-plan` |
| 授權及帳務資料 | PostgreSQL 資料邊界。使用者授權、token 有效性、帳務權限與身分連結、操作查證的持有及生命週期 | FR-004、FR-007、FR-009，研究決策 2–4 | `/data-plan` |
| 旅帳同意與連線管理 | 旅帳 Web。首次登入返回與授權同意、拒絕，以及登入後撤銷本人連線的入口和結果 | FR-009，現有驗收涵蓋連線及撤銷 | `/ui-plan` |

### UI 影響分流與交接依據

固定核對版本為產品與基準 repo commit `c268525904367c79e5b6286c85cdf2f679a059fc`。新增的畫面 ID 是本次交接識別，正式路由與入口由 UI、API 負責流程對齊。

| 範圍 | 分流與理由 | 影響畫面與行為 | 固定基準或既有呈現依據 | 行為及驗證責任 |
| --- | --- | --- | --- | --- |
| Claude 對話 | **B**，沿用聊天、附件及原生核准控制，新增工具結果與追問內容 | Claude 連接器設定、iPhone 對話；驗證完整輸入、追問、查證與授權失效 | [研究中的 Claude 官方來源](research.md) 與 [Gherkin 驗收](features/acceptance/)，實機驗收記錄 App 版本、帳號方案及結果 | FR-001–009、NFR-001。用測試帳本驗證文字、收據、核准、同一筆寫入結果及本人應付 |
| 旅帳 Web 授權與撤銷 | **C**，新增旅帳同意／拒絕及帳號層級撤銷操作 | `connections/consent`、`settings/connections`、`settings/connections/revoke`。包含未登入返回、同意、拒絕、失效及撤銷結果 | 相同 commit 的 `specs/ui-baseline/split-ledger.pen`。登入 `login/language/mobile` → [同版預覽](../../ui-baseline/previews/language-login-mobile.png)。首頁全站設定 `settings/global/home/mobile`、`settings/global/home/desktop` → [手機預覽](../../ui-baseline/previews/trip-ledger-overview/mobile-app-settings.png) · [桌機預覽](../../ui-baseline/previews/trip-ledger-overview/desktop-app-settings.png)。基準已有登入與設定容器，同意及連線管理待核對與設計 | `/ui-plan` 在 390×844 與 1440×900 核對現況和新設計。依 Web 無障礙規則驗同意／拒絕、鍵盤焦點及返回、觸控和錯誤回饋 |
| MCP／資料的內部行為 | **A**，資料持久化、授權驗證及帳務運算本身是工程責任 | 重複提交、讀寫隔離、撤權與同快照 | [技術堆疊](../../truth/techstack.md)、[資料模型](../../truth/data/data-model.dbml) 與[現有 API](../../truth/contracts/openapi.yaml) | 自動驗證真 API、隔離 PostgreSQL、token 及重試。使用者可見結果已由前兩列覆蓋 |

### 分析流程的安排

#### Wave 1：協定與資料責任

- `/api-plan` 合併 OAuth 協定與 MCP 帳務工具交接。先收斂授權邊界及狀態、工具輸入與精確金額、權限失效、原操作查證及本人應付投影。保留瀏覽器授權管理的頁面操作相依部分給 Wave 2。
- `/data-plan` 分析 OAuth 授權資料與既有旅行、身分、帳務交易和收據的關係，確認撤銷、到期、刷新及重試需要哪些持久狀態。依已確認的帳號綁定及既有操作 ID 推進，套件實際 schema 和可用客戶端註冊方式由相容性驗證決定。
- Claude 客戶端屬第三方依賴。研究已列出可據此規劃的行為與測試方式。公開測試端點、Free 帳號與 iPhone 真機的連線、拍照及工具核准尚待驗證，獨立於上述契約與資料責任分析。
- 這些分析可同時使用 `spec.md` 的權限、結果語意及 `research.md` 的協定選擇。兩個 owner 分開管理 contracts 與 data，交付時核對 OAuth 撤銷和操作查證的一致性，再依序更新各自 truth-delta 表格。

#### Wave 2：旅帳授權體驗與交接

- C 類委派 `/ui-plan`。使用 Wave 1 收斂的同意資訊、登入返回、撤銷與失效狀態，核對登入及全站設定現況，交付可編輯設計、同版預覽、觸控／鍵盤行為與設計確認。以帳號層級撤銷為設計方向，入口及路由由設計交接定稿。
- UI 所需的 Web 管理請求若仍需定稿，由 `/api-plan` 接續已確認的入口、回饋和路由。此依賴只適用於 Web 同意及撤銷管理，MCP 查詢／入帳及後端授權、資料隔離可依 Wave 1 已完成的個別契約先細化。
- Claude Free＋iPhone 真機驗收待測試版可用。C 類設計需取得有效確認後，才展開依賴其畫面和互動的 `/dsl-refine`、`/tasks` 或實作。

### Planner 交接

全部 handoff 使用 `plan package = specs/plans/014-claude-trip-ledger`、`truth root = specs/truth`、`truth-delta path = specs/plans/014-claude-trip-ledger/truth-delta.md`。行為以 [spec](spec.md) 與 [驗收情境](features/acceptance/) 為準，協定與測試決策見 [research](research.md)。UI 交接承接上表固定基準、畫面 ID 和裝置尺寸。現有規格文字提到旅內同名成員，驗收採同一暱稱可指兩名成員，符合現有名稱唯一規則。

Wave 1 的六個工具與 OAuth 邊界已由 `/api-plan` 記入 [API 契約](../../truth/contracts/groups/mcp.yaml)。`/data-plan` 已記錄授權持久化責任、操作查證與本人應付投影，Provider 實體 schema 隨套件相容性驗證定稿。後端工具行為與授權邊界已交付 [MCP feature 與 DSL](../../truth/features/backend/mcp/)。OAuth Provider 實際路由、Claude 客戶端註冊方式及真機互通仍需測試。

Wave 2 的 `/ui-plan` 已交付手機與桌機的全站設定入口、同意、管理與撤銷確認設計。使用者於 2026-12-17 確認 v2 的八個畫面。[Web API 契約](../../truth/contracts/groups/mcp-connections.yaml)及授權／撤銷的前後端 feature 與 DSL 已交付，下一步由 `/tasks` 依 [DSL 驗收交接](dsl-refine-review.md) 拆解實作、自動化與真機驗收。既有登入與全站設定已用 Chromium 核對，對新畫面的觸控、鍵盤和原生登入返回則保留為實作後驗證項目。[UI 交接與預覽](ui/ui-plan.md)
