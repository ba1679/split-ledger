# 旅行共享 DSL

共享前態以實際 PostgreSQL 資料和獨立登入 session 建立。每筆 share 都對應同旅行、同擁有者且已接受的唯一邀請。結束的 share 要填 ended_at 並清除 linked_member_id。已決認領填 decided_at，待審則留空。純查詢與已存在的歷史情境，先保存來源和 ID，再送唯一的受測請求。

| DSL 句型 | Gherkin 參數 | Data Table 參數 | 預設參數 | StepDef 實作語意 |
| --- | --- | --- | --- | --- |
| `甲擁有尚未與乙共享的日本旅行` | 無 | 不支援 | 無 | 建立甲的 active 旅行與 session、乙的 Google 驗證電子郵件與受控 token。 |
| `甲為乙建立日本旅行邀請` | 無 | 不支援 | 無 | 以甲送 POST /api/trips/{tripId}/invitations，JSON 帶新 id、token、invitedEmail、operationId。 |
| `只保存一份指定乙的待接受邀請` | 無 | 不支援 | 無 | 201、state=pending 且 invitedEmail 為乙。驗 DB 僅一筆且只有 token 摘要，無 share；回應不含 token。 |
| `甲已為乙的 Google 帳號建立日本旅行的待接受邀請` | 無 | 不支援 | 無 | 建立甲的 active 旅行、乙與丙各自的有效登入 session 及伺服端驗證的 Google 郵件，兩者 Google 郵件不同，並建立與丙同名的同行者、待接受邀請及測試 token 摘要。核對尚無共享關係。 |
| `甲查閱日本旅行邀請清單` | 無 | 不支援 | 無 | 以甲送 GET /api/trips/{tripId}/invitations。 |
| `邀請清單包含指定乙的待接受摘要` | 無 | 不支援 | 無 | 200 且 items 只有對應 pending 邀請，回應無 token 或邀請連結。 |
| `帳號"{帳號}"預覽日本旅行的原邀請` | 帳號 enum：乙、丙 | 不支援 | 無 | 以指定帳號 session 及可信 Origin POST /api/invitations/preview，JSON 只帶 fixture token；保存回應。 |
| `原邀請預覽的結果為"{預覽結果}"` | 預覽結果 enum：待接受、找不到 | 不支援 | 無 | 待接受驗 200、no-store 及 tripId、tripName、state=pending；找不到驗 404 NOT_FOUND 且無旅行名稱或 ID。兩種情況皆無縮圖、帳務，DB 邀請仍 pending 且無 share。 |
| `乙已接受日本旅行邀請且使用同一 Google 帳號的另一個 session` | 無 | 不支援 | 無 | 存 accepted invitation 與唯一 active share，第二個獨立 session 指向同一穩定帳號 ID。 |
| `乙以同一 Google 帳號重新登入後預覽已接受邀請` | 無 | 不支援 | 無 | 以第二 session POST /api/invitations/preview，帶原 token 和可信 Origin。 |
| `原邀請指向同一趟已加入的旅行` | 無 | 不支援 | 無 | 200、no-store、state=accepted 且 tripId 相同；DB 共享關係只一筆。 |
| `帳號"{帳號}"接受日本旅行的原邀請` | 帳號 enum：乙、丙 | 不支援 | 無 | 以指定帳號 session 與可信 Origin POST /api/invitations/accept，送 fixture token 及新的 operationId；保留請求前授權快照。 |
| `接受原邀請的結果為"{接受結果}"` | 接受結果 enum：成功、找不到 | 不支援 | 無 | 成功驗 201、no-store，share 指向乙帳號與旅行，linkedMemberId=null；DB 邀請 accepted 且僅一筆 active share。找不到驗 404 NOT_FOUND，無旅行資料，邀請仍 pending 且無 share。 |
| `甲撤回日本旅行的原邀請` | 無 | 不支援 | 無 | 以甲送 DELETE /api/trips/{tripId}/invitations/{invitationId} 並以 X-Operation-Id 傳新 UUID。 |
| `待接受邀請變成已撤回且沒有共享關係` | 無 | 不支援 | 無 | 204、存有 revokedAt，邀請為 revoked，DB 無新增共享關係。 |
| `乙的日本旅行邀請已被撤回` | 無 | 不支援 | 無 | 存 revoked invitation、token 摘要與乙有效 Google session，確認無 share。 |
| `乙嘗試接受已撤回的日本旅行邀請` | 無 | 不支援 | 無 | 以乙送 POST /api/invitations/accept，原 token 與新的 operationId。 |
| `已撤回邀請拒絕接受且未新增任何共享關係` | 無 | 不支援 | 無 | 409，DB 保留 revoked 且未建立 share；回應不含帳本資料。 |
| `乙已加入日本旅行但未連結同行者，原同行者小美有歷史帳務` | 無 | 不支援 | 無 | 建立 active 旅行、甲固定同行者、乙有效未連結 share 與原小美 ID；建立甲代付且甲與小美平分的 JPY 600、JPY 400、USD 40 支出，另存小美向甲還 JPY 100 與甲代付、甲與小美各半的 TWD 200 支出。按原結清流程以同一交易保存小美向甲足額實付 TWD 100、結清快照及兩筆差額調整。記錄來源 UUID 與值。 |
| `乙申請認領原同行者小美` | 無 | 不支援 | 無 | 以乙送 POST /api/trips/{tripId}/claims，帶新 claim id、原小美 memberId、operationId。 |
| `認領待審核且乙的共享連結仍為空` | 無 | 不支援 | 無 | 201，DB 認領 pending 指向目前 share 和小美原 ID；乙 share 仍 active 且 linked_member_id 為 null，帳務來源未改。 |
| `乙的原同行者認領尚待審核` | 無 | 不支援 | 無 | 為目前 share 與原小美 ID 存 pending claim。 |
| `乙查閱未連結時的日本旅行個人總額` | 無 | 不支援 | 無 | GET /api/trips/{tripId}/totals?scope=personal 使用乙 session。 |
| `未連結的個人總額回傳空陣列` | 無 | 不支援 | 無 | 200 且totals 為空陣列，DB 無連結變更。 |
| `乙查閱未連結時的日本旅行分類分析` | 無 | 不支援 | 無 | GET /api/trips/{tripId}/expense-analysis 使用乙 session。 |
| `未連結時個人分析為零且仍有團體花費` | 無 | 不支援 | 無 | 200、personalMemberId=null；各幣別個人總額為零，團體 JPY 1000、USD 40，TWD 團體為已結清前的原支出 200。 |
| `日本旅行另有一位停用及一位已被其他成員連結的同行者` | 無 | 不支援 | 無 | 新增不同 ID 的停用及啟用同行者，後者連至另一帳號的 active share；不新增其他候選。 |
| `乙查閱日本旅行可認領同行者名單` | 無 | 不支援 | 無 | 以乙送 GET /api/trips/{tripId}/claimable-members。 |
| `名單只有啟用且未連結的原同行者小美` | 無 | 不支援 | 無 | 200，候選 ID 恰為原小美，排除甲、停用及已連結同行者。 |
| `選定乙對原小美 ID 的待審核申請` | 無 | 不支援 | 無 | 保存乙目前 active share 與原小美 ID 的 pending claim，設定 claimId。 |
| `甲嘗試核准指定的認領申請` | 無 | 不支援 | 無 | 以甲的 session 與可信 Origin POST /api/trips/{tripId}/claims/{claimId}/approve，送新 operationId，使用 Given 指定 claimId；保存回應及帳務快照。 |
| `核准將乙連至原小美且完整保存帳務` | 無 | 不支援 | 無 | 200，收據對應原 claim；DB 將該 claim 批准、share 指向原小美 ID；同行者數、支出、分攤、還款、結清及帳務金額和幣別與快照一致。 |
| `乙已經核准連結歷史帳務中的原小美 ID` | 無 | 不支援 | 無 | 將目前乙 share 連至原小美 ID 並保存核准 claim；以舊來源重建預期值，TWD 結清不動。 |
| `乙查閱認領後的"{個人資源}"` | 個人資源 enum：個人總額、分類分析、應付安排 | 不支援 | 無 | 以乙的 session 依值送一個 GET /api/trips/{tripId} 子路徑：個人總額 `/totals?scope=personal`，分類分析 `/expense-analysis`，應付安排 `/settlement`；以 Given 的小美 ID 比對返回資料。 |
| `讀取"{個人資源}"取得原小美帳務` | 個人資源 enum：個人總額、分類分析、應付安排 | 不支援 | 無 | 200。個人總額與分類分析驗兩筆 JPY 份額 300+200=500 、USD 20、TWD 100 的精確加總，分析 personalMemberId 為原小美且非 ownerMemberId；應付安排驗小美到甲 JPY 400、USD 20，原 TWD 結清不存在未清安排。讀取不改來源。 |
| `指定認領已遇到"{變化}"` | 變化 enum：已被認領、同行者停用、申請人撤權 | 不支援 | 無 | 為乙原 share 保存 claim；已被認領令另一 active share 連原小美；同行者停用令原小美 inactive；申請人撤權令原 share ended 且 claim cancelled。快照所有連結。 |
| `認領未核准且既有連結沒有變更` | 無 | 不支援 | 無 | 驗 409 且乙未連結；任何已存在連結、原同行者及帳務來源不變；若 revoked fixture 原 claim 保留 cancelled。 |
| `乙已連結小美而另有啟用未連結的同行者` | 無 | 不支援 | 無 | 乙 share 指向原小美並新增另一個可用 ID。 |
| `乙嘗試另認領日本旅行的另一位同行者` | 無 | 不支援 | 無 | 以乙 POST /api/trips/{tripId}/claims，帶新的申請識別及另一位同行者 ID。 |
| `再認領遭拒且原連結維持` | 無 | 不支援 | 無 | 409 且沒有新增申請，share 仍只指向小美。 |
| `甲拒絕指定的日本旅行認領申請` | 無 | 不支援 | 無 | 以甲 POST /api/trips/{tripId}/claims/{claimId}/reject，送新 operationId。 |
| `認領已拒絕且乙仍未連結` | 無 | 不支援 | 無 | 200，DB claim rejected 且有 decidedAt，乙仍有 active share 且 linked_member_id=null。 |
| `乙的原申請已拒絕而其他成員另有申請` | 無 | 不支援 | 無 | 保存乙的 rejected claim 及同旅行另一帳號的 claim。 |
| `乙查閱日本旅行的本人認領申請` | 無 | 不支援 | 無 | GET /api/trips/{tripId}/claims 使用乙 session。 |
| `乙看到自己的被拒申請` | 無 | 不支援 | 無 | 200，items 只含乙的 rejected claim，無他人申請。 |
| `乙已有被拒申請並有另一位可認領同行者` | 無 | 不支援 | 無 | 保存既有 rejected claim 與新的 active 未連結同行者 UUID。 |
| `乙重新申請認領另一位可用同行者` | 無 | 不支援 | 無 | 以乙 POST /api/trips/{tripId}/claims，帶新 id、operationId、另一同行者 ID。 |
| `新申請待審核且舊拒絕仍可查證` | 無 | 不支援 | 無 | 201，新的 claim pending，原 claim 維持 rejected，乙仍未連結。 |
| `乙在日本旅行有有效共享、原車票與「{認領狀態}」的認領紀錄` | 認領狀態 enum：已連結、尚待處理 | 不支援 | 無 | 建立甲乙有效 session、active share、乙建立的車票與分攤、原小美及舊還款結清。認領狀態依 Outline：已連結時建立 approved claim；尚待處理時 share 未連結且 claim pending。 |
| `日本旅行以"{結束方式}"結束乙的共享` | 結束方式 enum：甲移除、乙退出 | 不支援 | 無 | 甲移除送 DELETE /api/trips/{tripId}/shares/{shareId}，以 X-Operation-Id 傳新 UUID；乙退出送 POST /api/trips/{tripId}/leave，JSON 帶新 operationId。每列使用對應 session 與可信 Origin 送一次，保留帳務來源快照。 |
| `共享已結束、連結已清除且歷史來源原封保存` | 無 | 不支援 | 無 | 204；DB share ended、linked_member_id=null；pending claim 若存在為 cancelled。旅行、同行者、車票、分攤、還款、結清與金額逐一比對不變。 |
| `乙已結束日本旅行的共享且保有原邀請和車票的識別` | 無 | 不支援 | 無 | 建立 ended share、原 accepted invitation 和原車票及分攤，車票 creator 是乙；準備乙的有效 session 及尚未送出的舊畫面修改。 |
| `乙送出撤權前準備的車票更新` | 無 | 不支援 | 無 | 以乙 PATCH /api/trips/{tripId}/expenses/{expenseId}，送有效 JSON、可信 Origin、新 X-Operation-Id 及舊畫面保存的 X-Expected-Expense-Revision。 |
| `舊畫面寫入回覆找不到且車票與分攤維持` | 無 | 不支援 | 無 | 404 NOT_FOUND，回應無帳務。DB 車票和分攤原值及 revision 不變。 |
| `乙用新操作識別接受已結束共享的舊邀請` | 無 | 不支援 | 無 | 以乙 POST /api/invitations/accept，使用原 token 但新 operationId。 |
| `原邀請無法啟用新的共享` | 無 | 不支援 | 無 | 409，無 active share 或新的共享世代，回應無帳本資料。 |
| `甲另行核發一份仍待接受的新邀請給乙` | 無 | 不支援 | 無 | 為同旅行建立不同 invite id、token 摘要及 pending 狀態。 |
| `乙接受日本旅行新核發的邀請` | 無 | 不支援 | 無 | 以乙 POST /api/invitations/accept，帶新 token 與新 operationId。 |
| `僅新共享關係有效且可重新認領原同行者` | 無 | 不支援 | 無 | 201，active share 的 ID 與舊 share 不同，linkedMemberId=null；舊 share 維持 ended、舊申請不掛在新 share；原小美 ID 仍存在且未被連結，車票 creatorAccountId 仍是乙。 |
| `日本旅行有有效成員乙、已退出的丙與待接受邀請的丁` | 無 | 不支援 | 無 | 建立甲旅行與有效 session，乙有 active share 及已連結同行者，丙有 ended share，丁有 Google session 與 pending invitation；保存 UUID、旅行 revision 與帳務來源。 |
| `甲將有共享的日本旅行移入垃圾桶` | 無 | 不支援 | 無 | 以甲呼叫 POST /api/trips/{tripId}/trash，送符合現有契約的預期 lifecycle revision 與 operationId。 |
| `旅行進垃圾桶且共享來源保留` | 無 | 不支援 | 無 | 200，DB 旅行為 trash 且 deleted_at 有值，乙 share 未被結束、丙仍 ended、丁仍 pending，帳務來源不變。 |
| `甲的日本旅行已在垃圾桶` | 無 | 不支援 | 無 | 在 DB 將旅行移入 trash 並保存狀態與 revision；維持原邀請、共享及帳務來源。 |
| `垃圾桶期間送出"{請求}"` | 請求 enum：丁接受、乙記帳、乙認領 | 不支援 | 無 | 丁接受為丁 session POST /api/invitations/accept；乙記帳為乙 session POST /api/trips/{tripId}/expenses，乙認領為乙 session POST /api/trips/{tripId}/claims；兩種寫入按契約準備有效資料。每列只送一次。 |
| `垃圾桶中的"{請求}"被拒且沒有部分寫入` | 請求 enum：丁接受、乙記帳、乙認領 | 不支援 | 無 | 丁接受驗 409；乙記帳、乙認領驗 404；無帳本資料。比對原共享、認領、支出及分攤快照。 |
| `甲復原有共享的日本旅行` | 無 | 不支援 | 無 | 以甲 POST /api/trips/{tripId}/restore，送符合契約的 lifecycle revision 和 operationId。 |
| `旅行重新啟用且已退出者維持退出` | 無 | 不支援 | 無 | 200，DB 旅行 active，乙原 share 與個人連結不變、丙 share 維持 ended、丁邀請仍 pending，無新增共享世代。 |
| `日本旅行已復原且丁未接受原邀請` | 無 | 不支援 | 無 | 確認旅行 active、丁指定邀請仍 pending，仍使用原 token。 |
| `丁預覽復原旅行的原邀請` | 無 | 不支援 | 無 | 以丁 POST /api/invitations/preview，JSON 帶原 token。 |
| `丁取得同一趟旅行的待接受預覽` | 無 | 不支援 | 無 | 200、state=pending，tripId 與原 UUID 相同；沒有建立丁的 share。 |
| `甲永久刪除有共享的日本旅行` | 無 | 不支援 | 無 | 以甲 POST /api/trips/{tripId}/purge，送契約要求的 lifecycle revision 和 operationId。 |
| `旅行、邀請及共享關係皆自帳務來源移除` | 無 | 不支援 | 無 | 200，DB 原 tripId 查無普通旅行、邀請、共享、認領或帳務，允許契約規定的最小操作回執獨立存留。 |
| `日本旅行已永久刪除而丁仍持有原邀請 token` | 無 | 不支援 | 無 | 建立代表已 purge 的獨立結果與已登入丁；保留客戶端 token，DB 無原邀請資料。 |
| `丁嘗試接受永久刪除旅行的原邀請` | 無 | 不支援 | 無 | 以丁 POST /api/invitations/accept，原 token 與新 operationId。 |
| `原邀請回覆找不到且不建立共享關係` | 無 | 不支援 | 無 | 404 NOT_FOUND，回應未揭露旅行；DB 無新授權。 |
| `乙預覽已撤回的日本旅行邀請` | 無 | 不支援 | 無 | 以乙及可信 Origin POST /api/invitations/preview，JSON 帶原 token。 |
| `預覽回覆邀請不可用且沒有帳本資料` | 無 | 不支援 | 無 | 409 INVITATION_UNAVAILABLE，不回旅行 ID、名稱、縮圖或帳務，邀請維持 revoked，無新共享關係。 |
| `乙的舊共享已結束，重加後以新共享提出對原小美的申請` | 無 | 不支援 | 無 | 保留第一輪 ended share、解除 linked_member_id 及已核准舊認領歷史，令 Given 的 active share 來自不同邀請且有不同 ID。以乙目前 share 與原小美 ID 建立新 pending claim，回寫新 claimId，保留帳務來源快照。 |
| `新共享沿用原小美而舊共享維持結束` | 無 | 不支援 | 無 | 200，最小收據對應新 claim。核對 DB 新 claim approved 且目前 share 指向原小美 ID，舊 share 仍 ended，未回收舊的 claimId 或共享 ID。原還款、結清、支出與份額資料未改。 |
