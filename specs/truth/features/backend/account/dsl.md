# 後端介面 DSL

| DSL 句型 | Gherkin 參數 | Data Table 參數 | 預設參數 | 後端實作語意 |
| --- | --- | --- | --- | --- |
| `使用者"甲"的"日本旅行"開始日為"2027-03-10"且使用者"乙"已登入` | 無 | 不支援 | 無 | 在隔離資料庫建立甲擁有的旅行，startDate=2027-03-10，並建立乙的有效 session；回寫甲的 tripId，核對 owner_id 為甲。 |
| `使用者"乙"將"日本旅行"開始日改為"2027-03-11"` | 無 | 不支援 | 無 | 以乙的 session 與可信 Origin 對甲的 tripId 送 PATCH /api/trips/{tripId}，startDate=2027-03-11；記錄 404 NOT_FOUND，資料庫不得更新。 |
| `旅行修改回覆找不到且原日期維持不變` | 無 | 不支援 | 無 | 驗 404 NOT_FOUND 且回應不含甲的旅行資料；資料庫仍由甲擁有，start_date=2027-03-10；甲再讀仍為原日期。 |
| `使用者"甲"已有有效登入工作階段` | 無 | 不支援 | 無 | 以隔離測試資料庫建立句中帳號、有效 session 與指定業務資料；檢查擁有者關聯和已落地狀態；回寫業務識別供唯一 Act 使用，不必由 API 重演前序操作。 |
| `使用者"甲"查詢目前帳號` | 無 | 不支援 | 無 | 以指定有效或缺失 session 呼叫 GET /api/me；記錄狀態與回應；不改動帳號資料。 |
| `回傳使用者"甲"的帳號身分` | 無 | 不支援 | 無 | 200；回應 user id 是甲且與有效 session 的 user_id 一致，不含乙資料。 |
| `使用者尚未完成登入` | 無 | 不支援 | 無 | 以隔離測試資料庫建立句中帳號、有效 session 與指定業務資料；檢查擁有者關聯和已落地狀態；回寫業務識別供唯一 Act 使用，不必由 API 重演前序操作。 |
| `使用者查詢目前帳號` | 無 | 不支援 | 無 | 以指定有效或缺失 session 呼叫 GET /api/me；記錄狀態與回應；不改動帳號資料。 |
| `帳號查詢回覆未登入` | 無 | 不支援 | 無 | 401；回應不含 user id，資料庫沒有由此查詢建立的新 session 或帳本。 |
| `使用者"甲"擁有"日本旅行"且使用者"乙"已登入` | 無 | 不支援 | 無 | 以隔離測試資料庫建立句中帳號、有效 session 與指定業務資料；檢查擁有者關聯和已落地狀態；回寫業務識別供唯一 Act 使用，不必由 API 重演前序操作。 |
| `使用者"乙"查詢"日本旅行"` | 無 | 不支援 | 無 | 以乙的 session 呼叫 GET /api/trips/{tripId}，識別指向甲的旅行；記錄回應；不修改資料。 |
| `旅行查詢回覆找不到且不揭露甲的資料` | 無 | 不支援 | 無 | 404 NOT_FOUND；回應不含甲的名稱與識別，資料庫甲的旅行仍存在且 owner_id 不變。 |
| `使用者"甲"擁有"餐飲"分類且使用者"乙"已登入` | 無 | 不支援 | 無 | 以隔離測試資料庫建立句中帳號、有效 session 與指定業務資料；檢查擁有者關聯和已落地狀態；回寫業務識別供唯一 Act 使用，不必由 API 重演前序操作。 |
| `使用者"乙"查詢"餐飲"分類` | 無 | 不支援 | 無 | 以乙的 session 呼叫 GET /api/categories/{categoryId}，識別指向甲的分類；記錄回應；不修改資料。 |
| `分類查詢回覆找不到且不揭露甲的資料` | 無 | 不支援 | 無 | 404 NOT_FOUND；回應不含甲的分類名稱與識別，資料庫分類 owner_id 仍為甲。 |
| `使用者"甲"在手機工作階段擁有"日本旅行"` | 無 | 不支援 | 無 | 以隔離測試資料庫建立句中帳號、有效 session 與指定業務資料；檢查擁有者關聯和已落地狀態；回寫業務識別供唯一 Act 使用，不必由 API 重演前序操作。 |
| `使用者"甲"在電腦工作階段查詢旅行清單` | 無 | 不支援 | 無 | 以甲的另一有效 session 呼叫 GET /api/trips；記錄回應；不修改資料。 |
| `旅行清單包含"日本旅行"` | 無 | 不支援 | 無 | 200；甲的電腦 session 回應包含手機已存的同一 trip id；資料庫 owner_id 為甲。 |

