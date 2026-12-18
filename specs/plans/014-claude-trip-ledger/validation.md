# 014 實作驗證

- T001 Node 24.22.2 以 pnpm frozen install 成功安裝，六個 SDK exports 匯入通過，tsc -p apps/api --diagnostics exit 0，使用 413395K。
- T002 OAuth Provider 1.7.16 與 Better Auth 1.7.16 配對，getAuthTables 驗證 client、consent、access、refresh、resource schema。測試 HTTPS origin 與隨機 secret 由 oauthTestOptions 提供。隔離 PostgreSQL 54330 建庫、遷移、查詢及 dispose 通過。
- T003 pnpm test:support --workers=1 mcp-setup.spec.ts 兩例通過，JSON reporter 重驗 2/2，協商 2025-11-25，空工具清單成功。Provider metadata 與表單解析回 unsupported_grant_type 如預期。
- T004 兩個 dependencies.ts 以 strict NodeNext tsc --noEmit 通過，重用 SplittingModuleDependencies 及授權後 actor 型別。
- T005 隔離 LedgerWorld 建立 Alice、Bob 與 Alice 旅行，驗 callback 正反例與 dispose。共用 SDK client 後重跑 mcp-setup 2/2。時間案例採 fixture 設定到期時間，沿用各端既有步驟掃描路徑。
- T006 Web 同意路徑、連線 DTO 與權限文字資源型別 strict tsc 通過。此步沒有可操作 UI，觸控鍵盤自查在 4F／4G。
- T007 Web fixture 重用現有 Google 與帳號建態。手機預設、MCP_TEST_DESKTOP=1 和既有模組不受影響三項檢查通過。回呼擷取與單次延遲／遺失 helper 通過 strict tsc。
- T008 部分完成。以隔離 PostgreSQL 搭配原 feature DataTable 確認三個 UUID、同名東京旅行兩筆、指定日期與共享權限、重讀快照一致。有效授權與完整 StepDef 尚未驗證。
- 變更 TypeScript 檔案已執行 ESLint，修復空行，git diff --check 通過。
- T008 以 tsx 載入 Playwright StepDef 並執行原表格，隔離 PostgreSQL 驗三趟旅行、分享、grant 帳號／scope／時效通過。測試 issuer 只提供原始 token 紀錄，產品須於 4A 接 lookupMcpGrant 並負責驗證。
- T009 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T010 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T011 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T012 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T013 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T014 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T015 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T008–T015 用隔離設定選取「旅行與成員查詢」生成及執行 3 例。全部通過 Given 後在 POST /mcp 回產品 404，未出現 undefined step。測試期間 4A 尚未實作。
- T016 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T017 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T018 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T019 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T020 以 playwright-bdd 載入實際 StepDef，匹配 3 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T021 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T022 以 playwright-bdd 載入實際 StepDef，匹配 3 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T023 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T024 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T025 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T026 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T027 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T028 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T029 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T030 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T031 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T032 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T033 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T034 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T035 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T036 以 playwright-bdd 載入實際 StepDef，匹配 4 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T037 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T038 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T039 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T040 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T041 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T042 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T043 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T044 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T045 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T046 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T047 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T048 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T049 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T050 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T051 以 playwright-bdd 載入實際 StepDef，匹配 5 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T052 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T053 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T054 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T055 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T056 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T057 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T058 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T059 以 playwright-bdd 載入實際 StepDef，匹配 4 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T060 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T061 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T062 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T063 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T064 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T065 以 playwright-bdd 載入實際 StepDef，匹配 3 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T066 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T067 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T068 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T069 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T070 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T071 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T072 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T073 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T074 以 playwright-bdd 載入實際 StepDef，匹配 5 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T075 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T076 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T077 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T078 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T079 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T080 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T081 以 playwright-bdd 載入實際 StepDef，匹配 5 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T082 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T083 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T084 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T085 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T086 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T087 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T088 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T089 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T090 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T091 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T092 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T093 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T094 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T095 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T096 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T097 以 playwright-bdd 載入實際 StepDef，匹配 3 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T098 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T099 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T100 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T101 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T102 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T103 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T104 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T105 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T106 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T107 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T108 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T109 以 playwright-bdd 載入實際 StepDef，匹配 3 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T110 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T111 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T112 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T113 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T114 以 playwright-bdd 載入實際 StepDef，匹配 2 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T115 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T116 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T117 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T118 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T119 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。
- T120 以 playwright-bdd 載入實際 StepDef，匹配 1 個原始步驟、參數數量及表格契約通過。行為驗證見模組執行紀錄。

## Phase 3 測試層實跑紀錄（2026-12-17）

T008–T120 依序寫入 113 個句型。每筆比對原始 feature、表格和參數後回寫。以 Node 24.22.2、pnpm 11.25.0、Playwright 1.64.1、隔離 PostgreSQL 18.3（54330）單 worker 重跑。根目錄執行以下命令。Playwright 的 exit 1 是本階段預期的產品 RED。

