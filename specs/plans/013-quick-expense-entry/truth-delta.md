# Truth Delta: 013-quick-expense-entry

**Plan Package**: `specs/plans/013-quick-expense-entry`
**Truth Root**: `specs/truth`

## /technical-research

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/techstack.md` -> `快速輸入支出（已選定，尚未實作）` | 記錄近期來源、精確加總及 Web 草稿與快取的技術方向。 | 支援共享旅行近期選項與原幣別精確加總。 |
| ADD | `specs/truth/techstack.md` -> `測試與驗證 / 快速輸入支出驗證` | 承接既有分端 BDD 與風險分層的待執行驗證。 | 明確交接數值、授權、核心旅程及人工驗收責任。 |

## /api-plan

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/contracts/openapi.yaml` -> `getTripRecentExpenseOptions`（含 `groups/expenses.yaml#recentExpenseOptions`） | 提供授權旅行的近期選項投影。 | 支援完整同旅行來源及獨立於支出日期的排序。 |
| ADD | `specs/truth/contracts/components/schemas/expenses.yaml` -> `RecentExpenseOptions` | 定義最多 5 個品項與 3 個幣別的回應。 | 支援已確認的快選上限。 |
| NOOP | `specs/truth/contracts/groups/expenses.yaml` -> `createExpense`、`listExpenses` | 沿用既有寫入及消費日期分頁契約。 | 近期投影不改既有讀寫語意。 |

## /data-plan

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/data/data-model.dbml` -> `expenses / 近期品項與幣別衍生投影` | 記錄同旅行來源、排序去重、5／3 上限及重建生命週期；沿用既有欄位且無新增持久化。 | 支援共享帳本近期快選並保護既有帳務事實。 |

## /dsl-refine

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/features/backend/expenses/近期支出快選來源.feature` -> `近期來源與授權 Rules` | 新增排序去重、上限、空值、隔離、撤權及同時記錄順序的介面案例。 | 保護同旅行近期資料完整性與權限。 |
| ADD | `specs/truth/features/backend/expenses/dsl.md` -> `近期支出快選來源` | 定義真實資料建態、讀取及權威狀態比對。 | 支援後端介面案例直接實作。 |
| ADD | `specs/truth/features/frontend/expenses/快速輸入支出.feature` -> `快選、計算與保存 Rules` | 新增近期選項、手機鍵盤含有效暫算即時人均預覽、桌機加總、錯誤恢復及保存案例。 | 承接已確認的畫面與驗收旅程。 |
| ADD | `specs/truth/features/frontend/expenses/dsl.md` -> `快速輸入支出（013）` | 定義隔離建態、單一操作與畫面／權威帳務斷言。 | 支援前端 Playwright BDD 細化。 |