## Phase 1B 旅行分帳

所有 Given 以隔離資料建立權威狀態；When 只有一次受測命令或查詢，寫入前擷取完整帳務快照，記錄回應與資源 ID，寫入成功才讀取落地資料；失敗保持來源。Then 依各列驗 DB 與 API，再讀僅作確認，不是第二個 Act。有理數 oracle 不共用受測計算函式；金額均依歷史 minorUnit 作 BigInt 交叉相乘，不使用浮點近似。

| DSL 句型 | Gherkin 參數 | Data Table 參數 | 預設參數 | StepDef 實作語意 |
| --- | --- | --- | --- | --- |
| `分帳旅行另有未獲授權的登入帳號` | 無 | 不支援 | 無 | Given：先建完整Alice owner的分帳旅行、成員、支出/還款/結清fixture，另建不同ownerId的已登入使用者乙；其顯示名可同Amy但不建立帳號配對。回寫兩個session與目標資源ID、所有來源快照，不授予同行者登入權。 |
| `非 owner 帳號嘗試 "{操作}" 分帳資源` | 操作:enum 列成員/讀成員/新增成員/改成員/刪成員/讀共同支出/改共同支出/刪共同支出/讀結算/切換簡化/讀還款/新增還款/讀結清/新增結清。 | 不支援 | 無 | When：使用乙session對Alice旅行下單一契約端點送一次請求。列/讀GET；新增POST（成員/還款/結清）；修改PATCH（成員/支出/trip.simplifyDebts）；刪除DELETE（成員/支出）。給合法格式與真實存在資源ID，結清使用owner已取得的有效安排快照；寫入使用可信Origin避免被來源檢查短路。保存before/reply；拒絕不能改任何來源。 |
| `分帳資源拒絕存取且不揭露帳務` | 無 | 不支援 | 無 | Then：404 NOT_FOUND與查詢不存在資源的回應結構/訊息一致；body不含owner/member私人欄位、分攤/還款/安排內容。DB兩owner各帳務來源與revision均未變；使用owner session再讀原資源完整，不能只驗UI隱藏。 |
| `未登入者嘗試讀取分帳結算` | 無 | 不支援 | 無 | When：無cookie的APIRequestContext GET Alice旅行settlement；記錄response；不更動DB、不以同行者名字充作登入憑證。 |
| `分帳結算回覆未登入且不揭露帳務` | 無 | 不支援 | 無 | Then：401 UNAUTHENTICATED，不含member/balances/arrangements或個資；DB及owner再讀資料維持原值；加入同行者不產生auth.user/session/ACL或存取token。 |

## Phase 1B 旅行分帳

所有 Given 以隔離資料建立權威狀態；When 只有一次受測命令或查詢，寫入前擷取完整帳務快照，記錄回應與資源 ID，寫入成功才讀取落地資料；失敗保持來源。Then 依各列驗 DB 與 API，再讀僅作確認，不是第二個 Act。有理數 oracle 不共用受測計算函式；金額均依歷史 minorUnit 作 BigInt 交叉相乘，不使用浮點近似。

| DSL 句型 | Gherkin 參數 | Data Table 參數 | 預設參數 | StepDef 實作語意 |
| --- | --- | --- | --- | --- |
| `同一owner的另一趟旅行有可讀寫分帳子資源` | 無 | 不支援 | 無 | Given：同owner建立日本旅行與台南旅行；在台南建立owner Alice及Amy，Alice付JPY1000且只Amy分攤、Amy已獨立還400、剩餘600已以實付600結清（保存obligation600、一實付及兩筆零調整），回寫每種真實子資源ID。日本也有合法基準資料。capture兩旅行完整來源快照。Act將用日本tripId搭配台南childId，確保不是跨owner或不存在ID造成404。 |
| `owner 以目前旅行路徑 "{操作}" 另一旅行子資源` | 操作:enum 讀成員/改成員/刪成員/讀支出/改支出/刪支出/讀還款/讀結清。 | 不支援 | 無 | When：以owner有效session送單次日本tripId路徑並帶台南childId，依參數GET/PATCH/DELETE /members/{id}、GET/PATCH/DELETE /expenses/{id}、GET /repayments/{id}或GET /settlements/{id}；PATCH給合法name或item，寫入可信Origin；保存before/reply，不能先以client替換tripId。 |
| `跨旅行子資源存取被拒絕且來源不變` | 無 | 不支援 | 無 | Then：404 NOT_FOUND與不存在資源同回應且不洩漏台南資料。DB兩旅行的成員/expense/share/repay/settle/adjustments與revision逐欄等於before；以各自正確tripId owner GET原子資源仍存在且內容相同，不能只驗找不到字樣。 |

