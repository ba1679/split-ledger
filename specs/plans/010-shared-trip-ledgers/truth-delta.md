# Truth Delta: 010-shared-trip-ledgers

**Plan Package**: `specs/plans/010-shared-trip-ledgers`
**Truth Root**: `specs/truth`

## /technical-research

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/techstack.md` -> 多帳號共享旅行帳本／邀請與帳號確認 | 沿用 Better Auth Google 身分與同源 session，邀請憑證及接受狀態由現有 API 和資料庫管理。 | 驗證指定 Google 帳號，並以穩定帳號保存授權。 |
| ADD | `specs/truth/techstack.md` -> 多帳號共享旅行帳本／旅行級授權與帳務 | 授權範圍、同行者連結及支出建立者分開持有，沿用現有精確帳務。 | 支援加入即記帳、後續認領及保留原帳務。 |
| ADD | `specs/truth/techstack.md` -> 多帳號共享旅行帳本／共享修改一致性 | 延用旅行鎖序與一致快照，採支出版本及持久操作查證。 | 確定撤權與寫入的生效順序，避免覆蓋及重複記帳。 |
| ADD | `specs/truth/techstack.md` -> 多帳號共享旅行帳本／Web 帳號與旅行狀態 | 沿用同源路由、帳號／旅行快取及雙語等待元件。 | 支援登入返回、換帳號隔離與結果查證。 |
| ADD | `specs/truth/techstack.md` -> 測試與驗證／多帳號共享驗證 | 現有 Web／API runner 分層驗證，手機 Chromium 為主，另保留真實 Google 登入與人工驗收。 | 覆蓋授權、交易一致性及跨帳號旅程。 |
| MODIFY | `specs/truth/techstack.md` -> 本次開發不引入的技術／協作範圍 | 共同記帳在現有請求與交易架構內支援，將即時推播、離線同步及郵件服務列後續範圍。 | 依兩輪需求澄清採指定 Google 帳號、擁有者轉傳與上線帳本協作。 |

## /api-plan

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/contracts/groups/sharing.yaml` -> 邀請建立、列表、預覽、接受與撤回 | 含指定的 Google 身分核對、邀請狀態、憑證傳輸及結果查證。 | 依使用者確認的邀請方式加入同一份帳本。 |
| ADD | `specs/truth/contracts/groups/sharing.yaml` -> 共享列表、擁有者移除與成員退出 | 提供有效關係的管理與退出入口。 | 依使用者確認雙方可結束共享，未授權讀寫隨即失效。 |
| MODIFY | `specs/truth/contracts/groups/sharing.yaml` 與 `specs/truth/contracts/components/schemas/sharing.yaml` -> 同行者申請與核准 | 保留原同行者認領，增加暱稱申請。擁有者核准時才建立及連結。 | 接受邀請後直接完成分帳身分設定。 |
| ADD | `specs/truth/contracts/groups/sharing.yaml` -> 可認領同行者、申請、核准與拒絕 | 共享成員申請並查看自己的結果，由擁有者審核。 | 同行者身分承接歷史帳務，加入即具獨立的記帳權。 |
| ADD | `specs/truth/contracts/groups/sharing.yaml` -> `getSharingOperationResult` | 由原操作帳號查證先前已提交的最小結果。 | 避免失權後重送重新生效或取得帳本資料。 |
| ADD | `specs/truth/contracts/components/schemas/sharing.yaml` -> 邀請、共享、認領、存取與查證 schemas | 定義共有的請求與最小回應，依操作或觀看者限制投影。 | 讓管理、加入與角色介面共用一致的狀態。 |
| ADD | `specs/truth/contracts/components/parameters.yaml` -> 共享資源、操作識別及支出版本參數 | 依各命令界線使用共用參數。 | 支援合法的重送及拒絕舊畫面更新。 |
| MODIFY | `specs/truth/contracts/openapi.yaml` -> 共享路徑與旅行授權規則 | 接入共享群組，說明目前授權、同旅行作用域、差異投影與失權後查證。 | 依已確認的讀寫邊界擴充現有 OpenAPI。 |
| MODIFY | `specs/truth/contracts/groups/trips.yaml`、`specs/truth/contracts/groups/trip-management.yaml` -> 普通旅行讀取、清單及私有縮圖 | 正常清單納入有效共享，每次驗證目前帳號；垃圾桶及生命週期寫入仍由擁有者管理。 | 成員得以找到帳本並查看縮圖，旅行隔離與失權限制延續。 |
| ADD | `specs/truth/contracts/components/schemas/trips.yaml` -> `Trip.access` | 投影目前觀看者的角色與已連結同行者。 | 讓 Web 依目前狀態呈現操作及個人帳務。 |
| ADD | `specs/truth/contracts/components/schemas/expenses.yaml` -> `Expense.creatorAccountId`、`Expense.revision` | 投影帳務建立者及編修版本。 | 奠定共編與過期檢查。 |
| MODIFY | `specs/truth/contracts/groups/expenses.yaml` -> 支出讀取、建立、修改與刪除 | 有效共享成員可加入即記帳，並修改或刪除同旅行所有支出；共享旅行要求預期版本，保留私人擁有者舊呼叫。 | 落實已確認的協作權限及避免覆寫新資料。 |
| MODIFY | `specs/truth/contracts/groups/expenses.yaml`、`specs/truth/contracts/components/schemas/expenses.yaml` -> 個人總額與個人花費分析投影 | 以目前登入者已連結的同行者投影，附未連結狀態的判定依據。 | 認領後接續既有分攤，個人帳務能區分未連結。 |
| MODIFY | `specs/truth/contracts/groups/members.yaml` -> 同行者查閱及使用中判斷 | 已加入可查閱，管理由擁有者執行；有效帳號連結納入同行者的引用檢查。 | 延續既有同行者歷史，保留有效認領身分。 |
| MODIFY | `specs/truth/contracts/groups/settlement.yaml`、`specs/truth/contracts/groups/repayments.yaml` -> 還款與結算 | 有效共享成員可查閱，且可依目前結算安排登記自己作為付款人的實付。獨立還款登記仍由擁有者負責。 | 落實 T225 確認的自行付款、部分還款與足額結清。 |
| ADD | `specs/truth/contracts/groups/expenses.yaml`、`openapi.yaml`、`components/schemas/expenses.yaml` → 旅行分類選項 | 讀取同旅行目前已使用的分類 ID／名稱，限定有效授權。 | 依 2026-12-04 使用者確認提供旅行級選項。 |
| MODIFY | `specs/truth/contracts/groups/expenses.yaml` → 新增與修改支出 | 共享成員選擇既有同旅行分類時於旅行鎖內重驗。 | 現有分類隔離與未分類均延續。 |

