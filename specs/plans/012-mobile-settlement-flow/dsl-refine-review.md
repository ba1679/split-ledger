# 手機結算介面驗收交接

2026-12-07 已確認的 v2 畫面、固定基準與兩張流程預覽見 [UI 設計紀錄](ui/ui-plan.md)。本輪以靜態稿及互動註記為準。

| 業務驗收規則 | 介面驗收與畫面位置 |
| --- | --- |
| 付款人與原幣入口 | 前端結算「從旅伴摘要選擇付款與預覽剩餘」。唯一一筆從 w3E9ZH 直達 j0qHi；多筆從 dScfH 開 YUvjU，選定收款人後到 Pgf5H。 |
| 已平衡文案 | 前端結算「台灣繁中結算文案」核對總覽分幣摘要「TWD 目前無待付款」。 |
| 旅伴辨識 | 前端總覽及 YUvjU 核對照片、姓名及缺圖首字。後端成員「旅行成員的帳號頭像」核對同名成員的帳號連結和撤權後的旅行存取。 |
| 認領資格 | 前端總覽核對擁有者代登、已認領者僅登記自己應付、未認領者查看。 |
| 草稿預覽與取消 | j0qHi、Pgf5H 金額欄下方顯示所選安排及原幣剩餘。改額即更新、無效即清除、取消保留原帳。 |
| 原幣最小單位 | 前端 settlement-payments-and-save-outcomes.feature 與後端 settlement-payments-and-adjustments.feature 承接足額、超額、無法再支付的尾差及保存結果。 |
| 保存結果未明 | 前述前端保存情境及後端 payment-history-reconstruction-and-transaction-consistency.feature 承接查證與原次交易一致性。 |
| 版本或權限變動 | 前述結算介面情境承接過期安排；共享存取回歸亦參照 shared-arrangement-payment.spec.ts。過期或撤權不得新增本次付款。 |

前端與後端的步驟契約各自位於 settlement/dsl.md、members/dsl.md，實際檔案路徑見 [異動清單](truth-delta.md)。自動化以手機尺寸涵蓋單筆點按、多筆選人、取消焦點還原與鍵盤改額。實作後集中人工核對桌面鍵盤、手機觸控與 VoiceOver，包含面板焦點邊界、原欄位焦點、長姓名、捲動與底部按鈕可達性。本輪僅驗證規格。

/api-plan 已定義 TripMember.avatarUrl 與缺圖省略規則。/data-plan 已確認可由現有資料重建，角色對應與解連生命週期見 [成員資料模型](../../truth/data/data-model.dbml)。/bdd 可依相依條件選定單一介面 feature 接手；更新繁中文案時一併調整 taiwanese-copy.ts 與 owner-overview-feedback.spec.ts 的舊斷言。[技術研究](research.md) 已完成，可接續 /tasks。
