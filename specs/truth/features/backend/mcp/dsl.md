# MCP 後端工具 DSL

本模組以官方 MCP client 驗證 `/mcp` 行為。僅在測試授權被拒而無法初始化時，用 HTTP 向同一端點送出一個符合當前協定的工具請求；授權前置資料與旅行、成員、支出、結算、收據以隔離 PostgreSQL 建立，不以第二次受測操作準備 Given。每個 When 只呼叫一次工具。驗證 JSON-RPC 工具業務結果時依 `groups/mcp.yaml` 與 `schemas/mcp.yaml`，傳輸框架以協商的官方 MCP 規格為準。所有 Then 比對回應與 DB 權威狀態及操作前快照；查詢可另以 DB 查詢驗證，不能把再呼叫工具當第二個 Act。金額 oracle 用 minor unit 整數和獨立分攤運算。

| DSL 句型 | Gherkin 參數 | Data Table 參數 | 預設參數 | 後端實作語意 |
| --- | --- | --- | --- | --- |
| `"{帳號}"有有效的旅帳讀取授權及以下旅行：` | 帳號:string，授權主體 | 必填多列；旅行:string 別名、起日/迄日:date、權限:可讀/無、狀態:使用中/垃圾桶 | 兩趟東京旅行的實際名稱同為東京旅行；別名僅供識別 | Given：DB 建帳號、有效 ledger.read grant/token、表列旅行及分享；保存每趟 UUID 和前快照，驗落地；不經 MCP 建立。 |
| `"{帳號}"查詢可用旅行` | 帳號:string | 不支援 | 無 | When：官方 MCP client 以該帳號 bearer 呼叫 list_authorized_trips，arguments={}；保存回應及 DB 前後快照。 |
| `可用旅行列出兩趟東京旅行的穩定識別與日期且不含私人旅行` | 無 | 不支援 | 無 | Then：success data.trips 恰有兩趟同名東京旅行，UUID 各對應 DB、日期各與 DB 一致，不含私人旅行；DB 旅行與帳務快照不變。 |
| `"{帳號}"可讀取"{旅行}"且成員狀態如下：` | 帳號:string；旅行:string | 必填多列；成員:string、狀態:啟用/停用、本人連結:是/否 | read grant 有效；旅行使用中 | Given：DB 建分享、成員、帳號身分連結，驗各狀態落地，保存 memberId 與快照。 |
| `"{帳號}"查詢"{旅行}"成員` | 帳號:string；旅行:string | 不支援 | 無 | When：官方 client 呼叫 list_trip_members，arguments.tripId 為 Given UUID；保存回應和 DB 前後快照。 |
| `成員選項包含阿凱與小安的穩定識別且本人是阿凱` | 無 | 不支援 | 無 | Then：success data.tripId 正確、members 恰為啟用阿凱與小安及 DB UUID、personalMemberId=阿凱 UUID；小李不在結果；DB 不變。 |
| `"{帳號}"可讀取"{旅行}"但未連結本人同行者` | 帳號:string；旅行:string | 不支援 | 有效 ledger.read；旅行使用中 | Given：DB 建有權分享、啟用成員但無目前帳號有效連結，驗落地；保存 UUID、帳務快照。 |
| `成員清單的本人識別為空` | 無 | 不支援 | 無 | Then：success data.personalMemberId=null，data.members 仍按 DB 啟用成員列出；DB 不變。 |
| `"{帳號}"可寫入"{旅行}"且阿凱與小安為啟用成員` | 帳號:string；旅行:string | 不支援 | ledger.write 有效；旅行使用中 | Given：DB 建帳號、授權、旅行、兩啟用成員及可寫分享；驗落地，保存 ID 與支出/收據快照。 |
| `"{帳號}"準備"{旅行}"的支出：` | 帳號:string；旅行:string | 必填單列摘要；品項:string、日期:date、金額:decimal string、幣別:ISO code、付款人:string、分攤者:string 以頓號分隔 | categoryId 省略 | When：依 DB UUID 組 PrepareExpenseInput，以官方 client 單次呼叫 prepare_expense；精確金額傳字串，保存結果及支出/收據前後快照。 |
| `準備結果固定操作與支出的識別及憑據且帳本沒有新支出` | 無 | 不支援 | 無 | Then：success data 含 UUID operationId/expenseId、tripId、normalizedExpense 與非空 commitToken；正規化欄位精確匹配輸入，DB 無新 expense/share/成功收據，總額不變；將原憑據保存供獨立案例 Given 使用。 |
| `"{帳號}"有"{旅行}"已準備的午餐操作且仍可寫入` | 帳號:string；旅行:string | 不支援 | 午餐=2026-12-12 JPY 1200、阿凱付款、阿凱與小安均分 | Given：DB 建啟用權限與準備憑據的權威狀態，或用非受測 setup 準備並在 When 前確認未有支出；保存 operationId、expenseId、commitToken 與快照。 |
| `"{帳號}"提交原午餐操作` | 帳號:string | 不支援 | 使用 Given 同一 operationId、commitToken | When：官方 client 單次呼叫 submit_expense；保存回應與操作前後 DB 支出、份額、收據快照。 |
| `午餐提交成功並保存以下帳務：` | 無 | 必填單列摘要；品項:string、日期:date、金額:decimal string、幣別:ISO code、付款人:string、分攤者:string、各人份額:decimal string | 無 | Then：success outcome=committed 且 expense 對應原 UUID；DB 恰新增一筆，欄位、payerMemberId、share member IDs 和兩人各 JPY 600 以 minor unit 核對，成功收據同交易存在，原始照片欄位不存在。 |
| `"{帳號}"的午餐原操作已入帳且原回應遺失` | 帳號:string | 不支援 | 有效 read/write grant、目前旅行權限 | Given：DB 以原 operationId/expenseId 建已提交 JPY 1200 午餐與成功收據，保存同一憑據及操作前後快照；「回應遺失」只代表 client 未持有先前結果。 |
| `"{帳號}"重送原午餐操作` | 帳號:string | 不支援 | 同一 operationId、commitToken | When：官方 client 單次呼叫 submit_expense，保存回應和 DB 前後快照。 |
| `原操作回覆成功且午餐仍只有一筆` | 無 | 不支援 | 無 | Then：success outcome=committed、operationId 與原收據一致；DB expenseId 只一筆、share 與成功收據不重複，總額不再增加。 |
| `"{帳號}"查證原午餐操作` | 帳號:string | 不支援 | 同一 tripId、operationId | When：官方 client 單次呼叫 get_expense_operation；保存回應及 DB 前後快照。 |
| `原操作查證為已提交且午餐仍只有一筆` | 無 | 不支援 | 無 | Then：success outcome=committed、operationId 與 DB 原收據相同，可讀 expense 與原支出一致；DB 仍只有一筆且查詢未寫入。 |
| `"{帳號}"有"{旅行}"待確認的午餐操作且沒有可查收據` | 帳號:string；旅行:string | 不支援 | read grant 有效、旅行可讀 | Given：DB 建旅行和已知 operationId，查無可見收據；保存支出/收據快照，允許未知傳輸結果，不能推定提交失敗。 |
| `原操作仍待確認且不能宣稱未入帳` | 無 | 不支援 | 無 | Then：結果為 pending 的待查證語意，不含「未寫入」結論；DB 前後快照相同。 |
| `"{帳號}"可寫入"{旅行}"但小安已停用` | 帳號:string；旅行:string | 不支援 | 有效 write grant | Given：DB 建可寫旅行、阿凱啟用、小安停用；驗狀態落地，保存支出與收據快照。 |
| `支出準備被拒絕且沒有新支出` | 無 | 不支援 | 無 | Then：工具 rejected VALIDATION_ERROR，無 PreparedExpense 可用憑據；DB 無新支出、份額、收據，總額不變。 |
| `"{帳號}"的午餐操作已準備但小安已停用` | 帳號:string | 不支援 | 其他寫權仍有效 | Given：建立先前已準備的原憑據，再於 DB 停用小安並驗落地；保存 operationId 與支出/收據快照。 |
| `支出提交被拒絕且沒有新支出或成功收據` | 無 | 不支援 | 無 | Then：工具 rejected VALIDATION_ERROR，DB 無新支出、份額、成功收據，總額不變。 |
| `"{帳號}"以不同內容重送原午餐操作` | 帳號:string | 不支援 | 原 operationId、不同指紋的憑據 | When：官方 client 單次呼叫 submit_expense，以同 operationId 但與原正規化內容不同的有效受測憑據；保存回應與 DB 快照。 |
| `操作識別衝突且午餐仍只有一筆` | 無 | 不支援 | 無 | Then：工具 rejected OPERATION_ID_CONFLICT；DB 原支出、份額、收據及總額不變。 |
| `"{帳號}"可讀取"{旅行}"並連結本人，最新安排如下：` | 帳號:string；旅行:string | 必填多列；付款人/收款人:string、幣別:ISO code、金額:decimal string | read grant 有效、旅行使用中 | Given：DB 建啟用本人連結與來源支出/還款使目前選定安排等於表列，驗結算快照及 revision 落地；保存原帳務快照。 |
| `"{帳號}"查詢"{旅行}"本人應付` | 帳號:string；旅行:string | 不支援 | 無 | When：官方 client 單次呼叫 get_my_payables，arguments.tripId=Given UUID；保存結果與 DB 前後快照。 |
| `本人應付僅有以下原幣別安排且帳務未變：` | 無 | 必填多列；收款人:string、幣別:ISO code、金額:decimal string | 無 | Then：success identityStatus=linked、accountingRevision=DB 快照，payables 恰等於表列 creditor UUID/name、原幣別精確 amount，不含小李付款；DB 所有帳務表與 revision 不變。 |
| `"{帳號}"可讀取"{旅行}"並連結本人但無本人應付` | 帳號:string；旅行:string | 不支援 | read grant 有效 | Given：DB 建啟用本人連結與目前無本人付款安排的快照，驗落地、保存 revision 與帳務快照。 |
| `本人應付狀態為未連結且安排為空` | 無 | 不支援 | 無 | Then：success identityStatus=not_linked、payables=[]、accountingRevision 對應 DB；DB 帳務不變。 |
| `本人應付狀態為已連結且安排為空` | 無 | 不支援 | 無 | Then：success identityStatus=linked、payables=[]、accountingRevision 對應 DB；DB 帳務不變。 |
| `"{帳號}"的旅帳授權為"{授權狀態}"` | 帳號:string；授權狀態:string，缺少／過期／撤銷／用於其他服務／只有旅帳登入 | 不支援 | 有可辨識東京旅行及原午餐操作 | Given：DB 建帳號與旅行；依狀態省略 bearer、提供到期 access token、撤銷 grant 後提供原 bearer、提供 aud 不符但其餘有效的 bearer，或只帶有效的旅帳 session cookie；保存帳務快照，驗權威授權狀態。 |
| `"{帳號}"呼叫"{工具}"工具` | 帳號:string；工具:string，業務操作名稱 | 不支援 | 依工具提供有效格式 arguments；submit 使用原憑據 | When：官方 client 對 /mcp 單次 tools/call，映射查可用旅行、查本人應付、準備支出、提交支出、查證支出至 list_authorized_trips、get_my_payables、prepare_expense、submit_expense、get_expense_operation。使用 Given 指定的授權憑據，保存狀態、challenge 及 DB 快照。無法用原憑據初始化的拒絕案例直接送單一 tools/call HTTP 請求，以相同測試憑據驗證伺服器的授權檢查。 |
| `工具請求未經授權且帳務未變` | 無 | 不支援 | 無 | Then：HTTP 401 與上游 OAuth/MCP WWW-Authenticate challenge，無帳本工具資料；DB 支出、份額、收據、結算不變。 |
| `"{帳號}"的旅帳授權只有"{範圍}"範圍` | 帳號:string；範圍:string，只讀或只寫 | 不支援 | 有效 token 與可存取東京旅行 | Given：DB 建 grant/token 只有 ledger.read（只讀）或 ledger.write（只寫），旅行與原操作資料有效；驗授權狀態落地並保存帳務快照。 |
| `工具請求因範圍不足被拒且帳務未變` | 無 | 不支援 | 無 | Then：HTTP 403、無帳本工具資料；DB 支出、份額、收據、結算不變。 |
| `"{帳號}"的連線有效但"{旅行}"共享權已撤銷` | 帳號:string；旅行:string | 不支援 | read/write grant 仍有效 | Given：DB 建曾可存取但目前已撤銷的 share，驗權限落地，保存旅行與帳務快照。 |
| `旅行不可見且不洩漏帳務` | 無 | 不支援 | 無 | Then：工具 rejected NOT_FOUND，不含旅行名稱、成員、應付或支出；DB 帳務不變。 |
| `"{帳號}"的午餐操作已準備但"{旅行}"共享權已撤銷` | 帳號:string；旅行:string | 不支援 | grant 仍有效 | Given：DB 建原準備憑據及已撤銷分享，確認操作帳號與旅行綁定，保存支出/收據快照。 |
| `旅行不可見且沒有新支出或成功收據` | 無 | 不支援 | 無 | Then：工具 rejected NOT_FOUND 且無帳本資料；DB 無新支出、份額、成功收據，原帳務不變。 |
| `"{帳號}"準備缺少"{欄位}"的午餐支出` | 帳號:string；欄位:string，金額、日期或分攤對象 | 不支援 | 採原午餐的其餘欄位 | When：用 Given 的 UUID 組合法午餐輸入，僅省略 amount、spentOn 或 shareMemberIds 之一。透過官方 MCP client 送出一次 prepare_expense，保存業務拒絕結果與 DB 快照。 |