```sh
uv run .agents/skills/gherkin-and-dsl/scripts/audit_feature_dsl_topology.py --root specs/truth/features/backend
uv run .agents/skills/gherkin-and-dsl/scripts/audit_feature_dsl_topology.py --root specs/truth/features/frontend
pnpm exec bddgen -c apps/api/playwright.config.ts
pnpm exec bddgen -c apps/web/playwright.config.ts
pnpm exec playwright test -c apps/api/playwright.config.ts --workers=1 'mcp/' --reporter=json > .cache/014/mcp2.json
pnpm exec playwright test -c apps/api/playwright.config.ts --workers=1 'mcp-connections/' --reporter=json > .cache/014/api2.json
pnpm exec playwright test -c apps/web/playwright.config.ts --workers=1 --project=chromium 'mcp-connections/' --reporter=json > .cache/014/web2.json
```

- 拓樸稽核兩組通過，後端 43 份 feature、前端 46 份。現有 bddgen 兩組均通過。本功能 7 份的案例數見下表。原始報告僅存本機快取。
- 首輪 MCP 29 案、連線 API 22 案及 Chromium 18 案都到達 HTTP 404。審查指出須獨立準備重送資料、核實資料庫份額和加強焦點檢查。已用既有 Web 命令建立原入帳、版本及收據，由測試獨立簽發相同及不同內容的操作憑據。依資料模型從原幣最小單位及兩筆成員關聯驗整除、各 JPY 600。只讀查詢限 ledger.read，scope 不足走官方 SDK，無法初始化才直接發 HTTP。合併測試使用者與流程 Cookie，分離其他瀏覽器。
- Web 加入鍵盤順序、可見外框、視窗內位置、多點遮蔽、對話框焦點限制、Escape 與觸控取消後的回焦及外框檢查。這批只寫測試，無產品 UI 變更。尚未通過 OAuth discovery，故跳轉、授權、撤銷及 Rule 5 真實操作未驗證。4F、4G 需跑手機與桌機、WebKit 代表情境、實際觸控與鍵盤自查，另待 iPhone、Claude Free 及輔助科技驗收。
- 測試專用的 lookupMcpGrant 只讀隔離 DB 的 opaque bearer 對應資料，產品需檢查有效期、撤銷、受眾、scope 及當前資料權限。4B 應核對獨立憑據格式與正式簽發／驗證及收據指紋。4D 確認 mcpNow、mcpTestClient 注入與 Provider 持久化資料表、過期時間及未兌現 code 的 grant 關聯。測試使用本機合法回呼，未測正式 Claude。不可將測試金鑰或註冊資訊部署到正式環境。

| 入口 | Feature | 案例 | 預期 RED |
| --- | --- | ---: | --- |
| API | 旅行與成員查詢 | 3 | POST /mcp 404 |
| API | 支出準備提交與查證 | 11 | POST /mcp 404 |
| API | 本人應付與授權邊界 | 15 | POST /mcp 404，含 7 案期待 401 |
| API | 授權預覽與決定 | 11 | OAuth protected resource discovery 404 |
| API | 查詢與撤銷本人連線 | 11 | 同上 |
| Chromium 手機 | 登入與授權 Claude | 6 | 同上 |
| Chromium 手機 | 管理與撤銷 Claude 連線 | 12 | 同上 |

### T121 獨立複核

- 逐案檢查 mcp2、api2、web2 三份 JSON。69 案都只出現一個上述 404，無 runner、匯入、undefined step、建態錯誤或跳過。只有前 29 案已進入工具呼叫或初始化，其餘 40 案在真實 OAuth 探索請求停止，沒有驗證後續授權或畫面。
- 第二輪審查要求證明原收據與 MCP 憑據具有同一指紋。修正後從兩份已驗簽內容重建共用 create_expense 指紋，按 actor、operation、trip、expense 與 kind 查原收據，原內容相同，改金額後不同。以 `pnpm exec playwright test -c apps/api/playwright.config.ts --workers=1 'mcp/支出' --reporter=json > .cache/014/receipt.json` 覆驗受影響 11 案，均通過 Given 且僅 SDK POST /mcp 404，不重複計入總數。
- 固定審查者 Confucius（01a28339-f100-7710-805c-db46e10f9f86）最後確認測試關卡通過。正式簽發與驗證、真實權限檢查、交易結果及 UI 仍待 4A–4G。
- `pnpm test:support --workers=1 mcp-setup.spec.ts` 2/2 通過。變更測試的 ESLint、Prettier 與 git diff --check 通過。Web 套件缺失的本機連結已用 frozen offline install 恢復。
- `tsc --noEmit -p tsconfig.tests.json` 仍報 4 處，對照 HEAD 的測試來源及原始 fixtures 可重現。Web fixtures 的 locale option TS2322、migrated-flight-result.spec.ts 缺少 name TS2741、category-analysis-geometry 與 category-analysis-percent 的 import.meta.glob TS2339。未修改無關測試。紀錄見 .cache/014/{baseline,types}.log。
- T121 測試層獨立複核通過。下一個已解鎖任務為 T122，產品 GREEN 尚未開始。
- T122 API 旅行與成員 3 案及旅行共享存取隔離 39 案全綠，.cache/014/122.log。
- T123 拆分 SDK 工具及 HTTP transport，重用 activeShareFor、requireReadableTrip 和 readTripMemberIds。42/42 通過。
- T124 初跑 46/47，原始支出 revision 為 0。修正後支出 11 案及兩組 Web API 回歸共 47/47。
- T125 共用交易與驗證，明示 MCP 重送前重驗當下旅行權限。未知儲存錯誤保留 pending。47/47 通過。
- T126 初跑本人應付 11/15，四案缺 get_my_payables。加入同快照原幣安排後含既有回歸共 45/45 通過。
- T127 共用本人解析與唯讀快照設定。本人應付與回歸 45/45 通過。
- T128 Provider 1.7.16 opaque token 與授權表單，修正 require_pkce 欄名後，授權預覽與決定 11 案及帳號回歸 6 案共 17/17。
- T129 限縮表單解析範圍、保持原始 token body、核對回傳 token 的 resource 與代次。17/17 通過。trip-migration.spec.ts 既有帳務升級及重跑 2/2 通過。
- T130 DELETE 起初 404。以使用者鎖序列化撤銷，讀取／撤銷連線及本人應付邊界 26/26 通過。
- T131 以帳號鎖序列化交換、刷新及撤銷。合併舊代次及未交換碼失效處理，保留原到期狀態。4A–4E 加指定回歸 162/162，工程驗證 5/5。