## /data-plan

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/data/data-model.dbml` -> `trip_invitations` | 保存指定地址、憑證摘要及待接受、已接受、已撤回狀態。 | 邀請可安全核對、撤回及重新建立。 |
| ADD | `specs/truth/data/data-model.dbml` -> `trip_shares` | 保存每次接受形成的共享關係，限制有效共享與同行者連結的唯一性。 | 重新加入須經新邀請，退出或移除不改原有帳務。 |
| ADD | `specs/truth/data/data-model.dbml` -> `trip_member_claims` 與 `trip_claim_state` | 保存認領目標、提出時的共享關係與審核狀態。 | 核准沿用原同行者，取消失去授權的未決申請。 |
| MODIFY | `specs/truth/data/data-model.dbml` -> `trip_member_claims` | 申請目標為既有同行者或暱稱，沿用待審唯一性及共享關係限制。 | 暱稱待審時不進入帳務名單。 |
| ADD | `specs/truth/data/data-model.dbml` -> `shared_operation_receipts` 與 `shared_operation_kind` | 保存以實際操作者為範圍的最小結果及請求指紋。 | 支援回應遺失後查證與重送，保留當下授權判定。 |
| ADD | `specs/truth/data/data-model.dbml` -> `expenses.creator_account_id` | 保存實際支出建立者，舊支出以原擁有者回填。 | 保留建立來源，與付款及分攤分開記錄。 |
| ADD | `specs/truth/data/data-model.dbml` -> `expenses.revision` | 持久化支出的個別版本。 | 共同編修時可拒絕過期操作。 |
| MODIFY | `specs/truth/data/data-model.dbml` -> `trips`、`trip_thumbnails` 授權與生命週期 | 一般帳本及縮圖支援有效共享，沿用原擁有者鍵與鎖序，補垃圾桶、復原及永久刪除相依。 | 依使用者確認的旅行級共享、撤權及帳務保留規則擴充。 |
| MODIFY | `specs/truth/data/data-model.dbml` -> `trip_members` 連結及分析投影 | 同行者 ID 與歷史資料維持，核對可認領狀態並從目前已連結身分計算個人帳務。 | 依使用者確認的認領方式接續歷史，不重新分攤。 |
| MODIFY | `specs/truth/data/data-model.dbdiagram` -> 四張共享相關表的圖面位置 | 新增邀請、共享、認領及操作收據的位置。 | 圖面對應完整 DBML。 |
| MODIFY | `specs/truth/data/data-model.dbml` → 共享支出分類投影 | 同旅行支出現有 category_id 連結決定可選集合，與寫入共用旅行鎖契約。 | 由現有帳務來源取得關聯。 |

## /dsl-refine

| 動作 | Truth 規格 | 改動摘要 | 原因 |
| --- | --- | --- | --- |
| ADD | `specs/truth/features/backend/sharing/旅行邀請與授權.feature` -> 指定 Google 帳號邀請、預覽、接受與撤回 Rules | 新增邀請建立、身分限定預覽與接受，以及撤回後不可加入的介面驗收。 | 已確認以指定 Google 電子郵件及擁有者轉傳連結加入帳本。 |
| ADD | `specs/truth/features/backend/sharing/同行者認領與個人帳務.feature` -> 可認領身分、申請、核准、拒絕與個人帳務 Rules | 新增認領資格、待審與重選、既有同行者唯一連結，以及歷史個人投影的驗收。 | 已確認加入後由本人申請、擁有者核准原有同行者身分。 |
| ADD | `specs/truth/features/backend/sharing/共享結束與旅行生命週期.feature` -> 退出、移除、重新加入與旅行生命週期 Rules | 新增撤權後舊邀請及舊寫入失效、新共享關係，以及垃圾桶、復原和永久刪除驗收。 | 已確認擁有者可移除、成員可退出且原帳務保留。 |
| ADD | `specs/truth/features/backend/sharing/dsl.md` -> 邀請、認領與共享生命週期句型 | 定義新增後端共享場景的操作、狀態與權威資料查證語意。 | 讓新介面驗收可落地成測試，涵蓋回應遺失及重送。 |
| ADD | `specs/truth/features/backend/account/旅行共享存取隔離.feature` -> 旅行範圍讀取、清單隔離與擁有者專屬操作 Rules | 新增以目前登入帳號、有效共享及旅行狀態判定讀取與管理權限的驗收。 | 共用單一旅行時仍須防止其他帳號或其他旅行的資料外洩。 |
| MODIFY | `specs/truth/features/backend/account/dsl.md` -> 共享旅行授權句型 | 加入共享帳號、旅行範圍、未授權資源及擁有者專屬操作的查證契約。 | 支撐新增帳號隔離場景，維持既有身分驗證。 |
| ADD | `specs/truth/features/backend/expenses/共享支出寫入.feature` -> 建立者、版本、共享編修與結果查證 Rules | 涵蓋未認領即記帳、跨建立者修改與刪除、撤權與過期版本拒絕、原操作去重。 | 驗證有效成員可維護全旅行支出。 |
| MODIFY | `specs/truth/features/backend/expenses/dsl.md` -> 共享支出寫入句型 | 加入建立者、付款與分攤區別、支出版本、操作收據及重送的權威狀態查證。 | 讓共同記帳的資料正確性與競爭情境可測。 |
| MODIFY | `specs/truth/features/backend/account/splitting-data-access-isolation.feature` -> Feature 與非 owner 規則標題 | 限定既有拒絕案例的描述為未獲共享授權的帳號，保留原步驟與驗證契約。 | 讓舊 owner 隔離案例與新增合法共享案例並存。 |
| MODIFY | `specs/truth/features/backend/trips/垃圾桶存取與擁有者隔離.feature` -> Feature 與旅行圖片權限規則標題 | 限定既有非擁有者拒絕案例的描述為未獲共享授權的帳號，保留原步驟與驗證契約。 | 舊隔離驗收仍適用於未授權者，合法共享權限由新場景承接。 |
| MODIFY | `specs/truth/features/backend/expenses/分類花費精確統計.feature` -> 個人分類金額規則標題 | 明確標出既有個人分類金額案例由旅行擁有者查閱，保留原步驟與驗證契約。 | 連結同行者的個人分析另由共享場景驗收。 |
| MODIFY | `specs/truth/features/backend/settlement/結算說明可翻譯資料.feature` -> 結算資料讀取權限規則標題 | 將既有拒絕案例限定於未登入及未獲旅行授權的帳號，保留原步驟與驗證契約。 | 合法共享成員的結算讀取由新增授權場景承接。 |
| ADD | `specs/truth/features/frontend/expenses/共享記帳與已連結帳務.feature` -> 既有表單共同記帳與原同行者個人帳務 Rules | 新增有效共享成員透過原支出表單記帳，以及連結後查看既有分攤、結算與分類花費的前端驗收。 | B 類已有固定 UI 基準，可驗證共享帳務在既有畫面的投影。 |
| MODIFY | `specs/truth/features/frontend/expenses/dsl.md` -> 共享記帳與已連結帳務句型 | 補上既有表單保存、支出詳情、個人花費、應收應付及分類分析的操作與資料查證語意。 | 讓 B 類前端場景可直接落地成測試。 |
| ADD | `specs/truth/features/backend/expenses/共享支出的旅行分類選項.feature`、同模組 `dsl.md` → 旅行分類讀寫與失效 | 覆蓋選項、撤權、屬於其他旅行的分類拒絕、改寫及最後一筆來源清除。 | 依 2026-12-04 的分類範圍確認。 |
| ADD | `specs/truth/features/frontend/sharing/共享邀請與旅帳協作.feature`、同模組 `dsl.md` → C 類介面 | 共用真 API 及已批准 d5 五組角色畫面。驗邀請建立、撤回、接受與登入返回、退出、移除、認領審核、編修權利、衝突、查證與分類選單。 | 依 2026-12-04 的 d5 核准及分類範圍確認。 |
