# 011 新增支出｜UI 設計與畫面交接

## 介面範圍與模式

- 一般設計模式。交付範圍為本 package 的 `ui/`。
- 正式路由為 `/trips/:tripId/expenses/new`，行為來源為 [spec.md](../spec.md)、[plan.md](../plan.md)、[手機總驗收](../features/acceptance/手機新增支出與分攤確認.feature)與[桌機總驗收](../features/acceptance/桌機新增支出與分攤確認.feature)。
- C 類涵蓋手機首屏摘要、兩種底部選人面板及手機、桌機的快選。桌機使用現有表單與內嵌名單。B 類以既有人員控制、預覽、日期、分類及保存行為做回歸。[API 與資料核對](../truth-delta.md)記錄沿用的契約。

## 固定基準與本次差異

### v2 動筆前現況核對

2026-12-07 以遠端 `origin/main` 與本機 `main` 相符的 `c990be8b8583373fdd0a62385aa7e3005d28dc3c` 為目標產品版本。使用 Playwright 1.64.1、Chromium 156.0.8078.4、繁體中文和隔離測試帳本，以同一新增路由 `/trips/:tripId/expenses/new`、擁有者小旅人、390 × 844 與 1440 × 900 的條件比對原基準及現行 UI。共同支出對照使用夜市點心、JPY 2000、2027/03/11、餐飲、小旅人與小安兩人分攤；手機設計額外以既有原型的 TWD 600 示範快選和面板。初始日期會隨擷取日期改變。兩組產品擷取均通過，未對測試帳本儲存新支出。

| 裝置 | 11 月固定基準 | 最新 main 同條件產品證據 | 落差與 v2 校正 |
| --- | --- | --- | --- |
| 手機 390 × 844 | [初始表單](../../../ui-baseline/evidence/expense-create-default-mobile-product.png) · [共同支出](../../../ui-baseline/evidence/expense-create-shared-mobile-product.png) | [初始](evidence/main-mobile-initial.png) · [共同支出](evidence/main-mobile-filled.png) · [操作區](evidence/main-mobile-actions.png) · [環境](evidence/main-mobile.json) | 補上現行旅帳頁首與三項底部導覽，對齊現行表單起點、支出金額字重、欄位文案。011 差異限於金額後的摘要、分攤快選及底部選人。 |
| 桌機 1440 × 900 | [共同支出](../../../ui-baseline/evidence/expense-create-shared-desktop-product.png) · [分攤操作區](../../../ui-baseline/evidence/expense-create-shared-actions-desktop-product.png) | [初始](evidence/main-desktop-initial.png) · [共同支出](evidence/main-desktop-filled.png) · [操作區](evidence/main-desktop-actions.png) · [環境](evidence/main-desktop.json) | 校正側欄的旅行總覽、擁有者頁尾及現行金額欄呈現。用同一捲動位置核對分攤區，兩顆快選是唯一新增控件；勾選、人均預覽與儲存列隨其新增高度順移。 |

新版導覽的可編輯結構取自共享帳本 v0.6 Pencil 畫面的手機導覽 `v6726af21f95ff48a`、桌機側欄 `v6a39fc48e9255949` 及品牌 `v6ed830539ecd1f8b`，再依本次實際擷取的擁有者狀態校正頁尾與顏色。舊新增支出基準只作可追溯參考，沿用區塊由目標產品畫面核對。

### 固定基準來源

- [新增支出 baseline-v0.3](../../../ui-baseline/expense-create-baseline.md)固定於 repo commit `8fc9f94134c66ffd29918014b950894b1007aa86`，並引用產品版本 `f9698f91ba5a64827fe8e6801bb48207c59502d8`。v1 曾以該 commit 的 `specs/ui-baseline/split-ledger.pen` 與同版預覽作底稿。v2 以本節動筆前現況核對校正沿用部分。
- 手機沿用原返回入口、頁首、金額、日期、分類與底部導覽，將付款及分攤摘要放到金額下方。日期、分類和原表單的儲存操作可向下捲動。桌機保留側欄、欄位順序、成員名單、既有預覽與儲存列，兩顆快選放在分攤標題和勾選名單之間。
- [共享帳本基準](../../../ui-baseline/shared-trip-ledger-baseline.md)固定於 `c03d313615b23f3d799d6877441a40de3e97ff2c`，參考 `ledger/collaborator/unlinked` 與 `expense/collaborator/category-options`。手機底部面板是本輪設計，既有基準沒有對應畫面。
- 畫布重用固定基準的輸入、日期、按鈕、單選與勾選元件，側欄、導覽與品牌取自較新的共享基準。兩種快選視覺狀態在畫布中共用。字體使用原 `Noto Sans TC` 與綠色、墨色、米白色調。選中快選及勾選列以勾號和邊線補足顏色提示。
- 帳務與角色依[現有分攤規格](../../../truth/features/frontend/expenses/shared-expenses-and-share-display.feature)及[共享成員記帳](../../../truth/features/frontend/expenses/共享記帳與已連結帳務.feature)承接，手續狀態依[保存結果查證](../../../truth/features/frontend/expenses/pagination-and-save-outcomes.feature)。

