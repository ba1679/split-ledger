# Truth Delta：014-claude-trip-ledger

**Plan Package**：`specs/plans/014-claude-trip-ledger`
**Truth Root**：`specs/truth`

## /technical-research

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/techstack.md` -> `遠端聊天連接器 / 遠端 MCP 入口` | 選定 Fastify 內的官方 TypeScript SDK v2 與 Streamable HTTP。 | 支援 Claude 遠端呼叫及既有部署。 |
| ADD | `specs/truth/techstack.md` -> `遠端聊天連接器 / 使用者授權` | 選定既有 Better Auth 帳號及獨立的 OAuth MCP 授權。 | 讓各使用者以本人權限存取且可撤銷連線。 |
| ADD | `specs/truth/techstack.md` -> `遠端聊天連接器 / 聊天輸入與帳務操作` | 選定 Claude 照片辨識、結構化輸入及共用帳務服務。 | 保護帳務精度、縮小資料交換並延續結果查證。 |
| ADD | `specs/truth/techstack.md` -> `測試與驗證 / 遠端 MCP 驗證` | 承接既有後端 BDD 與隔離 PostgreSQL，加入 Claude Free＋iPhone 真機驗收。 | 分別驗證帳本權威結果與外部客戶端實際能力。 |

## /api-plan

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/contracts/openapi.yaml` -> `/mcp`、`McpOAuth`、工具 schema | 登錄遠端 MCP 契約與專用 bearer 授權。 | Claude 讀寫以獨立入口驗證。 |
| ADD | `specs/truth/contracts/groups/mcp.yaml` -> `x-mcp-tools` | 定義旅行／成員查詢、支出準備／提交／查證及本人應付，附上工具權限及結果查證規則。 | 滿足 014 的帳務流程及撤權要求。 |
| ADD | `specs/truth/contracts/components/schemas/mcp.yaml` -> `工具輸入與結果` | 定義旅行辨識、本人身分、操作憑據、結算精確金額與結果狀態。 | 支援同名旅行追問、重試及本人應付。 |
| ADD | `specs/truth/contracts/components/security.yaml` -> `McpOAuth` | 定義資源綁定、scope、撤銷及上游 OAuth 規格責任。 | 自訂連接器綁定各使用者的旅帳帳號。 |
| ADD | `specs/truth/contracts/groups/mcp-connections.yaml` -> `getMcpConsent`、`decideMcpConsent` | 定義 Google 登入返回的原授權請求、權限預覽、同意或拒絕、失效與 OAuth 回呼。 | 承接已確認的 Web 授權頁，決定只能生效一次。 |
| ADD | `specs/truth/contracts/groups/mcp-connections.yaml` -> `listMcpConnections`、`getMcpConnection`、`revokeMcpConnection` | 定義本人連線管理及指定連線撤銷。依原識別查證或重送，重新授權使用新識別。 | 支援逾時查證，避免舊操作撤銷新連線。 |
| ADD | `specs/truth/contracts/components/schemas/mcp-connections.yaml`、`components/parameters.yaml` -> `Web 授權與連線資料` | 定義授權參照、同意決定、權限、連線識別與狀態、可公開的錯誤碼。 | 支援已確認的設定與授權流程及後續 DSL。 |

## /data-plan

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/data/data-model.dbml` -> `MCP 授權持久化` | 定義 Provider 資料責任、既有帳號與資源綁定、token 有效性及撤銷後的授權代次隔離。實體 schema 依相容版本生成。 | 支援個人授權、刷新與撤銷。 |
| ADD | `specs/truth/data/data-model.dbml` -> `MCP 入帳及操作查證` | 規範新增入口的操作憑據、現有交易與收據的共用方式，以及目前授權範圍。 | 同一筆操作可查證及去重，沿用帳務歷史。 |
| ADD | `specs/truth/data/data-model.dbml` -> `MCP 本人應付投影` | 從授權下的同一帳務快照解析本人，按原幣別取得付款安排。 | 區分尚未連結與無應付金額。 |

## /dsl-refine

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/features/backend/mcp/旅行與成員查詢.feature`、`dsl.md` -> 旅行辨識、可用成員與本人識別 | 驗目前可見旅行、同名日期及穩定識別、停用與未連結身分。 | 支援 Claude 查詢與釐清。 |
| ADD | `specs/truth/features/backend/mcp/支出準備提交與查證.feature`、`dsl.md` -> 準備、提交、原操作查證 | 以有效成員與精確金額入帳，準備無帳務寫入，查證或重送不重複寫入。 | 承接單筆支出、核准前保護及逾時復原。 |
| ADD | `specs/truth/features/backend/mcp/本人應付與授權邊界.feature`、`dsl.md` -> 本人應付、舊授權、scope 與共享權 | 查最新原幣付款安排，區分未連結與零應付；驗授權、scope 和共享失權。 | 確保本人結果及當下帳務資料權限。 |
| ADD | `specs/truth/features/backend/mcp-connections/授權預覽與決定.feature`、`dsl.md` -> 預覽、一次同意與拒絕 | 驗原帳號、瀏覽器、Origin，及原回呼、決定失效和憑據生效時機。 | 保護個人 Claude 授權的 Web 邊界。 |
| ADD | `specs/truth/features/backend/mcp-connections/查詢與撤銷本人連線.feature`、`dsl.md` -> 本人連線清單、查證、撤銷與重送 | 驗本人隔離、終止憑據、舊識別重送和原帳務保留。 | 支援可查證且可重試的原連線撤銷。 |
| ADD | `specs/truth/features/frontend/mcp-connections/登入與授權Claude.feature`、`dsl.md` -> 登入延續、同意、拒絕與失效 | 驗回到原請求、本人與範圍、同源表單、可信外部返回、失效及暫時錯誤。 | 承接已確認的旅帳授權流程。 |
| ADD | `specs/truth/features/frontend/mcp-connections/管理與撤銷Claude連線.feature`、`dsl.md` -> 設定入口、管理狀態、撤銷對話框與結果 | 驗最新狀態、預設焦點與回焦、拒絕及待確認、依原識別查證。 | 承接已確認的連線管理與撤銷體驗。 |
