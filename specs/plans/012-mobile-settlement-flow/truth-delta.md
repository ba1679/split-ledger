# Truth Delta: 012-mobile-settlement-flow

**Plan Package**: `specs/plans/012-mobile-settlement-flow`
**Truth Root**: `specs/truth`

本輪初始化，後續由各負責流程填寫實際變更。

## /technical-research

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| NOOP | `specs/truth/techstack.md` | 沿用 Web、API、精確金額與分端測試堆疊。 | 手機面板、草稿與成員照片可用既有技術完成。 |

## /api-plan

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/contracts/components/schemas/members.yaml` → TripMember.avatarUrl | 唯讀可選 HTTPS 網址，按旅行成員的有效帳號連結配對；無照片或無連結時省略。 | FR-006，供總覽與收款人選單共用。 |
| MODIFY | `specs/truth/contracts/groups/members.yaml` → listTripMembers、getTripMember | 明列頭像沿用成員讀取權，含未認領協作者、撤權拒絕及既有錯誤碼。 | 釐清頭像讀取邊界與帳務認領的差異。 |

## /data-plan

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/data/data-model.dbml` → trip_members 的頭像讀取投影 | 定義 owner 與 companion 的帳號來源、有效共享範圍、缺圖與解連後的結果。 | FR-006，依成員身分從既有資料重建，無需新增持久欄位或遷移。 |

## /dsl-refine

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | specs/truth/features/frontend/settlement/從旅伴摘要選擇付款與預覽剩餘.feature | 總覽分流、角色、選人、草稿、頭像與指定付款結果 | FR-001～004、006 |
| ADD | specs/truth/features/frontend/settlement/dsl.md | 新增上列情境專用的 23 個步驟契約 | 核對權威安排、成員及草稿 |
| MODIFY | specs/truth/features/frontend/settlement/台灣繁中結算文案.feature | 已平衡幣別文案更新 | FR-005 |
| MODIFY | specs/truth/features/frontend/settlement/dsl.md | 對應摘要斷言改為「TWD 目前無待付款」 | 保留既有分幣判定 |
| ADD | specs/truth/features/backend/members/旅行成員的帳號頭像.feature | 帳號照片配對、撤權讀取 | FR-006 |
| ADD | specs/truth/features/backend/members/dsl.md | 新增 6 個頭像查詢與隔離步驟 | 依成員與帳號連結驗證 |