## 後端 checkpoint T131（2026-12-17）

使用 HEAD c268525904367c79e5b6286c85cdf2f679a059fc 加工作樹，Node 24.22.2、pnpm 11.25.0、Playwright 1.64.1、PostgreSQL 18.3 隔離庫，單 worker。T122–131 逐項證據在上方。最終合併重跑使用下列命令，結果存於本機 .cache/014/。

```sh
pnpm exec playwright test -c apps/api/playwright.config.ts --workers=1 'mcp-connections/|account/accounts-and-access|mcp/|account/旅行共享存取隔離|expenses/共享支出寫入|expenses/shared-expenses-and-personal-compatibility|settlement/currency-balances-and-payment-simplification|sharing/同行者認領與個人帳務' --reporter=list
pnpm test:support --workers=1 'mcp-lifecycle.spec.ts|mcp-setup.spec.ts|trip-migration.spec.ts'
pnpm --filter @split-ledger/api build
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.tests.json --pretty false
```

- 131.log 共 162/162 通過，無跳過。新案例 51，含旅行 3、支出 11、本人應付與授權 15、授權預覽與決定 11、連線管理 11。指定既有回歸 111，含帳號與隔離 45、支出 36、結算 14、同行者認領 16。
- 131support.log 共 5/5 通過。SDK 與 Provider 2 案、既有旅行與共享帳本升級 2 案。另以隔離 Provider 真實簽發與刷新，檢查同連線跨刷新提交、竄改拒絕、重送不重入、撤銷後新舊憑據失效。使用本機登錄 client 及直接 API，未進入 Claude。
- 0010 migration 依 1.7.16 getAuthTables 的 opaque token 模式產出七張 Provider 表、對應欄位與 FK／索引，另加 client/resource 唯一鍵與 auth.mcp_request。正式 migrations 在空庫及既有帳務庫通過，重跑不改歷史帳務。
- API tsc、build131.log、變更範圍 ESLint、Prettier 與 git diff --check 通過。types131.log 只剩前述 4 處既有 Web 測試型別錯誤。Web UI 未修改，Rule 5 產品觸控與鍵盤待 T132 及後續。
- 目前走預先註冊的 public client，要求 PKCE S256、精確 HTTPS callback、指定 resource、ledger.read 與 ledger.write，offline_access 供刷新。正式環境要有 CLAUDE_CLIENT_ID、CLAUDE_REDIRECT_URI 和正確 APP_ORIGIN。未設定 client 時不核發授權。尚未確認真 Claude 的 client metadata、註冊、回呼、scope 及刷新相容性。T137 再於測試站驗 CIMD 或受限 DCR 及並行撤銷。無正式部署或真實帳號操作。

## 2026-12-18 手機授權頁自查

