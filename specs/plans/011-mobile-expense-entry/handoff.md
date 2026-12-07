# 011 續跑交接

- Plan `specs/plans/011-mobile-expense-entry/`。本輪 `/implement` 完成 T001–T046，停在 T047 使用者產品確認。版本為 `main` @ `c990be8b8583373fdd0a62385aa7e3005d28dc3c` 加工作區未提交變更；固定 Web 建置 SHA-256 與同版證據見 [驗證紀錄](validation.md)。
- 既有未提交項目包括 011 plan package、前端 expenses 的兩份 011 Feature 與模組 DSL、前一輪 `ui-plan` skill。此次新增前端 DSL step definitions／fixture、調整相依舊測試的人員建態與路徑、實作新增支出的共用狀態、桌機快選與手機摘要及面板，並更新 tasks、證據與交接。v2 `.pen`、設計批准、契約、資料規格與現況基準保持原版。
- 固定呈現邊界與 .pen 雜湊見 [UI 設計確認](ui/ui-plan.md#設計交付與確認)。T038 由 `/root/audit_011` 獨立審查，問題已修正並複核通過。因正式 runner 的案例標題重複，只改兩個 Scenario Outline 的標題參數，例數及 Given／When／Then 保持。
- 資源契約 `low-memory-16gb`，主代理 `/root`、獨立審查 `/root/audit_011`，依序使用單一重型工作及一個 worker。Chromium／WebKit 測試及暫存擷取 runner 已退出，可重演日志在 `.cache/p011/`。本輪開始前已存在的 Playwright smoke test-server 未動。
- 為 T047 保留本機隔離預覽 Fastify PID `93034` （exec session `28287`），僅在 `127.0.0.1:43110` 監聽。預覽環境由 Docker Compose `test-db` 支援，程式入口 `.cache/p011/review-server.ts`；用 SIGTERM／SIGINT 停止預覽可關閉服務並回收其 worker database。其他工作者使用的服務依程序基線區分。
- 從 [T047 驗收包](validation.md#使用者驗收t047-待確認) 收取同版明確確認並記錄桌機視覺、實體鍵盤與 VoiceOver 狀態。T048 UI 獨立審查、T049 基準回填、T050 回填核對依序等待。尚未提交 Git。
