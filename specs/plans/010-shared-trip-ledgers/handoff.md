# Plan 010｜實作交接

## PR 收尾

- T001–T226 的原勾選與歷史證據均保留。使用者已確認 FR-007／FR-011 自動連回的手動驗收。收尾版本與測試證據見 [PR 收尾驗證](validation.md#pr-收尾驗證)。
- 以 `codex/010-shared-trip-ledgers-pr` 的獨立 worktree 整合 `origin/main`（`b561d79`）。PR 驗證使用專用測試資料庫。人工驗收時的 `5173`／`3002` 由原 Plan 010 worktree 提供。
- 最終回歸 1,313 例通過，涵蓋 API、兩個瀏覽器、部署、單元與冒煙測試。工作區工程檢查通過，獨立複審無阻擋事項。遷移測試型別修正後重跑 2/2；獨立測試型別檢查仍有 4 項既有診斷。PR 專用資料庫已停止。

## T226 歷史交接

- **T001–T224 已完成並回寫**。T147 46/46。d5 取得使用者核准，分類決策為「這趟旅行已使用的分類」。共享管理、邀請登入返回與接受／撤回、認領、移除／退出、支出分類與版本衝突已實作。 [T147 結果](checks/T147-green.log) · [d5 確認](ui/ui-plan.md)
- **最終回歸**。API 495/495、後端支援 403/403、單元 39/39。既有 Chromium 299/299（原六項失敗完成修正與補跑）、WebKit 24/24 加手機圖表觸控四次通過。B／C 類 Chromium 17/17、代表 WebKit 3/3、桌機 3/3，兩語系共 64 張產品及比較圖。工程檢查與獨立複查完成，無未結事項。 [驗證紀錄](validation.md)
- **版本與資源**。分支 `010-shared-trip-ledgers`，HEAD `7717407` 加未提交工作樹。16 GiB 模式、單一 worker，所有測試程序已退出。隔離測試 DB 只剩基礎資料庫，容器已停止，PID 0，port 54330 無監聽。 [產品版本清單](checks/T224-product-manifest.txt)
- **T225 已驗收，T226 已完成**。2026-12-05 使用者以受邀帳號實測部分付款、付清、刪除後返回總覽及 TWD 摘要，並明確確認 T225 通過。baseline-v0.6 回填同版 92 個可編輯畫面及 6 個共用元件，獨立複查通過。T001–T226 全數回寫，工作樹待提交。測試站和原測試資料庫維持可用。 [驗收紀錄](validation.md#t225-產品實機驗收入口) · [基準回填](validation.md#t226-ui-基準回填)

## T130 歷史交接

- **版本與工作樹** `010-shared-trip-ledgers`，HEAD `7717407`，入口工作樹乾淨。遠端三筆 plan commits 與本機等價，本機另有一筆 PR 樣板 commit，`git range-diff b916047...HEAD b916047...@{upstream}` 已核對。本輪工作樹有 `tasks.md`、本交接與 API StepDef／fixture／oracle 修改。未追蹤的程式檔為 `apps/api/tests/steps/sharing/{member-claims,share-lifecycle}.ts`、`apps/api/tests/steps/expenses/shared-expense-writes.ts`。各受影響 API 程式路徑及執行時 SHA-256 見 [T130-source.txt](checks/T130-source.txt)，最後一列補記驗後純空行的雜湊。
- **驗證** Node 24.22.2、pnpm 11.25.0、PostgreSQL 18.3。正式 API bddgen／`--list` 產生 36 檔、489 例。複審修正後以單一 worker 跑 14 檔、264 例，162 通過、102 為預期 RED：98 例缺 `trip_invitations`、1 例邀請建立缺路由、3 例 active 旅行缺 `access`。支援測試 25/25，修改 API 測試檔的 ESLint 和 `git diff --check` 通過。全測試 TypeScript 檢查仍回報 4 個未修改的 Web 測試錯誤，分布於 fixture 選項、測試資料的 `name` 欄位與兩處 `ImportMeta.glob`。T043–T128 聚焦證據、T129 的 7 例及正式重跑命令見 [checks](checks/)。
- **獨立複審** `/root/backend_review` 未參與修改或執行 runner。已修新舊 schema 的建立者 fixture、六個 PATCH 版本 oracle、共享關係時間與認領 enum、垃圾桶認領目標，以及拒絕邀請未寫成功收據的斷言。複審無未解決 findings。見 [T130-review.md](checks/T130-review.md)。
- **執行入口** 正式 `apps/api/playwright.config.ts` 保留 `fail-on-gen`。正式 runner 清除了最初 `apps/api/test-results/` 下的暫存工具；本機複審 runner 留在 `apps/api/.cache/plan010-control/{review-run,review-support}.sh`。T005–T042 舊本機 logs 未隨分支保留，涉及的五份新增 feature 已用正式 config 重跑。
- **資源契約** `low-memory-16gb`，實體 16 GiB。主代理 `/root` 加一位固定 reviewer、單一重型工作、單一 runner worker。先 API，之後依 plan 跑 Chromium 和選定的 WebKit。測試 DB 為本輪恢復的 `split-ledger-test-db-1`（port 54330），已停止且容器狀態為 exited／PID 0。本輪啟動的 Docker Desktop backend（PID 8675）與各 runner session 均已退出，port 54330 無監聽。代理的 OS 工具 PID 未建立對照。
- **仍待驗證** 共享前態缺表直到 T144，未到達共享命令與產品斷言的實際執行。接續後端實作須重跑對應 Test Scope，T163 執行完整後端回歸與並發檢查。Web B 類沿現有表單、支出詳情、個人花費及分析的呈現依據；C 類手改 d5 及已確認配色依 [UI 交接](ui/ui-plan.md)。C 類 T167 其餘確認、共享分類決策、整合及人工驗收／基準回填仍依計畫處理。