- T132 4F GREEN。014-ui-v2 對照 c268525 加本輪未提交工作樹。登入後以原 requestId 返回，檢查本人、Claude 與讀寫權限，原生表單忙碌時停用兩個操作。
- Node 24.22.2、pnpm 11.25.0、Playwright 1.64.1、隔離 PostgreSQL。執行 `pnpm exec playwright test -c apps/web/playwright.config.ts --workers=1 --project=chromium 'mcp-connections/登入|auth/google-login-and-account-isolation'`，授權 6/6、Google 3/3 通過。相同入口改用 `--project=webkit 'mcp-connections/登入' --grep '未登入的旅伴完成 Google 登入|本人在有效授權頁同意'` 通過 2/2。macOS 本機 WebKit 建頁時拒絕 PushAPIEnabled，改連 Linux v1.64.1-noble WebKit。紀錄在 .cache/014/{132final,132wkfinal}.log。Google 用測試替身，僅觀察瀏覽器送往回呼的請求與 state，未連真 Claude。
- 手機 Chromium 390×844，Alice，繁中，`/connections/consent?requestId=…`。[進頁](ui/evidence/mHUn9.png) 標題取得焦點，帳號在權限卡上方，卡內兩項權限及資料限制，下方撤銷提示、同意與拒絕。與 mHUn9 的位置和層級一致，保留共用焦點框與次按鈕邊線，字型與間距有細微差異。320px 無水平溢出。[桌機初查](ui/evidence/V4EiIA.png) 1440×900 雙欄，右卡標題與左側標語比 V4EiIA 偏下，權限行距較緊，T133 複查。
- Rule 5。Tab 依序到[同意](ui/evidence/mHUn9-tab.png)、拒絕，Shift+Tab 回同意，檢查焦點環可見且控制完整在視窗內、未被遮擋。另以暫時 Playwright 測試模擬正式 HTML 的 no-referrer，Enter 同意、Space 拒絕、觸控拒絕都送出正確 decision 與同源 Origin，303 恢復 no-referrer。中斷首次讀取後聚焦[暫時錯誤](ui/evidence/mHUn9-retry.png)，點重試回到[授權標題](ui/evidence/mHUn9-touch.png)，未殘留鍵盤框。推進測試時間重載後聚焦[失效標題](ui/evidence/mHUn9-expired.png)，不顯示同意，可點回旅帳。合計 4/4，.cache/014/screens.log。真 Google、Claude Free、iPhone、長內容及 VoiceOver 待後續驗收。
- Web typecheck、API／Web build、變更程式 ESLint、Prettier 和 git diff --check 通過。根目錄 tsc -p tsconfig.tests.json 仍有 T131 同四處錯誤，fixtures.ts locale、migrated-flight-result.spec.ts name 與兩處 import.meta.glob。以 Web dist 配 Fastify 測直達發現靜態服務覆寫快取，修正後 inject 與本機 HTTP 皆為 200、含 root、no-store、no-referrer。inject 出現 MaxListenersExceededWarning，實際 HTTP 未重現。部署回歸留 T136。
- T133 整理 Google 登入返回路徑與桌機排版。133.log 9/9、133wk.log 2/2、screens.log 4/4。已更新同尺寸 mHUn9 與 [V4EiIA](ui/evidence/V4EiIA.png)，標語、標題和列表間距貼近預覽。共用焦點框、拒絕按鈕邊線與分行的撤銷說明保留。
- T134 管理頁採 /settings/connections。Chromium 134c 12/12、134bdesk 2/2、134bwk Escape 1/1、134bfocus 4/4、134bsharing 13/13。修正步驟使用現行「語系」及網路攔截器在完成回應後才解除。清單讀取設 15 秒逾時，避免 StrictMode 重掛時中斷同一次查詢。mgmt 2/2，觸控保留及 Escape 取消回原操作，Tab 雙向未離開 dialog，忙碌時雙鍵停用且 Escape 不關閉，成功聚焦結果。
- T135 重整 AppShell 設定列、逾時處理、明確失敗回焦及 404 查證。135、135desk、135wk、135focus、135sharing、mgmt 各為 12、2、1、4、13、2 案全通過。

## 2026-12-18 連線管理畫面與操作

本機工作樹 c268525 加 014，Chromium 手機 390×844、桌機 1440×900，Alice 已授權 Claude，另有 Bob 的獨立授權用於隔離測試。預覽依 014-ui-v2，未回填基準。

| 位置 | 手機 | 桌機 | 比對與差異 |
| --- | --- | --- | --- |
| /trips 英文設定 | [MpPoS](ui/evidence/MpPoS.png) | [vw1zs](ui/evidence/vw1zs.png) | 保留語系、關閉鍵、靠右箭頭、登出分隔，新增 Connected services。背景為測試帳本。 |
| /settings/connections | [pNAr2](ui/evidence/pNAr2.png) | [vRcnB](ui/evidence/vRcnB.png) | 標題聚焦，Claude 卡片列本人讀寫權限與撤銷。保留 AppShell 底部導航、帳號、焦點框。說明在手機多換一行。 |
| 撤銷確認 | [D5SJH](ui/evidence/D5SJH.png) | [yE7aC](ui/evidence/yE7aC.png) | 共用 FormDialog 與預設尺寸 outline / destructive，保留連線預設聚焦。沿用共用內距、遮罩及字體，手機對話框較稿窄，說明自然換行。 |

- Rule 5 自查以觸控點按和 Enter 進入，保留連線觸控取消無鍵盤框，Space 開啟，Tab／Shift+Tab 留在視窗內，背景無法取得焦點。Escape 回撤銷且外框可見、未遮蔽。Enter 確認後[忙碌](ui/evidence/D5SJH-busy.png)不可重送或 Escape，[成功](ui/evidence/pNAr2-revoked.png)聚焦結果。失敗保留重試、回應遺失只查原 ID、返回設定聚焦入口。未驗實機、VoiceOver 和使用者視覺驗收。
- 實跑 Playwright 單 worker，Web config Chromium 選 mcp-connections/管理、sharing/共享邀請，MCP_TEST_DESKTOP=1 選入口與開啟視窗，Linux WebKit 選 Escape.*Example #2。另以 pnpm test:web-support --project=chromium --workers=1 focus-behavior 及暫時手機／桌機截圖腳本驗證。紀錄在 .cache/014/135*.log、mgmt.log。

## 2026-12-18 整合與 staging

