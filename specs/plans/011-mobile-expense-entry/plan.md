# 系統分析規劃｜011 新增支出分攤流程

## 專案結構

### 文件結構（本功能）

```text
specs/plans/011-mobile-expense-entry/
├── spec.md
├── checklists/requirements.md
├── features/acceptance/
│   ├── 手機新增支出與分攤確認.feature
│   └── 桌機新增支出與分攤確認.feature
├── plan.md
└── truth-delta.md
```

輸入為 [功能規格](spec.md)、[11 個手機驗收情境](features/acceptance/手機新增支出與分攤確認.feature)、[4 個桌機驗收情境](features/acceptance/桌機新增支出與分攤確認.feature)、[Truth Delta](truth-delta.md)及 [techstack truth](../../truth/techstack.md)。本 package 尚無獨立 `research.md`。本輪可從既有專案技術與契約盤點，若 owner 發現需要新依賴或跨模組技術決策，再針對該決策補研究。

### 原始碼結構（儲存庫根目錄）

| 責任 | 現況定位 |
| --- | --- |
| Web 新增入口與表單 | `apps/web/src/app/App.tsx`、`components/AppShell.tsx`、`features/expenses/ExpenseForm.tsx`、同模組草稿與偏好 |
| 旅行身分、成員、幣別及支出保存 | `apps/api/src/modules/` 的既有路由及驗證，契約在 `specs/truth/contracts/` |
| 精確分攤與持久化 | `packages/shared/` 既有精確金額運算與 `specs/truth/data/data-model.dbml` |

**結構決策** 同一新增支出入口承載三種角色與跨裝置分攤規則。手機提供首屏摘要與底部選人，桌機沿用表單內嵌名單及預覽位置。快選及面板暫存屬於 Web 草稿狀態。正式帳務由「儲存支出」觸發，沿用明確的人員集合與原幣別金額，由現有 API 及資料模型承接。

## 分析流程規劃

### 系統介面的盤點

本次共盤點 **3 個系統介面**，其中 Web 有手機設計及跨裝置行為變更，API 與資料已由各 owner 核對為 NOOP。

| 介面／端點類型 | 主要介面與責任 | 需求依據與預期規格影響 |
| --- | --- | --- |
| 新增支出／Web 使用者端 | `/trips/:tripId/expenses/new`。由旅行身分及有效成員名單組出初始摘要。手機承擔首屏、底部選人、完成／取消與回焦。桌機在既有表單區塊內提供快選、內嵌選人及人均預覽。 | FR-001–FR-011、NFR-001、NFR-003。預期 MODIFY 新增支出的初始付款與分攤狀態及驗收步驟，ADD 快選、面板暫存與預覽驗收。既有手機、桌機和編輯會共用表單，驗證改動只影響規格指定的入口。 |
| 旅行記帳的讀取與保存／應用 API | 既有 `getTrip`、`listTripMembers`、幣別／分類選項讀取、`createExpense`、`getExpense` 與原操作收據查證。核對 `Trip.access`／擁有者成員 ID、有效名單、同旅行成員重驗、明確付款與分攤集合、讀回與保存結果未知。 | FR-002、FR-004–FR-010、NFR-002。owner 已核對為 NOOP。 [旅行](../../truth/contracts/groups/trips.yaml)、[成員](../../truth/contracts/groups/members.yaml)、[支出](../../truth/contracts/groups/expenses.yaml)、[共享查證](../../truth/contracts/groups/sharing.yaml)。 |
| 旅行成員與原幣別分攤／持久化資料介面 | `trip_members`、`trip_shares` 的有效成員及身分連結，以及 `expenses`、`expense_shares` 的付款人、分攤者、原金額與精確份額。核對現有操作收據與原子寫入。 | FR-003、FR-005–FR-009、NFR-002。owner 已核對為 NOOP。 [資料模型](../../truth/data/data-model.dbml)。面板暫存、快選來源及近似文案留在表單，持久化帳務以既有事實為準。既有草稿為帳號與旅行隔離的分頁記憶狀態，承接時須核對已套用名單與快選所需狀態。 |

