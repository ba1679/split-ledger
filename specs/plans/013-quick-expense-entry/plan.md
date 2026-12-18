# 系統分析規劃：快速輸入支出

## 專案結構

### 文件結構（本功能）

```text
specs/plans/013-quick-expense-entry/
├── spec.md
├── research.md
├── plan.md
├── truth-delta.md
├── features/acceptance/
└── ui/（C 類設計交接，待產出）
```

### 原始碼結構（儲存庫根目錄）

```text
apps/web/src/features/expenses/    新增支出、草稿及預覽
apps/api/src/modules/expenses/     支出讀寫及旅行授權
apps/api/src/db/                   支出及分類資料
packages/shared/src/              精確金額與分攤運算
specs/truth/                      API、資料及介面 truth
```

**結構決策**: 沿用既有 Web、API、PostgreSQL 與共用精確金額套件；不預先指定 endpoint、索引或新持久化結構。

## 分析流程規劃

### 系統介面的盤點

本次共盤點 3 個系統介面：

1. **新增支出互動介面** — 前端端點；近期品項、幣別排序與搜尋、加法輸入、分攤預覽、錯誤和儲存。依據 spec 故事 1–3 與 FR-001–011。
2. **近期支出讀取與既有記帳契約** — 後端端點；有權旅行範圍的近期品項／幣別來源，及原有保存、分類與幣別契約。依據 FR-001–010、FR-011 及跨帳號隔離。
3. **支出與近期來源資料介面** — 資料庫端點；既有支出、分類、幣別、記錄時間及生命週期與查詢責任。依據同旅行所有支出、刪除排除、按記錄時間取近及精確原幣別。

### UI 影響分流與交接依據

| 範圍／介面 | A／B／C 與理由 | 畫面／狀態 ID、路由／行為 | 固定基準或既有呈現依據 | 行為來源 | 委派／驗證責任及依賴 |
| --- | --- | --- | --- | --- | --- |
| 新增支出互動 | C：新增快選區、置頂選單及金額加總操作／狀態 | `expenses/create/default/mobile`、`expenses/create/default/desktop`；`/trips/:tripId/expenses/new`；快選、空白、載入失敗、加總無效及分攤預覽 | 基準產品 `f9698f91ba5a64827fe8e6801bb48207c59502d8`，`specs/ui-baseline/expense-create-baseline.md`、`split-ledger.pen` 的 `fpiar`／`DYqPD`，同版 `previews/expense-create-default-mobile.png`／`expense-create-default-desktop.png`；011 新增支出變更已合併但尚待驗收，須以產品 `f37c10ec4c2961063f618a1de9e0467d7f5d3ace` 實際核對，不能把舊基準當最新版 | 013 spec 與 acceptance、011 付款與分攤 truth | `/ui-plan`：390×844／1440×900 對照現況後提供 .pen、預覽和確認；C 設計相關 DSL／tasks 待確認。 |
| API／資料 | C 的資料與行為依賴，非獨立設計 | 同上，含權限、快取、正確來源與金額 | 同上；既有 API、data truth | 013 spec／research | `/api-plan`、`/data-plan`；獨立於視覺排版的資料及契約分析可先行。 |

### 分析流程的安排

#### Wave 1

- 介面：新增支出互動；近期支出讀取與既有記帳契約；支出與近期來源資料。
- 重點：UI 核對 011 現況和固定基準後設計新狀態；API 分析權限、完整來源、上限、順序與保存相容；data 分析既有支出／分類生命週期及索引需求。
- 安排理由：已確認資料來源、記錄時間、去重及 5／3 上限，三個介面可先依業務契約各自分析；具體視覺排列不決定授權及近期來源。API 與資料 owner 須互相核對資料假設，避免不相容。
- 決策依賴及狀態：UI 需現況核對與使用者確認；API／data 不依賴視覺確認可先完成。依設計的前端 DSL、tasks 與實作待有效設計確認；後端獨立範圍可在 owner truth 就緒後交 `/dsl-refine`。

### Owner handoff

共同輸入：`specs/plans/013-quick-expense-entry`、truth root `specs/truth`、delta `specs/plans/013-quick-expense-entry/truth-delta.md`。API owner 對應第 2 介面；data owner 對應第 3 介面；UI owner 對應第 1 介面及上表固定基準。各 owner 對自己的 truth 語意單元記錄 delta；不得把未實作設計回填為現況基準。