- Railway 專案 split-ledger-trial，環境 staging，服務 app。部署 286b5bd8 成功。基底 c268525 加未提交的產品程式與建置設定。按檔案路徑排序，串接每個相對路徑、零位元組與檔案 SHA-256 二進位摘要後計算 SHA-256，結果為 `cde21a5231f4d42548ebb8fd79fea878baff3b572dbe526b003f7cb9c8234e49`。未含 .env、測試、設計檔或帳本。未修改 production。
- 依 [Claude 授權說明](https://claude.com/docs/connectors/building/authentication) 和 [公開用戶端資料](https://claude.ai/oauth/mcp-oauth-client-metadata) 明確設定 staging 的 CLAUDE_CLIENT_ID 和 CLAUDE_REDIRECT_URI。只在已設定固定配對時宣告 CIMD。比對註冊值、PKCE 和權限後才從固定 HTTPS 網址讀取，拒絕轉址及不一致文件。未啟用 DCR。
- HTTPS 實測 healthz 204、未授權 /mcp 401 加 Bearer resource_metadata、兩份 discovery 200，issuer 宣告 CIMD 及 none。帶 S256 的測試請求讀取真實 Claude 公開文件後 302 到同站 /connections/consent，Cookie 有 Secure。未兌換測試請求。兩條 SPA 直達皆 200，同意頁 no-store 及 no-referrer，未登入管理 API 401。測試均為部署後已啟動狀態。
- 隔離 PostgreSQL 測試 mcp-lifecycle 覆蓋權杖輪替後原操作重送只寫入一次，以及鎖住本人帳號使撤銷先排隊，再分別讓 refresh 與未兌換 code 重疊。兩次均拒絕舊授權且 Bob 仍可讀取。這些是本機可控測試，真實 Claude 端的刷新仍待觀察。
- 12 月 18 日 09:27:38（台北）Railway deployment list 回報 286b5bd8 SLEEPING。以兩個獨立 curl 程序連續送相同的未帶 token 的 POST /mcp initialize，兩次 401 均有正確的 Bearer resource_metadata。第一個請求的首位元組 9.803662 秒、總計 9.804218 秒，下一個 0.694338 秒、總計 0.694416 秒。這是單次未授權的網路往返樣本，包含 TLS 和傳輸，不能代替 T138 要求的有效工具請求，亦未量測 Claude 生成回覆時間。

### Claude 真實帳號觀察

- 2026-12-18 09:37 台北，使用者以個人 Chrome 自行登入 Google 和 Claude。Railway staging HTTP 紀錄顯示 09:36:54 首個 /mcp 499，後續 401 及兩份 discovery 200，09:37:18 授權 302，Google callback 302，回同意頁 200，預覽 200，決定 303，09:37:43 兌換 200，再接 6 次 /mcp 200。499 的成因未確認。未收集 token、授權碼、查詢參數或請求內容。
- 使用者回報「連接成功了！」並提供 Claude 查詢結果，只有「測試旅行 A」一筆，日期為 2026-11-18 至 2026-11-25，未新增支出。09:38:13 與 09:38:14 的兩次 /mcp 回應為 200，Railway totalDuration 為 1034、640 ms。沒有 JSON-RPC 內容，不能指定每次的工具名稱。
- 伺服器只有通過固定的 Claude 文件、精確回呼、S256、resource 和 scope 檢查才會建立請求。token 路徑只接受表單。真實同意後能讀取旅行，這支持 CIMD 互通。實際工具清單、Claude 端刷新、使用方案與 iPhone 驗收仍須分開核對。[驗收指引](acceptance-staging.md) 和 [三張虛構收據](receipt-fixtures.html) 已備妥。
- 使用者改為自行操作寫入、應付與撤銷。Chrome 存取介面離線，原生存取逾時，代理未在 Chrome 輸入指令或更動帳本。

### T136 完整回歸

- T136 2026-12-18，同上 staging 產品版本，以下測試修正未改產品檔。單 worker、Node 24.22.2、pnpm 11.25.0、Playwright 1.64.1、隔離 test-db。
- 以 `uv run .agents/skills/gherkin-and-dsl/scripts/audit_feature_dsl_topology.py --root specs/truth/features/backend` 及 frontend 同入口跑過 43 和 46 個 feature。pnpm typecheck、pnpm lint、pnpm build、git diff --check 均通過。pnpm test:unit 10 檔 46/46。
- `pnpm test:api --workers=1` 551/551。`pnpm test:support --workers=1 mcp-` 5/5。部署測試補同意與管理頁、OAuth discovery、API 和 /mcp 邊界。原空 401 無 Content-Type，調整斷言為驗證實際空內容與 challenge，再跑 `pnpm test:deployment --workers=1 runtime.spec.ts` 6/6。
- `pnpm test:web --project=chromium --workers=1` 首輪 578/579。舊的忙碌測試在手機直接找勾選框，改為先打開現有分攤者對話框再檢查。啟用及停用各流程 4/4，併同新授權管理共 22/22。再跑同指令完整 579/579（13.3 分），未跳過。T133–135 桌機、WebKit、觸控及焦點見上。Linux WebKit 再跑登入與送出 2/2、focus-behavior 4/4。
- 額外 `node node_modules/typescript/bin/tsc -p tsconfig.tests.json --noEmit --pretty false` 通過。沿用 Playwright 既有 locale 選項，補測試分類名稱及 Vite client 型別。測試設定已 noEmit，取消繼承產生宣告檔的 declaration，避免要求匯出測試依賴的 i18next 宣告。產品 tsconfig 不變。migrated-flight-result 2/2。
- 本機紀錄為 .cache/014/ 下 backend136、frontend136、type136、lintdone、build136、unitlast、support136、api136、deploy136b、webcomplete、webfinal、op136、migrated、finalwk、wkfocus、typechecklast 各 .log，progress 保存結束碼。未提交本機日誌。

### 手動驗收範圍

- MacBook Chrome 由使用者操作，原回覆「測試完畢，都正常」「使用裝置 macbook chrome、前後筆數正確、有要求核准、應付相符及已撤銷」。測試指引為測試旅行 A、2026-11-20、測試午餐 JPY 1,200。實際起迄筆數、分攤者及每人份額沒有另行提供。09:43 至 09:45 的 9 筆 /mcp 都回 HTTP 200。未保存私人帳本畫面。
- 使用者進一步說明「從 Claude 端中斷連線或移除連接器」。此步證明在 Claude 端操作中斷。當時未見旅帳 DELETE，旅帳端權限與原對話重試須另行核對。
- 未驗 iPhone、照片、語音輔助、其他同名與異常分支、兩個實際角色、有效工具休眠後冷暖對照。T137–T143 保留未完成，詳見 [15 項情境](dsl-refine-review.md#原驗收追溯)。
- 09:50:47 旅帳 staging GET /api/mcp/connections 200，09:50:55 DELETE 原連線 200。使用者回報畫面「Claude access revoked」「Disconnected」「To reconnect, authorize access again from Claude.」。旅帳端撤銷已確認。因先在 Claude 端中斷，沒有在保持 Claude 端連接下由原對話觸發 401 的實機證據。本機撤銷後拒讀與拒刷通過。未要求重新連接。

### 2026-12-18 第二輪實機驗收

- 09:58 重新核對 Railway staging 286b5bd8，部署來源 234 檔與工作樹逐位元一致。沿用使用者自行登入及操作方式，未改線上設定或資料庫。
- 台北時間 09:58 前後檢查到 SLEEPING，09:58:35 第一個 POST /mcp 499（Railway totalDuration 5756 ms），09:58:40 重試 401，09:58:44 authorize 302，09:58:47 同意預覽 200，09:58:59 POST 303，09:59:02 token 200，隨後四次 /mcp 200。這是建立連線，不能算已登入工具冷啟動資料。
- 已安裝的 @better-auth/oauth-provider 1.7.16 預設 accessTokenExpiresIn 3600 秒，專案僅指定 refreshTokenExpiresIn。預計 11:00 後用原對話查詢並對照下一次 token 兌換，記錄有無新登入或新同意請求。
- [iPhone 操作單](iphone-staging.md) 使用測試旅行 A 的日期，三張收據均由同一份 [測試 HTML](receipt-fixtures.html) 顯示並截圖，分別改成 11/21、11/22、11/23，避免誤重送 11/20 的午餐。共用驗收情境仍依原表分開記錄。
- 使用者原回覆「成功，與帳本相符，工具數正確，claude free, ios web 版本」。依本次 6 項工具核對及唯讀 SOP 記為 Claude Free、iOS 瀏覽器連線成功、工具數 6、本人應付與帳本相符。10:00:34 至 10:00:42，四次 POST /mcp 200。iOS 網頁與原生 App 分開驗證。
- 10:06:26 staging 部署狀態 SUCCESS，10:07:10 變為 SLEEPING。觀測只呼叫 Railway 控制面與日誌，未向服務送出探測。通知使用者在原本 iOS 網頁對話實際重查兩次 get_my_payables。
- 10:09 iOS 網頁版，使用者回覆「兩次都成功」。第一輪兩次 POST /mcp 於 10:09:05、10:09:08 完成，Railway HTTP totalDuration 分別為 7460、1963 ms，第二輪於 10:09:32、10:09:35 完成，分別為 1242、1910 ms。四次都回 200，沒有 401 或 499。以使用者兩次訊息與日誌時間依序分組，第一輪包含休眠後喚醒。HTTP 紀錄不含 JSON-RPC 方法，無法從中把單一請求直接指定為 get_my_payables，也不能把兩個數字相加當成聊天等待時間。
- 10:15:36 staging Postgres 日誌顯示 shutting down，10:15:47 一次 POST /mcp 回 500（922 ms），應用只記錄 Unexpected request failure。10:15:48 Postgres ready to accept connections，10:15:50、10:15:51 兩次 POST 分別為 200、202。資料庫喚醒是可能原因，現有日誌未提供例外代碼，無法確認。其後 10:16:44 至 10:20:49 間觀察到 6 次 POST /mcp 200，不以 HTTP 狀態推算寫入次數。未更換產品版本，未由代理追加或重送帳務操作。
- 使用者表示「測試完成，結果都如你預期」，再確認 iPhone 原生 Claude App「文字、應付、A 入帳、B 追問後入帳、C 不入帳均正常」。依 [本次操作單](iphone-staging.md) 記錄文字測試便當 JPY 1,200、A 明確收據 JPY 3,600 各新增一筆、B 先追問並於確認 JPY 3,960 後新增一筆、C 只有圖片內指令未入帳，以及本人應付與旅帳一致。金額為操作單預期值，使用者確認結果，未另提供原始筆數、成員分攤明細、iOS 與 App 版本或原生核准截圖。Claude Free 與 6 工具已確認。此輪不等同完成其餘 15 情境或整體人工驗收。
- T137 2026-12-18 11:02，Claude Free、Better Auth 與 @better-auth/oauth-provider 1.7.16、@modelcontextprotocol/server 2.5.0。使用者原回覆「我重新查，結果直接回答了，沒有跳出授權頁面」。11:00:12 Railway 部署仍為 SLEEPING，11:02:37 再次 POST /api/auth/oauth2/token 200（10681 ms），距上一筆 09:59:02 超過一小時。兩次間無新的 authorize 或同意，先前 code 僅能使用一次。11:02:38 與 11:02:46 POST /mcp 均 200（754、1975 ms）。符合以原授權自動刷新並實際查詢。此次刷新包括休眠後喚醒，未記錄權杖內容或完整聊天延遲。
- 以固定 [CIMD](https://claude.ai/oauth/mcp-oauth-client-metadata) 與 `https://claude.ai/api/mcp/auth_callback`，授權伺服器為 staging 同源 /api/auth，resource 為同源 /mcp。PKCE S256、form-urlencoded 驗證依實際通過的伺服器路徑，未開 DCR。六工具名稱與 [連接指引](acceptance-staging.md) 一致，使用者核對數量，實際以同帳號查本人應付。撤銷與 refresh、code 兌換重疊的隔離驗證見上方 T136 mcp-lifecycle，未在真帳號執行故障注入。

### T138 驗收包 · 286b5bd8

驗收版本與產品檔摘要同上。入口為 staging 的 `/trips`、連線管理 的 `/settings/connections` 及同網域 /mcp。操作軌跡為本節台北時間與 Railway HTTP 狀態，未收集私人對話截圖或完整網路封包。

| 介面與操作 | 預期 | 實際證據與界線 |
| --- | --- | --- |
| Chrome 與旅帳 Google 登入 | 回同一請求，顯示帳號及讀寫權限 | 首輪 Google 回呼、同意、token 與 Claude 查詢通過。第二輪使用既有 Google session。 |
| iOS 網頁版與 Claude Free | 顯示六工具，休眠後可查本人應付 | 工具數與查詢相符，第二輪 10:09 冷暖測試成功。 |
| iPhone 原生 Claude | 文字及收據新增、歧義先詢問、無指令不記帳 | [操作單](iphone-staging.md) 與上方使用者回覆。10:15 有一次服務端失敗，未證明此請求與任何一筆寫入有關。 |
| MacBook Chrome 記帳 | 核准後只新增一次，本人應付與帳本一致 | 第一輪使用者確認。核准彈窗屬 Claude，旅帳不仿製。 |
| 存取權杖到期後原對話 | 無需重新操作授權 | 11:02 token 200 和後續 MCP 200，未出現授權頁。 |
| 旅帳先撤銷，再回同一 Claude 對話 | 舊授權不能讀取、不能以刷新復活 | 再次 GET 11:04:28 為 200，11:04:43 DELETE 200，11:04:57 POST /mcp 401，11:04:58 token 400。使用者回覆「第二點的結果是，claude 跳出重新連接的提示」。 |
| 模擬已提交但回應遺失 | 查證與原憑據重送後只有一筆，兩個角色帳務一致 | [可重跑測試](../../../apps/api/tests/support/mcp-delivery.spec.ts) 在隔離 PostgreSQL 以協作者的 OAuth 權杖準備並提交，HTTP 200 到達 MCP SDK 前丟棄回應。查證原操作及重送後仍只有一筆支出與一筆操作收據，擁有者小李及協作者阿凱各自以 session 讀到同一筆 JPY 1,200、阿凱與小安各 600。此為本機同版服務，未對 Claude 線上故障注入。 |
| Web 畫面與無障礙 | 八畫面、觸控與鍵盤、失效及待確認、VoiceOver | [同意頁](#2026-12-18-手機授權頁自查)、[管理頁](#2026-12-18-連線管理畫面與操作) 的本機截圖與測試。使用者完整桌機與窄版、放大長內容、VoiceOver 及錯誤分支細項另待確認。 |

補測 `pnpm test:support --workers=1 mcp-` 6/6、變更測試 ESLint、tsconfig.tests.json 型別及 git diff --check 通過。本機紀錄為 .cache/014/delivery{138,lint,types,full}.log。未重新部署或修改產品程式。

使用者補充「提示擋住後續操作，已確認帳本筆數沒變」。Claude 在重連提示即攔下操作，沒有另送出撤銷後的寫入。請使用者直接在旅帳查看 11/19「測試便當」後回覆「測試通過，繼續」。JPY 1,200、兩人各 600 為測試預期，未另回報逐人數字或第二個 staging 帳號的結果。雙角色實際金額見上方隔離測試。

- T138 已彙整 [集中驗收包](acceptance-review.md)，保留真機與本機測試的差異。T139、T140 分開確認。
- T139 2026-12-18，展示 [集中驗收](acceptance-review.md) 後使用者回覆「我全部審查通過了，請你繼續 T141 ~ 143」。核准 286b5bd8 的 Web 八畫面、授權返回、管理、撤銷、焦點、錯誤與無障礙審查範圍。未另提供 VoiceOver 逐項朗讀、放大與回焦實測細節。
- T140 同一回覆「我全部審查通過了，請你繼續 T141 ~ 143」核准 286b5bd8 Claude Free 與 iPhone 驗收包。依使用者核准範圍結案，15 情境中欠缺獨立真機證據的項目仍保留原標示，不推定已逐一實測。
- T141 獨立審查者 Anscombe（01a28726-23bb-7012-baaf-98ab149a29ce）核對固定基準、014-ui-v2 雜湊、八組設計／實作圖與 286b5bd8 使用者核准。設定沿用關閉鍵、箭頭及分隔，同意頁層級與焦點、管理頁返回與導覽、共用撤銷視窗的保留按鈕焦點均通過。接受測試資料、字體、換行及視窗寬度差異。已核對鍵盤、觸控、重試、失效、忙碌與撤銷結果，無阻擋項。未另驗 VoiceOver 逐句朗讀或宣稱完整 WCAG 符合。
- T142 基準起點與最新工作樹皆為 adceed92de1383196c1236fa466ac0b899607c44da4e4ee1bb4aeafc14a18844。234 檔產品指紋仍為 cde21a52…，未提交。以本機結構合併兩個已核准的 repo 檔案，新增 v8pl14index、v8pl14group。移除兩組並還原產品區高度後與原檔結構完全相同。沿 children 遍歷取得 12,876 個節點 ID，另有 107 個 ID 位於該樹之外。遞迴遍歷所有物件及陣列合計 12,983 個 id 欄位，值全部唯一，八畫面除 x/y 外等同設計，位置無重疊，8 張 2× PNG 尺寸及 SHA-256 與核准預覽相同。Pen MCP 中斷，CLI 額度用完，未以編輯器重新匯出。見 [v0.9 索引](../../ui-baseline/README.md)。
- T143 獨立審查者 Bernoulli（01a28728-d9ef-7cc0-be48-e7798c6d43fb）核對產品識別、核准範圍、設計與合併檔雜湊、八個 frame、預覽及 README 索引，確認 v0.1–v0.7 完整保留。初審指出只列 children 的 ID 數易誤解，已補全檔統計，重算並複核通過，無剩餘必修項。合併後尚未於 Pen 重新渲染。

### PR 整合與 UI 補驗

上述 T142–143 為本機起點 c268525 的初次核對。取得最新 origin/main 4375427 後，確認 013 已使用 v0.8。以 4375427 的共用基準重新整合，014 改用 v0.9，索引 v9pl14index、分組 v9pl14group。保留 013 畫面與預覽，移除本次兩組並復原產品區高度 36350 後與 main 結構完全相符。八張預覽及畫面內容維持原核准版本，仍未在 Pen 重新渲染。staging 驗收程式對應 3138bc9，合併主線及後續調整未重新部署。

- T143 追加複核由原審查者 Bernoulli 完成，013 的五張預覽無變化，整合後 13,610 個 ID 無重複，新八畫面只調整畫布座標，索引與預覽核對通過。
- 使用者回報標題橘框及送出進度位置。原本使用 :focus-visible，瀏覽器會在首次程式聚焦時套用。Chromium 先重現預期 none 得到 solid。ddd24ba 沿用共用高對比例外，標題仍取得焦點，保留鍵盤提示。改用 ActionButton 在所選按鈕內顯示等待狀態。確認原生 POST 仍只送一次、同意與拒絕不共用進度、撤銷處理中不能重送。[進頁](ui/evidence/allow-ready.png) · [同意](ui/evidence/allow-busy.png) · [拒絕](ui/evidence/deny-busy.png)
- 以隔離 test-db 補測 Chromium 連線與快速輸入 34/34，桌機同意及拒絕 2/2。macOS WebKit 在 newPage 回報 PushAPIEnabled 協定不相容，改由 Linux Playwright 1.64.1 WebKit 跑連線 18/18。涵蓋鍵盤 Tab／Shift+Tab、Escape 回焦及觸控取消。未重跑實體 iPhone、VoiceOver、高對比模式或線上 Google 授權。
- 整合 main 後 pnpm test:unit 52/52、API MCP 51/51、快速輸入 API 6/6、MCP support 6/6。修正兩處測試型別後 tsc -p tsconfig.tests.json、pnpm typecheck、pnpm build、pnpm lint 與 git diff --check 通過。此輪採受影響範圍回歸，完整套件結果見 T136。

### 授權按鈕排列補驗

移除授權卡片覆蓋共用按鈕置中的 flex-start 設定。桌機沿用 850px 斷點，兩個動作等寬並排，窄版維持直排。Chromium 繁中 390×844、1440×900 各 6/6，含 Tab、Shift+Tab、可見焦點及送出防重。另以英文桌機點擊與手機模擬觸控各 2/2，量測 320、390、850、1440px 無水平溢出，文字水平中心與按鈕中心差小於 1px。[進度及排版截圖](ui/ui-plan.md)。測試型別、變更檔 ESLint 與 git diff --check 通過。此次未另驗 WebKit、實體手機、VoiceOver 或 staging。
