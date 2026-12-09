# Plan 012 手機結算與旅伴頭像技術研究

2026-12-08 核對產品基準 `c990be8`、[驗收情境](features/acceptance/mobile-settlement-flow.feature)、[v2 手機設計](ui/ui-plan.md) 與[介面驗收交接](dsl-refine-review.md)。下列程式位置相對於 repository 根目錄。

## 從總覽開啟指定安排

- **Decision**　保留 TripLedger 的旅行存取、成員與結算查詢。總覽用目前安排的 debtorMemberId 與 currencyCode 找候選，再套用登記資格。擁有者可代登，協作者限自己連結的啟用付款人，未認領者沿用提示。零筆顯示摘要，一筆帶 arrangementKey 直接進表單，多筆用 FormDialog 呈現底部收款人面板，每列帶收款人、幣別及該筆金額。選定後走與結算頁相同的路由。
- **Rationale**　`apps/web/src/features/trips/TripLedger.tsx` 的 LedgerBalances 已同時取得淨額和安排，但目前只畫摘要列。`apps/web/src/features/settlement/TripSettlement.tsx` 已以編碼後的 arrangementKey 導向 settlements/new。`apps/web/src/components/FormDialog.tsx` 已處理初始焦點、Tab 邊界、Escape 和關閉後還原焦點。仍需新增可操作的摘要列、面板內容與手機樣式。在 trips/messages.ts 將繁中 balancedCurrency 改為「{{currency}} 目前無待付款」，保留原分幣判定。
- **Alternatives considered**　從淨額推算收款人會遺失簡化後的安排與每筆金額。另建總覽專用付款頁會重複維護權限、表單及查證邏輯。

## 實付草稿沿用精確金額分類

- **Decision**　在 SettleEditor 每次有效正額輸入時保留分類的完整結果。僅在可編輯的部分付款草稿顯示所選收款人、原幣實付及 remainingAmount。空白、零、精度錯誤時清除預覽；足額、超付與不足一個可支付單位的尾差沿用結清操作。取消草稿零寫入。
- **Rationale**　`apps/web/src/features/settlement/SettleArrangement.tsx` 已用 prefillArrangementPayment 預填，並以 parseMoney 和 classifyArrangementPayment 判斷按鈕文案，目前僅保留 partial。`packages/shared/src/arrangement-payment.ts` 已用 BigInt 分子、分母與尺度計算精確餘額。例如 Bob 欠 Amy JPY 8,000、Dana JPY 4,000，選 Amy 並輸入 5,000 時預覽 3,000；Dana 的安排維持 4,000。
- **Alternatives considered**　用畫面顯示值相減會在循環分數或歷史尺度上產生不同結論。逐次輸入呼叫 API 會使草稿依賴網路回應順序。

## 保存及查證由既有命令負責

- **Decision**　沿用同一 SettleArrangement 編輯器與提交命令。開表單後固定原安排、精確應付與版本；保存中、已保存、結果未明或安排過期時結束草稿預覽。後端在寫入時重新檢查存取、付款人及安排。
- **Rationale**　現有 save、verify、matchesRecord 與 partialResult 保留原命令的結清 ID、還款 ID；回應遺失可核對原結清或部分還款，暫時查無紀錄時保留待查證狀態。這條路徑同時服務總覽和原結算頁。[結算契約](../../truth/contracts/groups/settlement.yaml)
- **Alternatives considered**　重送新付款可能重複入帳。從最新淨額反推保存成功無法辨別是哪一筆交易造成變動。

## 頭像由授權後的旅行成員讀取提供

- **Decision**　清單與單筆 GET 在同一授權快照解析可選 avatarUrl。owner 由旅行 owner_id 找 auth.user；同行者依同旅行、同 owner、linked_member_id 與 ended_at 為空的共享關係，透過 account_id 取得 auth.user.image。缺目前連結或缺有效 HTTPS 網址時省略欄位。兩個畫面共用照片與首字呈現，保留 displayName；圖片載入失敗時就地顯示首字。
- **Rationale**　Better Auth 的 Google 設定已有 overrideUserInfoOnSignIn，資料庫已有可空的 image、有效連結唯一索引與退出時的解連交易。`apps/api/src/modules/members/index.ts` 的 Member 回應 schema、讀取投影與 Web 的 `features/members/types.ts` 尚缺照片欄位。清單宜在既有交易中批次配對，保留無照片列、原排序與同名識別。成員寫入沿用原請求格式；共用回應 schema 的建立／更新路徑須核對回應一致性。有效但未認領的協作者仍可讀，撤權後拒絕整次讀取。[欄位契約](../../truth/contracts/components/schemas/members.yaml) · [資料模型](../../truth/data/data-model.dbml)
- **Alternatives considered**　依姓名或電郵提示配對會串錯同名旅伴；複製照片到旅行成員表需要同步換照與解連。既有讀取模型足以支援，不需 migration、照片服務或額外 Google API。

## 按端驗證

- **Decision**　沿用現有 BDD runner。後端以 Playwright Test、playwright-bdd、APIRequestContext 與隔離 PostgreSQL 驗成員清單和單筆、同名、缺圖、解除連結與拒絕存取。前端以 Playwright Test 和 playwright-bdd 在手機 Chromium 驗單筆、多筆、草稿與取消，再用鍵盤驗選人、Escape 回原列與編輯焦點。Vitest 沿用 `packages/shared/tests/arrangement-payment.test.ts` 的精確分類回歸。
- **Rationale**　現有 shared-arrangement-payment.spec.ts 涵蓋共享付款；更新繁中文案時同步對齊 settlement/taiwanese-copy.ts 與 owner-overview-feedback.spec.ts。用受控照片測成功與載入失敗，另以真實 Google 登入確認照片來源。實作後集中檢查桌面、手機觸控、長名與 VoiceOver；本輪是程式與契約核對，尚無新版執行結果。
- **Alternatives considered**　只模擬前端 API 無法驗證照片與旅行的隔離；每種金額都走跨裝置 E2E 會重複驗證相同純函式。

## 交給 /tasks

可依成員投影與型別、總覽分流與面板、共用表單草稿三個範圍排工作。照片呈現依賴成員讀取欄位；選人與草稿可先使用同一組旅行與安排資料驗收。保存查證、撤權與精確尾差列為回歸。沿用[既有技術堆疊](../../truth/techstack.md)，無新增技術的 Setup 工作。
