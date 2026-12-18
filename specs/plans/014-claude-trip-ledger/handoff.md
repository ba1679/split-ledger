# 014 Claude 記帳與結算交接

2026-12-18，`specs/plans/014-claude-trip-ledger`。T001–T143 已完成，已分批提交，未部署至正式環境。詳細命令、結果與待驗項目見 [驗證紀錄](validation.md)。

## 驗收時工作樹（提交前）

- 分支 `codex/mobile-settlement-flow`，HEAD `c268525904367c79e5b6286c85cdf2f679a059fc`，本機上游追蹤多一筆 b75808d。尚未提交。已修改 API package、pnpm-lock、API/Web tests/support/fixtures、roadmap、truth 的 OpenAPI、parameters、security、DBML 和 techstack。
- 未追蹤項目有本計畫資料夾、兩組 MCP contracts groups 和 schemas、三組 feature 與 DSL、API modules/mcp、mcp-connections 依賴型別、Web features/mcp-connections 型別。API tests/steps/{mcp,mcp-connections}、Web tests/steps/mcp-connections 及測試 support 新增 claude、mcp、mcp-{grants,ledger,lunch,setup.spec,tools,trips}、oauth-environment 和 Web mcp-connections。
- 本輪另改 API src/app.ts、modules/expenses/{index,write-scope}.ts 與套件、lockfile。新增 drizzle/0010_mcp_oauth.sql、src/db/oauth-schema.ts、modules/mcp/{index,expenses,tools}.ts、modules/mcp-connections/{index,provider,grants}.ts、tests/support/mcp-lifecycle.spec.ts。六個工具及五項 Web API 已在本機通過後端案例，支出使用既有交易與收據。當時未提交或部署。

## 續跑

- 核對工作樹、Git 與證據，使用 nvm Node 24.22.2、pnpm 11.25.0、Playwright 1.64.1，需要重跑服務測試才恢復隔離 PostgreSQL 18.3 test-db（54330）。進度見 [任務](tasks.md)。
- [staging 實測](validation.md#2026-12-18-整合與-staging) 已部署 286b5bd8，來源為本工作樹產品檔。Railway CLI 的預設環境是 production，對 staging 操作時明列測試專案、環境及服務識別碼。未修改 production。不得在紀錄留憑據或完整授權網址。
- Claude 網頁與真 Google 登入後唯讀查詢成功。使用者已自行驗證桌機新增、核准、應付、Claude 端中斷和旅帳端撤銷（DELETE 200）。目前已撤銷，未重連。勿重送記帳。T139、T140 已獲使用者核准，個別未驗證項目見 [集中驗收](acceptance-review.md)。
- [UI 交接](ui/ui-plan.md) 的 014-ui-v2 八畫面已由使用者「設計 ok，請建議下一步」確認。未選 prototype。八畫面已完成實作自查、使用者驗收、獨立複核和 [v0.9 基準回填](../../ui-baseline/README.md)。

## 審查與環境

- 主代理 01a26331-b8f2-71d2-9f72-2644c95980e0。T121 由 reviewer 01a28339-f100-7710-805c-db46e10f9f86 複核通過，已關閉。後端單代理。本輪 .cache/014/131.log 162/162、131support.log 5/5、API 建置皆通過。types131.log 仍有 4 處既有 Web 型別錯誤。
- low-memory-16gb，18 GiB，依使用者要求繼續，單重型工作、單 worker。前次交接 swap 16350.56 MiB、766 程序。收尾 vm_stat free 5484 頁（16 KiB），swap 17329.50 MiB、721 程序。啟動 Docker 和 test-db 的 63504、API 及檢查 session 19802、89865、38184、68028、13380、87369、73524、73239、56053、79040、88713、48703（最終 API PID 93878）、61941、37924 均已退出。確認隔離 worker DB 已移除且只有本輪容器，停止 test-db 及 Docker Desktop（12862）。無待收尾命令，OS 回收狀態未知。

- T132 同一主代理單 worker。新增 Consent、messages、consent.css，修改 App、Login、session、Fastify SPA、授權步驟與回呼觀察，畫面見 ui/evidence。Chromium 9、Linux WebKit 2、補充操作 4 案全綠。T132 當時未提交、未部署。
- T132 收尾 session 61311（測試型別既有四錯）、9611、71706、17790 均已退出。已確認隔離 worker DB 清空，停止 ledger-014-webkit、test-db 與本輪啟動的 Docker Desktop。free 20745 頁，swap 16326.12 MiB，755 程序。無待收尾命令。

- T133–136 同主代理、單 worker，未建立新 reviewer。新增 AppShell 入口、Connections、固定 Claude CIMD 驗證、部署測試及競態測試，更新 roadmap、.env.example 與 Web 測試。工作樹未提交。T132 的四個測試型別錯誤已排除。完整回歸及手動驗收界線見 validation.md。
- 本輪 43973、9573、57482、49730、11551、31290、8353、46109、96623、88160、48029、14981、88913、48673、22579、90783 均結束。已確認 worker DB 全部移除，關閉本輪 WebKit 容器、test-db 與 Docker Desktop。free 5351 頁，swap 18850.25 MiB，774 程序。staging 保留已部署版本，無本機待回收測試命令。

## 第二輪驗收更新

2026-12-18 台北時間 09:59:02 重新建立 Claude Free 連線，沿用 286b5bd8。使用者自行操作，iOS 網頁冷暖查詢及原生 App 文字、應付、A/B/C 三張收據情境均符合預期。記錄在 [第二輪實機驗收](validation.md#2026-12-18-第二輪實機驗收)。10:15 有一次 500，時間與 Postgres 重啟重疊，未確認原因。11:02 自動刷新成功，11:04 旅帳撤銷後，原對話要求重連且筆數未變。使用者回報便當核對通過，未逐項提供實際份額。勿重送或自動重新連結。見 [集中驗收](acceptance-review.md)。

本輪同主代理 01a26331-b8f2-71d2-9f72-2644c95980e0，49654、16502、90828、41074 已結束。worker DB 已移除，Docker Desktop 已關閉。free 2430 頁（16384 B），swap 26026.38 MiB，800 程序。

## 交付

2026-12-18 使用者回覆「我全部審查通過了，請你繼續 T141 ~ 143」。T141 與 T143 由兩名獨立審查者通過，均已關閉。T142 回填 v0.8（整合 main 後調整為 v0.9），Pen CLI 額度不足，保留核准的 2× 預覽，已比對檔案結構及雜湊，未重新渲染。T136 完整回歸與 T138 補測後產品指紋未變。收尾檢查 free 41396 頁、swap 24359.50 MiB、804 程序。未啟動測試服務。已依使用者要求開分支 codex/014-claude-trip-ledger，產品提交 3138bc9 已列入索引。整合 main 4375427 與後續 UI 修正 ddd24ba 見 [PR 補驗](validation.md#pr-整合與-ui-補驗)。
