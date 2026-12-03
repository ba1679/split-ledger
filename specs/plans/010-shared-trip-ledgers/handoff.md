# Plan 010｜實作交接

- **分支與基礎** `010-shared-trip-ledgers` 自 `main` 的 `b916047c2e7311b2bcfd2ebd79fefc67ddd6f7a4` 建立。規格、設計、介面 truth 與任務清單見 `8f4b842190d86098a1c8dc75d331bc798607968f`。本次測試實作與 T001–T042 回寫放在同分支的下一筆 commit。續跑前用 `git status --short --branch` 核對目前版本及工作樹。
- **進度** T001–T042 已逐筆核對並回寫 [tasks.md](tasks.md)。目前停在 Phase 3A 的下一筆 T043，尚未修改 T043，後端測試層獨立審查 T130 尚未開始。正式 migration、API 產品功能及 Web 改動未解鎖。
- **驗證** Node 24.22.2、pnpm 11.25.0。API 初始 typecheck、既有 API fixture smoke、Chromium 手機表單 smoke 均通過。新增步驟按原 feature 片段透過 playwright-bdd 生成，使用真測試 PostgreSQL、原 Fastify 與兩個可獨立登入的 Google 模擬帳號。舊產品未提供共享 migration 或路由時，保存對應產品 RED。有需要時另以可用的隔離前態驗證目標 HTTP 或 Then，這些證據不等於共享產品驗收。T005–T042 的聚焦記錄依 task 引用存於 `checks/T*.log`。全量後端 bddgen、案例執行、獨立審查及相依前端矩陣待跑。
- **執行工具** `apps/api/test-results/plan010-control/` 保存本機忽略的 slice config、暫存 Given 與驗證腳本。從 repo 根目錄指定 `PLAN010_FEATURE='specs/truth/features/backend/account/旅行共享存取隔離.feature'`，執行 `bash apps/api/test-results/plan010-control/split-ledger-plan010-verify.sh T043 '<原 feature 句型>' '<預期 RED 關鍵字>'`。每次比對來源 DSL、保存證據、回寫一筆後再走下一筆。正式 config 保留 `fail-on-gen`。本輪只用現有 fixture teardown，測試 runner 均已退出。Docker 和 port 54330 的測試 DB 是開始前已存在的服務。
- **資源停點** 主代理單人執行，18 GiB 實體記憶體，runner 一次一個 worker，未另啟 reviewer 或常駐服務。已檢查可歸屬的測試 API／runner 程序退出，工具環境的系統層回收未另行認定。macOS 在 T042 收尾後重測記憶體壓力仍為警告（`kern.memorystatus_vm_pressure_level=2`，swap 約 22 GiB）。警告下保留所有未完成工作。續跑入口先重測資源，恢復時按低記憶體預算逐筆執行。
- **UI 與交付** 目前為 API 測試層，無 C 類設計工作。B 類以原表單及既有摘要／分析取數為限。C 類手改 d5 及已確認的配色依 [UI 交接](ui/ui-plan.md)，其餘確認看 T167。共享成員分類選項待定。最終驗收及基準回填待對應範圍完成。