## 設計交付與確認

- 設計版本 `v2`，[可編輯 Pencil 檔](expense-entry-v2.pen)，SHA-256 `9b926f6f0b93ab72514af26fcd80ae4ea15f63c92923ccc7dde4c2c261d29d1b`。
- 手機 **390 × 844**，桌機 **1440 × 900**。下表 PNG 皆由同一份設計內容輸出。
- **確認狀態 `approved`**。2026-12-07，本 chat 使用者回覆「v2 這版可以，幫我記錄設計確認」，確認本節所標明雜湊的 v2 與下表 7 個 frame。範圍為手機首屏摘要、付款人／分攤者底部面板及其操作列，以及桌機既有分攤區的兩個快選。先前「這版流程可以」仍是原型互動的確認依據。依本次使用者指示，已清理 011 的 v1 Pencil 檔與 v1 預覽。
- 會改變欄位順序、入口、資訊層級、選擇生效時機或版面責任的調整，須先更新對應稿及交接。設計確認只提供後續介面細化的依據。

## 畫面交接索引

下列畫面共用 `/trips/:tripId/expenses/new` 與 `ExpenseForm`。手機對應總驗收 1–11，桌機對應 12–15。實作任務見 [tasks.md](../tasks.md)，正式產品驗收見 [validation.md](../validation.md)。

| 畫面／狀態 ID | 基準 frame → v2 frame | 預覽與代表資料 | 驗收重點 |
| --- | --- | --- | --- |
| `expenses/create/011/mobile/initial` | `fpiar` → `L7o66Z` | [原首屏設計](previews/v2/mobile-initial.png)，小安本人，空金額 | 付款、分攤、快選先於日期與分類。現行初始狀態依下方表單註記預設全員均分。 |
| `expenses/create/011/mobile/all` | `c01mB` → `pAP0E` | [全員均分首屏](previews/v2/mobile-all.png)，TWD 600 | 三人均分每人 TWD 200，快選呈選取狀態。 |
| `expenses/create/011/mobile/payer-sheet` | 手機共同支出基準延伸 → `M92Cl` | [付款人面板](previews/v2/mobile-payer.png)，小安已選 | 單選與明確的「取消」「完成」。 |
| `expenses/create/011/mobile/share-sheet` | 手機共同支出基準延伸 → `k9C29` | [分攤者面板](previews/v2/mobile-split.png)，暫選小美、小宇 | 勾選後面板即時顯示每人 TWD 300。背景仍代表面板開啟前的已套用狀態。 |
| `expenses/create/011/mobile/custom-save` | `A6z1TP` 的操作區責任 → `nr5pf` | [套用後向下捲動](previews/v2/mobile-custom-save.png)，scrollY 190 | 小安付款，小美與小宇各 TWD 300。原日期、分類與儲存動作可達。 |
| `expenses/create/011/desktop/all` | `XKz6N` → `eZgpO` | [桌機整體版面](previews/v2/desktop-form.png)，同基準 JPY 2000 | 保留日期、分類、付款與分攤的原有順序，快選放在分攤名單上方。 |
| `expenses/create/011/desktop/split` | `zQocB` → `tQGeT` | [桌機分攤與儲存](previews/v2/desktop-split.png)，scrollY 274 | 兩人各 JPY 1000，既有預覽與儲存位置相對順序一致。與現行產品截圖使用同一捲動位置。 |

## 行為與畫面註記

### 表單與快選