### 15 個驗收情境對照

| 情境 | 影響的介面 | 規格定位與驗證重點 |
| --- | --- | --- |
| 1. 擁有者新開表單 | Web、API 讀取 | FR-001–002。以擁有者本人的旅行成員帶入付款人，預設全員均分，填入有效金額後才顯示人均額。 |
| 2. 已認領協作者新開表單 | Web、API 讀取、資料身分關聯 | FR-001–002。按已連結成員帶入自己，避免誤取旅行擁有者。 |
| 3. 未認領協作者新開表單 | Web、API 讀取 | FR-001–002。付款人待選，分攤預設全員均分。 |
| 4. 僅付款人及改付款人後保存 | Web、API 保存、資料 | FR-004–005、FR-009。快選隨已套用的付款人更新，帳本核對全額歸屬與原幣別。 |
| 5. 全員均分及改付款人後保存 | Web、API 名單及保存、資料 | FR-004、FR-006。只選有效成員，付款人改變時保留分攤集合。 |
| 6. 未認領者先全員均分再補付款人 | Web、API 保存、資料 | FR-005–006、FR-010。付款人空白時阻止儲存，補選後可保存。 |
| 7. 代墊兩人分攤並完成 | Web | FR-003、FR-007–009。面板預覽與表單已套用狀態有清楚界線，重開一致，自訂集合獨立於付款人。 |
| 8. 用「取消」放棄分攤修改 | Web | FR-009、NFR-001。原快選、其他欄位、已套用集合及回焦。 |
| 9. 用 Escape 放棄分攤修改 | Web | FR-009、NFR-001。與點取消一致，焦點可見且返回觸發列。 |
| 10. 空選擇受阻、補選後完成 | Web | FR-010。表單儲存與面板完成的缺漏提示各在相應位置，補選只套用草稿。 |
| 11. 金額無效／清空／重填及切幣 | Web、既有幣別讀取 | FR-003、NFR-002。舊人均額消失。JPY 100 除以 3 的顯示有「約」，JPY／TWD 120 切換依原數字，不換匯。 |
| 12. 桌機已認領者以自己付款，清空分攤 | Web、API 讀取 | FR-002、FR-010–011。內嵌付款已預選，清空分攤後儲存會提示缺漏且無帳務異動。 |
| 13. 桌機未認領者補選付款人 | Web、API 讀取及保存、資料 | FR-005–006、FR-010–011。先全員均分，補選有效付款人後保存。 |
| 14. 桌機兩個快選及付款人變動 | Web、API 名單 | FR-004–006、FR-011。原分攤區即時套用，排除停用成員並核對兩個快選遇到換付款人的行為。 |
| 15. 桌機手動更改分攤、修改金額及保存 | Web、API 幣別及保存、資料 | FR-003、FR-007、FR-011。原名單直接套用，核對 JPY 小數預覽、清空後移除舊額，讀回原幣保存結果。 |

跨情境的既有行為依據包括 [分攤顯示與保存](../../truth/features/frontend/expenses/shared-expenses-and-share-display.feature)、[未認領共享成員記帳](../../truth/features/frontend/expenses/共享記帳與已連結帳務.feature)、[日期選擇與焦點](../../truth/features/frontend/expenses/date-selection-and-focus.feature)及[支出保存結果查證](../../truth/features/frontend/expenses/pagination-and-save-outcomes.feature)。介面細化時將這些回歸與新增行為逐項比對，沿用有對應證據的案例。

共同核對的邊界：

- 同行者停用時可能保留帳號連結。依 FR-002 以該成員仍有效為預填條件，停用時付款人待選；仍有共享記帳權的人可選其他有效付款人。
- 名單在填表期間變動時，以保存端原有同旅行及有效成員驗證為準。若既有驗證錯誤未指出具體人員，Web 可重讀名單，提示需修正的選擇，保留其他輸入。
- 若草稿可恢復，保留已套用名單和適用的快選模式，避免從集合反推模式。單一有效成員時兩種快選可得同一集合，之後改付款人的規則仍按使用者採用的模式。面板未完成的勾選與近似額只作預覽。

