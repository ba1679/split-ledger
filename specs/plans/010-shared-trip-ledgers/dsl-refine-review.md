# Plan 010｜介面規格交接

## Acceptance 對照

| Acceptance | 已寫入的介面 feature | 前端續跑點 |
| --- | --- | --- |
| 邀請加入與帳本存取 | 後端 [旅行邀請與授權](../../truth/features/backend/sharing/旅行邀請與授權.feature)、[旅行共享存取隔離](../../truth/features/backend/account/旅行共享存取隔離.feature) | C 類邀請接受與登入返回、清單入口、換帳號時清除舊畫面。英文鍵盤、螢幕閱讀器、複製連結與狀態宣告集中人工驗收。 |
| 共同記帳與編修權限 | 後端 [共享支出寫入](../../truth/features/backend/expenses/共享支出寫入.feature)、[旅行共享存取隔離](../../truth/features/backend/account/旅行共享存取隔離.feature)；前端 B 類 [共享記帳與已連結帳務](../../truth/features/frontend/expenses/共享記帳與已連結帳務.feature) | B 類涵蓋原欄位、未分類的保存與既有詳情。C 類支出編修入口、版本衝突、草稿及待查證回饋。交通分類的讀取已覆蓋；新增支出能否選用該分類仍待產品決策。 |
| 認領既有同行者 | 後端 [同行者認領與個人帳務](../../truth/features/backend/sharing/同行者認領與個人帳務.feature)；前端 B 類 [共享記帳與已連結帳務](../../truth/features/frontend/expenses/共享記帳與已連結帳務.feature) | B 類涵蓋已連結的原個人花費摘要、應收應付和分類分析。C 類候選、核准、拒絕、未連結提示與競爭結果。 |
| 結束共享與旅行生命週期 | 後端 [共享結束與旅行生命週期](../../truth/features/backend/sharing/共享結束與旅行生命週期.feature)、[旅行共享存取隔離](../../truth/features/backend/account/旅行共享存取隔離.feature)、[共享支出寫入](../../truth/features/backend/expenses/共享支出寫入.feature) | C 類移除、退出、撤回確認、失效舊頁與原邀請提示、重新加入及認領。 |

## 畫面與驗證

| 分流 | 畫面與資訊位置 | 固定依據 |
| --- | --- | --- |
| B | 新增支出的現有金額、付款人、分攤者及未分類欄位；帳本支出詳情的付款人與個別份額 | [基準 v0.3](../../ui-baseline/expense-create-baseline.md) 的 `expenses/create/shared` 手機 `c01mB`、桌機 `XKz6N`；詳情沿用 [plan](plan.md#ui-影響分流與交接依據) 指定的固定產品版本與現有 feature。 |
| B | 帳本總覽的個人花費與應收應付；分析頁的既有個人圖及分類明細 | [基準 v0.5](../../ui-baseline/trip-ledger-overview-baseline.md) 的 `ledger/main` 手機 `j4FlQR`、桌機 `K4fUl`；分析沿用 [plan](plan.md#ui-影響分流與交接依據) 指定的固定產品及 [分類分析 feature](../../truth/features/frontend/expenses/分類分析入口與數值.feature)。 |
| C | 邀請登入返回、旅行清單共享標記、帳本未連結狀態、認領與審核、共享管理及退出 | [d5 畫面索引](ui/ui-plan.md) 的邀請接受、共享旅行清單、共享成員帳本、擁有者／成員同行者、共享與邀請，涵蓋手機／桌機與繁中／英文。入口方向已確認。d5 右側低顯著 danger 退出、確認對話框及其他本版可見狀態仍待確認。 |
| C | 支出編修入口、舊版本衝突與查證回饋 | [分流和固定產品依據](plan.md#ui-影響分流與交接依據) 及 [d5 共用狀態](ui/ui-plan.md)。細化時核對既有支出清單、詳情與編修表單的位置。 |

同一旅程沿用兩裝置，已確認的資料性斷言使用相同 fixtures。完整桌機排版、英文長文案、鍵盤焦點、螢幕閱讀器與同裝置切換帳號的資料清除集中驗收，沿用 d5 確認版本。邀請同帳號跨裝置返回與切換到不同帳號的授權邊界，已有後端 session 及資源隔離案例。互動原型依 [UI 交接](ui/ui-plan.md) 註記為不適用。

## 續跑

- 已定案的後端及 B 類前端可交給 `/tasks` 排入實作；使用 `/bdd` 可從指定的單一 feature 或明確規則開始。新增 feature 尚未接 StepDef 或執行應用程式驗收。
- d5 確認後，補 C 類前端 feature、DSL、同裝置換帳號快取驗收與跨裝置旅程，再交接相依 tasks。
- 分類範圍確認後，回交 API／資料 owner 並補分類的讀寫與隔離案例。邀請自動到期沿用 spec 的待定處理。
- 成員編修所有支出與所有成員可讀的變更歷史留待後續 spec。本輪支出建立者、版本及操作回執仍依目前契約驗收。

## 2026-12-04 確認後增量

- 分類沿現有表單選擇器。後端 [旅行分類選項](../../truth/features/backend/expenses/共享支出的旅行分類選項.feature) 依 API 與 DBML 串接同旅行來源。
- [C 類 Web 驗收](../../truth/features/frontend/sharing/共享邀請與旅帳協作.feature) 對應 d5 的邀請入口、共享旅行清單、共享與邀請、擁有者／成員同行者、帳本未連結。支出詳情與本次操作查證沿原位置。畫面 IDs 及雙語預覽見 [核准版索引](ui/ui-plan.md)。
- 本地自動驗證使用真 API、測試 Google 提供者、隔離 PostgreSQL。兩個真實 Google 帳號及鍵盤、VoiceOver 保留集中人工驗收。