- 新草稿只在本人確為有效旅行成員時預填付款人。未認領或連結成員已停用時，手機摘要顯示「選擇付款人」，桌機付款人名單留空，「僅付款人」不可用。有效成員名單就緒後預設全員均分。恢復草稿依已套用的選擇及適用模式呈現。
- 按「僅付款人」立即選當前付款人，改付款人時會同步更新分攤者。按「全員均分」立即選有效旅伴。手機確認手動選擇或桌機手動改勾選後，只有付款人時顯示「僅付款人」已選，選滿全體有效成員時顯示「全員均分」已選。手動名單只隨勾選變更，按鈕依目前名單與付款人更新。
- 金額、幣別或人數改變就以原幣別更新預覽。金額空白、無效或零人時收起舊的人均金額。有尾差時標示「約」，例如每人約 JPY 33.33。精確帳務依原金額分攤。
- 讀取名單或幣別時採既有載入及重試狀態，待適用資料就緒才可選擇。必填錯誤標在相應欄位或選擇入口，保留其餘輸入。名單變動導致舊選擇失效時提示重選。保存待確認沿用原草稿及查證。

### 手機底部面板及適配

- 付款人是單選，分攤者是多選。面板開啟時帶入已套用選擇，焦點進入面板。分攤面板預覽只依當下的暫存勾選計算。
- 「完成」套用有效選擇並回到表單原處。「取消」與 Escape 丟棄面板暫存。關閉後焦點回到觸發列。嘗試完成零人分攤時保留面板，在名單下方提示「請選擇至少一位分攤者」，並提供補選路徑。儲存支出是表單中的獨立動作。
- 窄手機或放大文字時，摘要可換行，長名單可以部分姓名加總人數顯示，完整姓名留在面板。面板可捲動名單，操作列維持可達。按鈕與名單列以至少 44 px 可點區為設計目標。軟鍵盤或固定導覽不能完全遮住目前焦點。減少動態效果時可直接顯示面板。
- 鍵盤可用 Tab／Shift+Tab 導覽、原生單選或多選鍵操作、Enter／Space 啟用控制、Escape 取消面板。焦點可見。控制項有可辨識名稱及選取狀態，人均更新可由輔助科技讀取。桌機保留內嵌操作，快選跟隨分攤區的既有順序。

## Prototype 選用與問題決策

- 本輪選擇不製作新原型。此前的 `expense-split-prototype.html` 已回答快選、暫存及人均預覽的操作問題。原型 SHA-256 `95aafc83896171a70f0c80a13ebeff2e88283918f99a0813dd502792961509f7`，入口在本 Codex chat。它使用示範旅行與記憶體狀態，儲存為模擬回饋。使用者已回覆「這版流程可以」，適用於手機互動的需求決定。
- 舊原型的 Playwright 觸控及回焦紀錄不作為 v2 或正式產品的測試結果。正式桌機與手機畫面使用上表的可編輯設計和同版預覽確認。

## 實作與驗收交接

- 代表畫面已用 Pencil CLI 重開及輸出，人工核對 7 張同版預覽的金額、區塊順序、分攤預覽與操作可見性。預覽中的新增表單是可捲動視窗，首屏下緣的延伸內容由操作區預覽補足。
- 手機先在 Chromium 代表尺寸驗主要觸控旅程，WebKit 核對開關面板、回焦及可見範圍。桌機用相同桌機尺寸核對欄位順序、快選與人均更新，以鍵盤驗原名單、按鈕及儲存。畫面與正式程式的同版比對、實體手機軟鍵盤、VoiceOver 與正式鍵盤／觸控測試皆待實作。依[測試交付契約](../../../../.agents/skills/shared/testing-delivery.md#rule-5---ui-焦點的觸控與鍵盤自查)記錄結果，桌機完整排版、長內容及輔助科技保留集中人工驗收。
- 本次 checkpoint 為 v2 正式設計已確認，可承接相依的 `/dsl-refine` 和 `/tasks`。前端規格與驗證分工見 [DSL 交接](../dsl-refine-review.md)。目前分支 `main`，HEAD `c990be8`，011 規格工作尚未提交。資源採 16 GiB 單一設計工作、Pencil CLI 0.3.19 headless，匯出程序與獨立 Playwright runner 已退出，測試資料庫服務已停止。
- 產品完成並通過同版驗收後才可回填現況基準，依共用交付規則保存驗收與獨立核對證據。