### UI 影響分流與交接依據

固定新增支出基準為 `8fc9f94134c66ffd29918014b950894b1007aa86` 的 [baseline-v0.3](../../ui-baseline/expense-create-baseline.md)。基準記錄的固定產品版本是 `f9698f91ba5a64827fe8e6801bb48207c59502d8`。共享表單角色及回饋對照 `c03d313615b23f3d799d6877441a40de3e97ff2c` 的 [共享帳本基準](../../ui-baseline/shared-trip-ledger-baseline.md)，參考 `ledger/collaborator/unlinked` 的 [未連結帳本](../../ui-baseline/previews/shared-trip-ledger/unlinked-ledger-mobile-zh-Hant.png)與 `expense/collaborator/category-options` 的 [共享旅行支出分類](../../ui-baseline/previews/shared-trip-ledger/expense-categories-mobile-zh-Hant.png)（`v6965f376a0504dfe`）。二者均以指定 commit 的畫面與同版預覽核對。011 曾批准的是可點原型的操作流程。原型留存在本 chat 的 `expense-split-prototype.html`，SHA-256 為 `95aafc83896171a70f0c80a13ebeff2e88283918f99a0813dd502792961509f7`。正式設計 v2 已獲使用者確認，適用畫面與雜湊見 [UI 交接](ui/ui-plan.md#設計交付與確認)。

| 範圍／介面 | 分流與理由 | 畫面／路由與固定呈現依據 | 本次行為來源與交接 |
| --- | --- | --- | --- |
| 手機首屏摘要、兩個快選、付款與分攤面板 | **C**。改變欄位順序、新增快選與操作面板，包含待選、預覽與缺漏回饋。 | `/trips/:tripId/expenses/new`。沿用 `expenses/create/default/mobile` [初始預覽](../../ui-baseline/previews/expense-create-default-mobile.png)、`expenses/create/shared/mobile` [共同支出預覽](../../ui-baseline/previews/expense-create-shared-mobile.png)、`expenses/create/shared-actions/mobile` [操作區預覽](../../ui-baseline/previews/expense-create-shared-actions-mobile.png)。新增面板與快選是基準缺口，由 UI owner 在 plan-side 設計索引配置狀態 ID。 | FR-001–010、NFR-001、SC-001–003。交 `/ui-plan`。以 390 × 844 為主要審查尺寸，覆蓋長名、窄視窗、軟鍵盤、缺漏及面板完成／取消。正式設計最小代表狀態為待選首屏、已選首屏、付款單選面板、分攤多選面板。未認領、快選差異、近似／無金額、零人及長名單用必要狀態或行為註記覆蓋。 |
| 桌機付款預設、分攤初始與人均預覽 | **B**。沿用既有區塊順序、內嵌付款單選／分攤多選及預覽位置。 | 同一新增路由。固定基準中的 `expenses/create/default/desktop` [初始畫面](../../ui-baseline/previews/expense-create-default-desktop.png)、`expenses/create/shared/desktop` [共同支出](../../ui-baseline/previews/expense-create-shared-desktop.png) 及 `expenses/create/shared-actions/desktop` [操作區](../../ui-baseline/previews/expense-create-shared-actions-desktop.png)。 | FR-002–003、FR-007、FR-010–011、NFR-003、SC-004。以 1440 × 900 核對既有欄位順序、直接選人與即時預覽，另驗鍵盤及保存。 |
| 桌機分攤區內的兩個快選 | **C**。新增兩個可見操作，只涉及既有分攤區。 | 同一新增路由及上列桌機基準。在既有分攤區用一個代表性設計狀態核對控件位置，並註記可用與選取狀態。 | FR-004–006、FR-011、NFR-003。納入 `/ui-plan` 同一波交接，確認區內位置、選取回饋及焦點順序。底部面板及面板的完成／取消由手機範圍承接。 |
| 已有日期、分類、儲存結果與草稿恢復 | **B**。保留既有控制項、結果語意及返回路徑，表單上方變動可能影響既有狀態在手機上的可見性。 | 同一新增路由與上述操作區預覽。保存結果及恢復由 [既有驗收](../../truth/features/frontend/expenses/pagination-and-save-outcomes.feature)和現況表單共用的結果狀態定位。 | FR-002、FR-010、NFR-002。驗證角色分類、日期操作、草稿恢復、待確認寫入和明確儲存。若要改結果元件的操作或資訊結構，該範圍重新按 C 交接。 |
| API 契約與帳務資料 | **A** 就各自的介面改動而言無新增畫面責任，提供 C 的既有行為輸入。 | 系統介面盤點所列 contract 與 DBML。 | `/api-plan` 與 `/data-plan` 核對影響，交回相應證據與 Truth Delta。 |

C 類設計核對包括點按、Enter／Space、Tab／Shift+Tab、Escape、焦點入場與回到觸發列、固定導覽或軟鍵盤可能遮蔽焦點，以及輔助科技取得選取狀態和人均更新。正式產品的觸控、鍵盤與實機驗收證據依 [測試交付契約](../../../.agents/skills/shared/testing-delivery.md#rule-5---ui-焦點的觸控與鍵盤自查)記錄。

### 分析流程的安排

#### Wave 1｜並行核對既有邊界並交接 Web 設計

- **Web `/ui-plan`**：依已確認的流程、固定基準與 15 個總驗收情境承接 C 類，確認首屏、兩種面板、必填缺漏、鍵盤／觸控及長內容適配。桌機只承接既有分攤區內新增的快選及其回饋，B 類保留上述既有依據與回歸責任。
- **API `/api-plan`**：驗證身分投影、有效名單、分類／幣別、建立與查證是否滿足本輪。重點是快選與面板不需要獨立寫入，以及保存時仍依原契約提供明確有效的成員集合。
- **資料 `/data-plan`**：驗證旅行成員、帳號連結、支出與分攤集合可表達兩端情境的已保存結果，核對精確值、權限查核與操作收據的持久資料邊界。
- **安排理由及依賴**：三方可分別從已確認行為及固定 truth 核對。UI 草案可從現況契約出發，API／資料的相容性檢視可用既有欄位及已定保存旅程，均不必等待其他介面新畫面或新欄位。若任一 owner 發現契約缺口，只暫停依賴該缺口的部分。共用 Truth Delta 由各 owner 交回語意列後序列更新，避免同檔競寫。

### 下游接手範圍

共同 handoff 以 `specs/plans/011-mobile-expense-entry/`、`specs/truth/`、`specs/plans/011-mobile-expense-entry/truth-delta.md` 及上列介面、分流、對照表與固定基準為準。

- **可先準備的範圍** 盤點既有 API／資料 truth 與適用回歸案例，重用現有精確分攤、授權與保存查證驗證。API／資料 owner 已完成核對，各一列 NOOP 已寫入 [Truth Delta](truth-delta.md)。UI owner 已核對原手機 C 類交接。本次補上桌機快選的局部設計交接。桌機保存沿用相同契約與資料，既有 NOOP 判定適用。
- **設計已確認，已解鎖** 手機首屏、底部面板與可見錯誤，以及兩端新增快選的介面層 `/dsl-refine`，以及依賴這些畫面的 `/tasks`。正式 `.pen`、預覽與設計確認見 [UI 交接](ui/ui-plan.md)，完成的前端驗收分配見 [DSL 交接](dsl-refine-review.md)。另依 [UI 交付規則](../../../.agents/skills/shared/ui-delivery.md)保存可取回的設計版本與明確確認。
- **Clarify** 15 個情境共用既有介面與 Wave。本輪未開啟新的澄清；長內容與軟鍵盤的呈現細節由 UI 交接承接。
