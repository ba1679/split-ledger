# Phase 0 研究：快速輸入支出

本研究依 [spec](spec.md)、使用者對近期來源、排序及分類的確認、現有程式與 [techstack truth](../../truth/techstack.md) 進行；未實作或驗證產品。使用者確認近期品項上限為 5 個、近期幣別上限為 3 個。

## 決策 1：以旅行授權範圍取得完整近期來源

- **Decision**: 沿用 Fastify、Drizzle 與 PostgreSQL，在現有旅行授權及生命週期邊界下，以同旅行已保存支出及記錄時間形成近期品項和幣別投影；品項以名稱及分類區分，重複組合取最新記錄。具體介面及資料模型由 system-analysis、API／data owner 定案。
- **Rationale**: 使用者明確要求包含其他旅伴與補記資料。既有支出清單在 `apps/api/src/modules/expenses/index.ts` 依 `spentOn`、ID 分頁，不能只從當前已載入頁面推算記錄時間的近期結果；`apps/api/src/db/schema.ts` 已有 `createdAt`。需驗證同時記錄時的穩定次序、分類變更／刪除、失效快取、權限撤銷及跨旅行隔離；規模與查詢成本尚未量測。
- **Alternatives considered**:
  - 僅從畫面當前分頁或 localStorage 彙整：無法涵蓋其他裝置、旅伴及未載入資料。
  - 下載全部分頁後在瀏覽器排序：能得到完整資料，但流量與等待隨帳本增長，且須處理分頁變動與權限；優先考慮受控伺服端投影。

## 決策 2：加法採既有精確金額表示

- **Decision**: 沿用 `packages/shared` 的十進位字串解析、BigInt 最小單位及金額上限，擴充可測試的加法解析與驗證；保存仍提交原幣別的單一總額。依既有精度規則檢查每個輸入與結果，拒絕不完整、溢位與不相容精度，不使用浮點或任意表達式執行。
- **Rationale**: 現有 `parseMoney`、`formatMoney` 與 `rescaleMoney` 已涵蓋精度、TWD 特例和正數／BIGINT 範圍；需確保加法及切幣保留原值，預覽與保存使用同一有效結果。零值運算元與格式細節的具體互動需在後續設計中與既有正數限制核對。
- **Alternatives considered**:
  - JavaScript Number 加總：十進位浮點誤差及大數精度不足，與帳務契約不符。
  - 通用數學表達式套件：需求僅加法，會引入不必要語法與依賴。

## 決策 3：沿用表單、帳號／旅行快取與預選

- **Decision**: 使用既有 React 表單、TanStack Query、分類與幣別目錄，以及 account/trip scope 和裝置端上次幣別偏好；近期選項只輔助草稿，保留手動輸入及現有付款、分攤與保存查證。
- **Rationale**: `apps/web/src/features/expenses/currency-preference.ts` 已按帳號與旅行保存偏好，不能由近期選項改寫預選。資料讀取失敗需允許手動操作；對新增、修改、刪除、分類變動、登出、換旅行及撤權時的失效和舊回應競態進行規劃與驗證。
- **Alternatives considered**:
  - 把近期清單持久化為裝置偏好：跨裝置及共享帳本容易過期，且不足以代表所有旅伴。
  - 新增獨立狀態管理框架：既有查詢與表單狀態足以承接目前範圍。

## 決策 4：沿用分端 BDD 與風險分層

- **Decision**: 承接 `specs/truth/techstack.md` 已確認的前端 Playwright Test + playwright-bdd、後端 Playwright Test + playwright-bdd + APIRequestContext，以及 `.agents/skills/shared/testing-delivery.md`。Vitest 驗加法精度、輸入及邊界；API／資料驗完整來源、授權隔離、刪改與排序；手機 viewport Chromium 以真 API 和測試 PostgreSQL 驗核心旅程、保存及失敗恢復。桌機與 WebKit 依切幣、選單焦點及觸控風險做 smoke。執行者完成鍵盤／觸控焦點自查，使用者集中驗收桌機完整排版、視覺與 VoiceOver。
- **Rationale**: 現有 truth 已指定兩端 runner；測試交付契約指定各層風險及人工責任，無須重問或把所有案例展開為全環境矩陣。瀏覽器模擬不代表實機驗證。
- **Alternatives considered**:
  - 僅用單元測試：無法證明跨角色來源、真正保存與整合流程。
  - 所有業務排列都跑跨瀏覽器 E2E：重複覆蓋且成本高，無法取代人工無障礙驗收。

## 後續風險與交接

- 同時記錄的排序、分類不可用、搜尋及資料更新競態需在後續規劃中定義或驗證。
- 本研究不預決 endpoint、索引或 migration；由對應 truth owner 依分析與量測決定。
- 尚未執行效能測試、產品驗收、觸控／鍵盤自查或真機／VoiceOver 驗證；這些屬後續實作及交付範圍。
