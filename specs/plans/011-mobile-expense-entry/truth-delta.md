# Truth Delta: 011-mobile-expense-entry

**Plan Package**: `specs/plans/011-mobile-expense-entry`
**Truth Root**: `specs/truth`

## /technical-research

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| {{TECHNICAL_RESEARCH_ACTION}} | `{{TECHNICAL_RESEARCH_TRUTH_SPEC}}` | {{TECHNICAL_RESEARCH_SUMMARY}} | {{TECHNICAL_RESEARCH_REASON}} |

## /api-plan

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| NOOP | `specs/truth/contracts/openapi.yaml` 及所引用的 groups 與 schemas -> `getTrip`、`listTripMembers`、`listCurrencies`、`listCategories`、`listTripExpenseCategoryOptions`、`createExpense`、`getExpense`、`getSharingOperationResult` | 沿用 `getTrip`／`MyTripAccess`、`listTripMembers`／`isActive`、既有幣別與角色分類、明確付款與分攤集合，以及已驗證帳號的操作收據。 | 現行契約可表達 011 的保存結果。快選模式、面板暫存與近似顯示僅屬 Web，保存時沿用同旅行與有效成員驗證。 |

## /data-plan

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| NOOP | `specs/truth/data/data-model.dbml` -> `trip_members`、`trip_shares`、`expenses`、`expense_shares`、`shared_operation_receipts` | 沿用穩定成員 ID、有效／歷史連結、同旅行外鍵、原幣別金額與精確份額重建，以及原操作收據。 | 面板暫存與快選來源是表單草稿狀態，儲存只寫入既有帳務事實，無需資料遷移。 |

## /dsl-refine

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/features/frontend/expenses/新增支出付款人與分攤.feature` -> `全新支出預設全員均分並預填有效的本人旅行成員` | 核對手機與桌機的新表單資訊順序、付款人預設、全員均分預設及快選可用性。 | 付款人預填依操作者的有效成員身分，分攤預設包含全體有效成員。 |
| ADD | `specs/truth/features/frontend/expenses/新增支出付款人與分攤.feature` -> `快選立即取代表單目前的分攤選擇` | 在兩種裝置核對「僅付款人」與「全員均分」取代原名單、排除停用成員並更新人均額。 | 快選需立即反映於手機摘要或桌機原分攤區。 |
| ADD | `specs/truth/features/frontend/expenses/新增支出付款人與分攤.feature` -> `桌機在表單內更換付款人時依已套用的分攤方式更新` | 桌機改選付款人後，「僅付款人」跟隨新付款人，「全員均分」保留集合。 | 付款人異動依既有分攤意圖更新。 |
| ADD | `specs/truth/features/frontend/expenses/新增支出付款人與分攤.feature` -> `桌機手動分攤立即套用名單並反映快選狀態` | 桌機改勾選後直接套用名單。名單符合「僅付款人」或「全員均分」時顯示對應的已選狀態。更換付款人時保留原手動名單。 | 桌機沿用表單內嵌控制，快選回饋與已選名單一致。 |
| ADD | `specs/truth/features/frontend/expenses/新增支出付款人與分攤.feature` -> `人均預覽依目前金額更新且清除無效金額的舊預覽` | 核對人均額的近似標示、金額更新、零值及清空後移除舊額。 | 預覽須反映當前有效金額與已選人員。 |
| ADD | `specs/truth/features/frontend/expenses/新增支出付款人與分攤.feature` -> `切換幣別沿用原輸入數值並以新幣別預覽` | 切換幣別後核對原輸入數值及新幣別下的人均額。 | 保留原輸入數值是原幣別預覽的驗收條件。 |
| ADD | `specs/truth/features/frontend/expenses/新增支出付款人與分攤.feature` -> `表單儲存會攔截缺漏的人員` | 核對付款人或分攤者缺漏時的修正提示、草稿保留及帳本未新增。 | 缺漏應由對應欄位引導修正。 |
| ADD | `specs/truth/features/frontend/expenses/新增支出付款人與分攤.feature` -> `儲存後帳本採用草稿明確套用的原幣別與人員集合` | 核對保存後的原幣別、金額、付款人與精確分攤集合。 | 帳本需反映使用者送出時確認的選擇。 |
| ADD | `specs/truth/features/frontend/expenses/手機新增支出的底部選人.feature` -> `開啟面板帶入已套用的選擇` | 從手機首屏開啟付款人單選或分攤人多選，還原已套用的選擇與對應預覽，並移入焦點。 | 首屏已套用的草稿是選人面板的起始狀態。 |
| ADD | `specs/truth/features/frontend/expenses/手機新增支出的底部選人.feature` -> `分攤面板勾選即刻更新暫存預覽` | 勾選異動立即重算面板人均額，原表單維持已套用的選擇。 | 使用者要能在完成前核對試選結果。 |
| ADD | `specs/truth/features/frontend/expenses/手機新增支出的底部選人.feature` -> `手機分攤面板完成才將暫選套用到表單` | 完成後關閉面板、回焦原列，首屏顯示已選名單、人均額與對應的快選狀態。 | 「完成」確認的是表單草稿。 |
| ADD | `specs/truth/features/frontend/expenses/手機新增支出的底部選人.feature` -> `手機付款人面板完成才依既有分攤方式更新表單` | 完成後套用暫選付款人、回焦，並依「僅付款人」、「全員均分」或自訂模式更新首屏。 | 補選或改選付款人需保留已確認的分攤意圖。 |
| ADD | `specs/truth/features/frontend/expenses/手機新增支出的底部選人.feature` -> `取消或 Escape 放棄面板暫選並保留原草稿` | 核對按鈕與 Escape 關閉時的回焦、草稿保留，以及重開時仍帶原名單與人均額。 | 取消應可完整放棄暫選。 |
| ADD | `specs/truth/features/frontend/expenses/手機新增支出的底部選人.feature` -> `拒絕完成零人分攤並保留修正入口` | 零人時保留空預覽，嘗試完成後面板保持開啟並提示至少選一位。 | 使用者要能留在面板修正選擇。 |
| ADD | `specs/truth/features/frontend/expenses/手機新增支出的底部選人.feature` -> `手機分攤面板可用鍵盤操作暫選` | 以 Space 切換已聚焦的分攤選項並核對預覽和可見焦點。 | 支援在手機版型使用鍵盤調整分攤。 |
| ADD | `specs/truth/features/frontend/expenses/dsl.md` -> `新增支出付款人、分攤快選與手機底部選人` 中的裝置、身分、表單前態與分攤語句 | 新增真實裝置與身分前態、既有表單欄位、內嵌快選與手選，以及可見的付款人、分攤和版面斷言。沿用根 DSL 的「使用者開啟新增支出表單」。 | 共用 feature 需要同一套參數，依裝置定位手機摘要或桌機原控制。 |
| ADD | `specs/truth/features/frontend/expenses/dsl.md` -> `新增支出付款人、分攤快選與手機底部選人` 中的金額、幣別與儲存語句 | 定義金額與幣別獨立操作、必填缺漏提示，以及以真實 API 讀回帳本和精確份額。 | 可見預覽與已保存的帳務結果各有獨立斷言。 |
| ADD | `specs/truth/features/frontend/expenses/dsl.md` -> `新增支出付款人、分攤快選與手機底部選人` 中的手機面板語句 | 定義開啟、暫選、完成、取消、Escape、面板預覽及焦點斷言。 | 明確區分面板暫選與表單狀態，讓鍵盤及觸控操作可被驗證。 |
