# 012 手機結算流程｜系統分析

## 專案結構與依據

以本目錄的 [規格](spec.md) 與 [手機驗收旅程](features/acceptance/mobile-settlement-flow.feature) 為行為依據。現況固定於產品庫 `c990be8b8583373fdd0a62385aa7e3005d28dc3c`。[技術研究](research.md) 已核對現有程式、[技術堆疊](../../truth/techstack.md) 與契約。手機採底部收款人面板，見已確認的 [v2 手機設計](ui/ui-plan.md)。

## 系統介面盤點

| 介面 | 現有責任與定位 | 012 影響 |
| --- | --- | --- |
| Web 帳本與結算（前端） | apps/web/src/features/trips/TripLedger.tsx 顯示成員分幣淨額；settlement/TripSettlement.tsx 列出目前安排；settlement/SettleArrangement.tsx 綁定所選安排並記錄實付 | FR-001～004。總覽以目前可登記安排決定入口；新選擇步驟與既有結算頁共用指定安排表單。此處的 settlement 路徑均相對於 apps/web/src/features。 |
| 旅行存取、結算與查證（後端） | 旅行角色、連結成員、同行者、幣別與結算讀取已有所需資訊。結算命令重新驗證付款資格、安排與帳務版本；單筆結清及單筆還款可供查證 | FR-002～004。現行讀寫契約足以支援新入口與草稿預覽；以撤權、版本改變、回應遺失覆驗。見[結算契約](../../truth/contracts/groups/settlement.yaml)、[還款契約](../../truth/contracts/groups/repayments.yaml)。 |
| 實付與結清紀錄（資料庫） | repayments 保存現金事實，settlements 與 settlement_adjustments 保存完整結清及差額，旅行維護帳務版本 | FR-004、SC-003。選收款人、預覽、取消均零寫入；現行模型可表達兩種保存結果。見[資料模型](../../truth/data/data-model.dbml)。 |

## 畫面分流與固定基準

下表 ID 屬上述 commit 的 `specs/ui-baseline/split-ledger.pen`。各 ID 的中英文、手機與桌機預覽及產品截圖可從[共享旅行基準索引](../../ui-baseline/shared-trip-ledger-baseline.md)取回。

| 畫面／狀態 | 現況 → 本次行為 | 分流與驗證 |
| --- | --- | --- |
| 旅行總覽 /trips/:tripId，參考 ledger/collaborator/linked | 純摘要 → 以同旅行、付款人成員 ID、原幣別及操作資格篩選目前安排。零筆留在摘要；一筆直接開表單；多筆顯示可選收款人及各筆金額。 | C，新入口與收款人選擇需設計。先核對[總覽基準](../../ui-baseline/trip-ledger-overview-baseline.md)與[已連結摘要](../../ui-baseline/previews/shared-trip-ledger/linked-ledger-mobile-zh-Hant.png)。已平衡的基準畫面只提供布局參考，新選擇狀態另行設計。 |
| 記錄實付 /trips/:tripId/settlements/new，settlement/collaborator/record-payment | 現有表單帶入安排及可編輯金額 → 有效部分實付時即時呈現本次實付、收款人與預計剩餘。總覽及結算頁兩個入口均應成立。 | C，新增送出前資訊，需區分草稿、結果未明及已保存。見[原表單](../../ui-baseline/previews/shared-trip-ledger/payment-form-mobile-zh-Hant.png)與[保存後狀態](../../ui-baseline/previews/shared-trip-ledger/payment-partial-mobile-zh-Hant.png)。 |
| 分帳結算 /trips/:tripId/settlement、未認領總覽、既有保存與查證 | 沿用全部安排、實付歷史、唯讀檢視、認領提示與結果查證；由舊入口進入也能預覽。 | B，驗證前後銜接。參考 settlement/collaborator/arrangements、ledger/collaborator/unlinked、settlement/collaborator/partial-payment。獨立還款表單另有超付規則，本旅程走指定安排。 |

## 權限及帳務行為

| 操作者（有效旅行） | 能查看與登記的範圍 |
| --- | --- |
| 擁有者 Amy | 可替任何付款人登記目前安排；入口仍綁定選中的付款人與幣別。 |
| 已認領的 Bob | 可看全旅行安排，僅在自己連結的啟用成員為付款人時登記。作為收款人只可查看對方付款。 |
| 未認領的 Carol | 總覽顯示認領提示，既有結算頁可唯讀查看；無可登記安排。 |

1. **找款項。** 摘要是淨額；實際可付款筆數與應付額來自當前簡化設定下的安排。即使名字相同或另一幣別也欠同一人，選項都必須指向正確安排。
2. **核對草稿。** Bob 的日圓摘要是 12,000；其中欠 Amy 8,000、Dana 4,000。選 Amy 並輸入 5,000 時，以該筆原幣精確應付計算剩餘 3,000。改為 6,000 即顯示 2,000。清空、零或輸入精度錯誤時清除舊預覽；離開草稿不會增加還款。現有共用 classifyArrangementPayment（packages/shared/src/arrangement-payment.ts）已回傳精確剩餘與部分付款判定，前後端可沿用同一規則。
3. **保存。** 剩餘達一個現行最小貨幣單位，僅保存一筆實付，保留剩餘欠款。足額、超付、剩餘不足最小單位走既有完整結清及成對差額。例如精確應付 100/3 日圓、實付 33 日圓即結清。輸入精度與儲存尺度依原幣規則處理，畫面取整不參與判定。
4. **處理變動。** 權限與帳務以保存當下為準。共享失效時拒絕，已結清或版本改變時提示重載；不能把舊草稿套在其他安排。回應遺失時保留原操作識別，部分付款核對原還款、完整結清核對原結清紀錄；暫時查無結果維持待確認，不重送。

## 分析 Wave 與交接

交接位置為本 plan package、`specs/truth/` 與本包的 [truth-delta.md](truth-delta.md)。

- **成員頭像（FR-006）**：成員讀取契約已定案。TripMember.avatarUrl 為可選 HTTPS 網址；未連結、解除連結或無照片時省略。owner 與有效共享成員（含未認領者）可讀。網址在裝置載入失敗時，畫面同樣回退至姓名首字。/data-plan 已核對 auth.user.image、有效共享的成員唯一索引及退出時的解連交易。既有資料可直接投影，無需 migration 或回填。[成員資料模型](../../truth/data/data-model.dbml) 定義兩種角色的查找路徑。實作時驗收同名、缺圖與撤權；真實 Google 登入取得照片及裝置載入失敗的回退仍待驗證。下列 Wave 1 的既有契約涵蓋範圍限於結算帳務。

- **Wave 1：API 與資料契約核對。** /api-plan 負責讀取範圍、寫入授權、版本及查證；/data-plan 負責精確金額、部分還款與完整結清的一致性。既有契約與模型已涵蓋驗收，兩項可平行沿用；目前未辨識需新增的端點、資料欄位或遷移。現有權限與帳務案例可先盤點為回歸依據。
- **Wave 2：Web 互動設計。** /ui-plan 承接上表兩個 C 類範圍，依 Wave 1 已定位的角色、可登記安排及精確付款分類設計。交付時核對單筆、選收款人、草稿修改／取消，以及由草稿進入保存／查證的狀態。NFR-001 需能循觸控與鍵盤完成同一旅程；金額更新保有編輯焦點，固定導覽不得完全遮住焦點。原流程 B 類依基準回歸。
- **後續就緒範圍。** 手機設計 v2 已確認；介面規格與後續依賴見 [DSL 細化交接](dsl-refine-review.md)。