## 旅行共享隔離 DSL

共享前態沿用[旅行共享資料約束](../sharing/dsl.md)。

| DSL 句型 | Gherkin 參數 | Data Table 參數 | 預設參數 | StepDef 實作語意 |
| --- | --- | --- | --- | --- |
| `甲擁有含帳務資料的日本旅行與另一趟台南旅行` | 無 | 不支援 | 無 | 為兩旅行建立不同 UUID、縮圖 revision 與內容、同行者、含分類的共同支出及分攤、還款和結清；甲另有一個從未用於日本旅行的帳號分類。乙、丙各有獨立有效 session。 |
| `乙只有日本旅行的有效共享權限` | 無 | 不支援 | 無 | 建立乙的 active share，不與台南旅行共享；丙沒有任一旅行的共享。 |
| `乙查閱日本旅行的"{帳務資源}"` | 帳務資源 enum：旅行詳情、縮圖、同行者、支出清單、單筆支出、團體總額、團體分類分析、還款清單、結清紀錄、結算 | 不支援 | 無 | 以乙 session GET /api/trips/{tripId}；依資源後綴為詳情無後綴、縮圖 /thumbnail/{thumbnailRevision}、同行者 /members、支出清單 /expenses、單筆支出 /expenses/{expenseId}、團體總額 /totals、團體分類分析 /expense-analysis、還款清單 /repayments、結清紀錄 /settlements/{settlementId}、結算 /settlement；只送指定之一。 |
| `共享讀取回傳日本旅行的"{帳務資源}"` | 帳務資源 enum：旅行詳情、縮圖、同行者、支出清單、單筆支出、團體總額、團體分類分析、還款清單、結清紀錄、結算 | 不支援 | 無 | 200，詳情驗 access.role=collaborator 與 activeShareId；縮圖驗原 WebP bytes、Cache-Control: private, no-store 及 X-Content-Type-Options: nosniff；同行者驗原 ID；支出驗同一 ID、目前分類名稱與分攤集合；總額、團體分析及結算比對 fixture 來源的精確值；還款、結清比對原 ID、幣別與金額。不得含台南旅行資料。 |
| `甲列出日本旅行的共享成員` | 無 | 不支援 | 無 | 以甲 GET /api/trips/{tripId}/shares 一次。 |
| `共享成員清單只有一筆乙的有效權限` | 無 | 不支援 | 無 | 200，items 恰含乙 active share，核對 UUID、accountId 與 linkedMemberId；排除 ended。 |
| `甲在日本旅行已登記小美對甲 JPY 100 還款` | 無 | 不支援 | 無 | 日本旅行有甲代付 JPY 1000、甲與小美平均分攤的未結支出，依原來源持久化甲登記的小美向甲 JPY 100 independent 還款；同幣別沒有其他抵銷，結清對照用不同幣別。 |
| `乙重新查閱已登記還款的"{還款資料}"` | 還款資料 enum：還款、結算 | 不支援 | 無 | 以乙 GET /api/trips/{tripId}/repayments 或 /settlement，按參數只查一個。 |
| `讀取"{還款資料}"反映原還款` | 還款資料 enum：還款、結算 | 不支援 | 無 | 200；還款驗 JPY 100、兩端原 memberId 與還款 UUID；結算驗小美應付甲 JPY 400。 |
| `日本旅行對目前登入者的關係為"{關係}"` | 關係 enum：乙有效、乙待接受、乙已結束、乙遇垃圾桶、乙遇永久刪除、乙復原、丙切換登入 | 不支援 | 無 | 依 Examples 用獨立 session 與 DB 建立狀態：乙有效或復原為 active share 配 active trip；乙待接受只有 pending invitation；乙已結束為 ended share；乙遇垃圾桶為 active share 配 trashed；乙遇永久刪除無旅帳；丙切換登入為不同 account session 而乙仍有效。 |
| `目前登入者查閱自己的旅行清單` | 無 | 不支援 | 無 | 使用 Given 選定 session GET /api/trips。 |
| `清單中日本旅行的筆數為"{筆數}"` | 筆數 enum：1、0 | 不支援 | 無 | 200，日本旅行 UUID 只出現指定筆數；出現時 access.role=collaborator、activeShareId 正確；乙或丙都不應列出未分享的台南旅行。 |
| `讀取目標的共享情境為"{隔離情境}"` | 隔離情境 enum：待接受、共享已結束、垃圾桶、永久刪除、丙登入、乙有效 | 不支援 | 無 | 依 Examples 建立待接受 invitation、ended share、trashed trip、已 purge trip、其他旅行或丙無授權 session；對正常的日本旅行保留乙有效 share。欄位 fixture 保存舊 UUID，並保留本次資源的可辨識資料。 |
| `目前登入者直接讀取受保護的"{資源}"` | 資源 enum：日本帳本、日本縮圖、台南帳本、台南縮圖、台南支出、錯置支出、甲的分類 | 不支援 | 無 | 各列只送一個 GET。日本帳本 /api/trips/{日本ID}、日本縮圖 /api/trips/{日本ID}/thumbnail/{日本revision}、台南帳本 /api/trips/{台南ID}、台南縮圖 /api/trips/{台南ID}/thumbnail/{台南revision}、台南支出 /api/trips/{台南ID}/expenses/{台南支出ID}、錯置支出 /api/trips/{日本ID}/expenses/{台南支出ID}、甲的分類 /api/categories/{甲分類ID}。 |
| `受保護資源回覆找不到且不揭露原內容` | 無 | 不支援 | 無 | 404 NOT_FOUND；回應只遵守 ApiError 形狀，不包含目標 ID、名稱、縮圖、支出、分攤、分類資訊；任何現存資料不變。 |
| `乙嘗試日本旅行的擁有者操作"{操作}"` | 操作 enum：旅行設定、簡化結算、管理同行者、管理邀請、移除成員、登記還款、結清 | 不支援 | 無 | 以乙及可信 Origin 送一次有效輸入：旅行設定及簡化結算 PATCH /api/trips/{tripId}，管理同行者 POST /api/trips/{tripId}/members，管理邀請 POST /api/trips/{tripId}/invitations，移除成員 DELETE /api/trips/{tripId}/shares/{shareId}，登記還款 POST /api/trips/{tripId}/repayments，結清 POST /api/trips/{tripId}/settlements。以 Given 最新 revision 及對應成員、權限、有效安排、operationId。記錄寫入前快照。 |
| `擁有者操作被拒且相關設定或帳務未變更` | 無 | 不支援 | 無 | 404；不回旅行管理內容、他人身分或帳務，逐項比對受嘗試的資料、相關 revision 及操作收據未變。 |
| `甲與乙共享的日本旅行中小美尚欠甲 JPY 500` | 無 | 不支援 | 關閉簡化付款 | 保存甲的 active 日本旅行、乙有效 share、甲與原小美的 memberId。甲單筆代付 JPY 1000、雙方平分，無還款或結清。核對初始帳務 revision、原來源與甲有效 session。 |
| `甲在日本旅行登記小美向甲還款 JPY 100` | 無 | 不支援 | 無 | 以甲 session 及可信 Origin POST /api/trips/{tripId}/repayments 一次。帶新 id、雙方 memberId、amount=100、currencyCode=JPY 與合法 paidOn，無超額確認。 |
| `帳本新增一筆獨立還款且小美尚欠甲 JPY 400` | 無 | 不支援 | 無 | 201。DB 該 UUID 恰有一筆 JPY 100 independent 還款，兩端 ID 不變，帳務 revision 加一，無新增結清或差額調整。重讀結算驗小美向甲 JPY 400，原支出與份額不變。 |
| `日本旅行另有一筆已結束的共享` | 無 | 不支援 | 無 | 儲存同旅行另一帳號的已接受邀請及 ended share。保留乙原 active share 不變，記兩筆 shareId。 |
