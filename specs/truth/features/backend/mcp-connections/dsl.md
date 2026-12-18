# Claude 連線 Web API DSL

以隔離 PostgreSQL、真實 Web API 與相容 OAuth Provider 驗證。測試使用原流程允許的本機 HTTPS 回呼接收器、受控時鐘及固定的啟用帳號 Alice、Bob。每個 Given 確認 fixture 已落地並保存識別與初始狀態，每個 When 保留原始 response 並關閉自動跟隨 redirect。Then 的 DB／Provider 檢查和唯讀再查皆為驗證。比對應答時依 API 檢查 no-store、同意頁的 no-referrer，以及未公開 grant／token／他人資料。OAuth 路徑及持久化結構隨採用的 Provider，操作一律走正式發布的測試入口。

| DSL 句型 | Gherkin 參數 | Data Table 參數 | 預設參數 | StepDef 實作語意 |
| --- | --- | --- | --- | --- |
| `旅伴有一筆可用的 Claude 授權請求` | 無 | 不支援 | 讀、寫權限皆要求 | Given 用合法 client、回呼、state、PKCE 與 MCP resource 啟動 Provider 流程。以 Alice 的旅帳 session 和同一瀏覽器確認有效預覽並保存 requestId、原回呼、state、授權與帳務前置快照。 |
| `旅伴的 Claude 授權請求 "{請求狀態}"` | 請求狀態:string，已過期或已同意 | 不支援 | 無 | Given 由可用且本人已預覽的流程調整測試時鐘，或先完成一次同意但保留授權碼不交換。確認持久狀態並記住當前授權資料與原 requestId。 |
| `預覽授權的人使用 "{存取情境}"` | 存取情境:string，未登入、另一個旅帳帳號或另一個瀏覽器 | 不支援 | 無 | Given 保留原 requestId，分別移除 session、在原瀏覽器換成 Bob、或建立 Alice 的獨立 session 而不複製流程 cookie。回寫本次呼叫憑據。 |
| `授權決定來自 "{送出情境}"` | 送出情境:string，外部網站、另一個旅帳帳號或另一個瀏覽器 | 不支援 | 無 | Given 保留原 requestId。外部網站只更換 Origin；另一帳號改用 Bob session；另一瀏覽器以 Alice 的獨立 session 送出且無原流程 cookie。回寫呼叫憑據。 |
| `旅伴預覽原授權請求` | 無 | 不支援 | 無 | When 對原 requestId 呼叫一次 GET /api/mcp/consent/{requestId}，保存原始結果；不送授權決定、不交換 token。 |
| `授權預覽只列本人帳號及 Claude 的已驗證權限` | 無 | 不支援 | 無 | Then 驗證 200、帳號與 Alice 相符，服務為 Claude，權限集合等於原流程的 ledger.read 與 ledger.write，無 token、PKCE、回呼秘密或他人資料。 |
| `授權預覽因 "{存取情境}" 受阻` | 存取情境:string，未登入、另一個旅帳帳號或另一個瀏覽器 | 不支援 | 無 | Then 未登入為 401 UNAUTHENTICATED，其餘 404 NOT_FOUND；不出現原請求的帳號、權限或回呼。 |
| `本次預覽沒有核發授權或變更連線` | 無 | 不支援 | 無 | Then 比對預覽前後 Provider 記錄、有效連線與帳務快照，無新 code、grant、token 或連線，原同意請求的決定維持未送出。 |
| `旅伴送出 Claude 授權決定 "{選擇}"` | 選擇:string，同意或拒絕 | 不支援 | 旅帳可信 Origin | When 對原 requestId 以 form-urlencoded 呼叫一次 POST /api/mcp/consent/{requestId}，帶對應 approve 或 deny、Act 憑據並保存回應；使用明示的 Origin 覆寫預設。不跟隨 Location。 |
| `原請求的一次性授權碼返回原 Claude 授權流程` | 無 | 不支援 | 無 | Then 驗 303 的 Location 為原已驗證回呼、原 state 及 Provider 授權碼。驗此請求已作決定，code 綁原 client、回呼、PKCE 與 resource，只有一個可兌現授權碼。 |
| `Claude 完成授權前沒有新連線可用` | 無 | 不支援 | 無 | Then 核對 token 尚未交換，沒有新有效 token 或連線，GET 本人連線清單為空；原帳務快照一致。 |
| `原 Claude 授權流程收到拒絕結果且既有連線仍可用` | 無 | 不支援 | 無 | Then 驗 303 原 URI、原 state、access_denied 且無 code；驗請求已拒絕且沒有新的 grant、code、token 或連線。原 grant 保持可用並以原帳號再讀確認。 |
| `失效的授權決定留在旅帳且未核發新授權` | 無 | 不支援 | 無 | Then 驗 409 HTML 具回旅帳入口，等價 JSON code 為 MCP_CONSENT_INACTIVE；無 Location。比較原請求決定、code、grant、token、連線與帳務快照，原有資料一致，沒有重發 code。 |
| `授權決定因 "{送出情境}" 被拒且原請求保持可用` | 送出情境:string，外部網站、另一個旅帳帳號或另一個瀏覽器 | 不支援 | 無 | Then 外部網站回 403 REQUEST_ORIGIN_REJECTED；其他情境回 404 NOT_FOUND，無 Location 或原授權資訊。比對持久資料無決定、無授權或帳務寫入，使用原本人流程可再次預覽。 |
| `旅伴已有可用的 Claude 連線` | 無 | 不支援 | 無 | Given 以合法完整的 Provider 授權交換建立 Alice 的連線，保留 access token、refresh token、各識別及真實帳務快照。撤銷案例另外安排與該次 grant 綁定的未兌現 code，保存原 client、回呼與 verifier 作為負向驗證資料。 |
| `旅伴的連線帳號情境為 "{情境}"` | 情境:string，本人有新舊連線及他人連線或本人無可用連線 | 不支援 | 無 | Given 兩案都建立 Bob 的可用連線，以及 Alice 各一筆 revoked、expired。前者另建 Alice 的新可用連線。驗證 fixture 的帳號歸屬、狀態與穩定識別並快照。 |
| `旅伴查詢自己可用的 Claude 連線` | 無 | 不支援 | 無 | When 使用 Alice 的 Web session 呼叫一次 GET /api/mcp/connections，保存 response，不變更授權。 |
| `可用 Claude 連線清單為 "{情境}"` | 情境:string，只列本人新連線或沒有可用連線 | 不支援 | 無 | Then 驗 200 和完整 connections 清單：只列預期的 Alice active ID、服務與權限，或空陣列。檢查不含他人 ID、任何 ended ID 或憑據，且 fixture 中的各狀態仍一致。 |
| `旅伴的原 Claude 連線目前 "{狀態}"` | 狀態:string，仍可使用、已撤銷或已到期 | 不支援 | 無 | Given 建立 Alice 原連線，依情境保留 active、完成撤銷或受控時鐘推至過期。確認權威狀態，回寫原 ID、憑據、授權與帳務快照。 |
| `旅伴已用新連線取代原 Claude 連線` | 無 | 不支援 | 無 | Given 在 Alice 原連線 active 時完成合法重新授權及首次交換。核對新 ID 不同、可用清單只含新 ID、原記錄已 revoked；保留新舊憑據及帳務快照。 |
| `旅伴指定另一帳號的 Claude 連線` | 無 | 不支援 | 無 | Given 建立並確認 Bob 的可用原連線；將 Bob 的連線 ID、Alice 的 session、Bob 的原憑據與帳務快照存入情境。 |
| `撤銷要求來自外部網站` | 無 | 不支援 | 無 | Given 保存 Alice 的 session 與連線 ID，將這次寫入的 Origin 設為未受信任網站；不改權威資料。 |
| `旅伴查證原 Claude 連線` | 無 | 不支援 | 無 | When 呼叫一次 GET /api/mcp/connections/{connectionId} 使用原 ID 與當前帳號保存 response；不讀清單來代替、不變更授權。 |
| `旅伴撤銷原 Claude 連線` | 無 | 不支援 | 旅帳可信 Origin | When 呼叫一次 DELETE /api/mcp/connections/{connectionId} 使用原 ID、當前帳號及此案例指定的 Origin，保存 response；不對任何新 ID 發出寫入。 |
| `原 Claude 連線查證為 "{狀態}"` | 狀態:string，仍可使用、已撤銷或已到期 | 不支援 | 無 | Then 驗 200、原 ID 與 active／revoked／expired 對應，無憑據。依 Provider 的實際狀態交叉核對且資料未變。 |
| `原 Claude 連線已撤銷且其憑據皆失效` | 無 | 不支援 | 無 | Then 驗 200、原 ID、revoked 與持久終止狀態；原 ID 再讀相同且清單不含原 ID。以原授權測試 MCP、refresh 及 code 交換均被拒，資料中沒有復活的授權或新 token。 |
| `本人的新 Claude 連線仍可使用` | 無 | 不支援 | 無 | Then 用同一本人 session 再讀新 ID，驗其仍為 active、列於清單，新憑據可執行允許的唯讀 MCP 工具。驗原連線終止狀態沒有改變。 |
| `原連線維持到期且無法再使用` | 無 | 不支援 | 無 | Then 驗 200、原 ID、expired，持久狀態保持已到期；以原 access token 無法讀 MCP，refresh 無法重新發行。 |
| `旅伴查不到指定連線且原擁有者的連線保持可用` | 無 | 不支援 | 無 | Then 驗 404 NOT_FOUND，不洩漏擁有者、服務、狀態或憑據；以 Bob 身分再讀與原憑據存取核對原連線繼續可用，持久狀態與 Act 前一致。 |
| `撤銷要求被拒且原 Claude 連線仍可使用` | 無 | 不支援 | 無 | Then 驗 403 REQUEST_ORIGIN_REJECTED，Provider 狀態及原憑據效力維持不變，以 Alice 的原連線再讀確認。 |
| `連線變更前後的帳務紀錄一致` | 無 | 不支援 | 無 | Then 比對原旅行支出字段、份額、實付及帳務版本，全部與 Act 前相同。 |
