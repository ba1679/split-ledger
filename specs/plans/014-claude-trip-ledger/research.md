# Phase 0 研究：用 Claude 記帳與查結算

研究日期：2026-12-14。範圍來自 [014 功能規格](spec.md) 與兩份 [計畫驗收情境](features/acceptance/)。本輪核對專案程式、契約及官方文件，並解析驗收 Gherkin。真實 Claude 帳號、OAuth 往返、公開部署與 iPhone 工具有待試驗。

## 決策 1：在既有 Fastify 服務提供遠端 MCP

- **Decision**：採用官方 TypeScript MCP SDK v2 和 Fastify adapter，在既有 `apps/api` 加入專用 Streamable HTTP 入口。工具是短請求，帳務狀態與查證收據由 PostgreSQL 持有。保留 SDK 的舊版協定交握相容性，實測時記錄 Claude 實際協商結果。以 Claude Free 自訂連接器加入 HTTPS 網址。
- **Rationale**：Claude 文件建議託管的 Streamable HTTP。SDK v2 已列為穩定線，支援 Fastify 且能接收 2025 系列客戶端的交握。現有 Fastify 已和 Web 共用部署，同程序可共用已驗證操作者與帳務服務，減少第二套部署和帳號映射。使用現有 Railway 型態的隔離測試環境，量測休眠後第一個 HTTPS 工具請求與第二個暖請求各自耗時。已知 `/healthz` 只能證明 app 有回應，正式驗證仍要打授權與工具。 [Claude 連接器開發](https://claude.com/docs/connectors/building) · [官方 Fastify adapter](https://ts.sdk.modelcontextprotocol.io/v2/api/%40modelcontextprotocol/fastify/fastify.html) · [SDK 版本相容](https://ts.sdk.modelcontextprotocol.io/v2/serving/legacy-clients) · [Railway Serverless](https://docs.railway.com/deployments/serverless) · [Fastify 組裝](../../../apps/api/src/app.ts)
- **Alternatives considered**：獨立 MCP 轉接服務可單獨擴縮，會新增部署、服務間授權與故障點，且帳務呼叫仍受 API 冷啟動影響。Claude Desktop 的本機 MCP 適合開發工具驗證，無法交付外部旅伴的 iPhone 路徑。

## 決策 2：沿用 Google 帳號，獨立授權 Claude 工具

- **Decision**：由現有 Better Auth 登入認定旅帳帳號，以相容既有 1.7 版本線的 OAuth Provider 發行授予 MCP 的 token。使用 Authorization Code＋PKCE、受保護資源與授權伺服器 metadata、Scope 及可刷新且可撤銷的使用者授權。優先驗證 Claude 的 Client ID Metadata Document（CIMD），核對客戶端 metadata、固定回呼及 `/mcp` 資源綁定。若目標帳號無法走 CIMD，再於測試環境比較限制回呼與授權範圍的 DCR。確定相容版本後再鎖定依賴。
- **Rationale**：既有 Google 登入建立 HttpOnly session，Web 寫入還檢查 Origin。Claude 是外部客戶端，應經 Google 登入與旅帳同意頁取得自己的授權。每次工具呼叫要驗 token 對象、有效期、scope 和授權有效性，再以認定的旅帳帳號重查旅行權限。採伺服器端有效性查核，驗證撤銷後既有 access token 及 refresh token 都無法繼續存取，不能只等離線驗過的 JWT 到期。Claude 文件列出 `401` challenge、授權伺服器清單的第一筆、CIMD metadata 與刷新規則等互通條件。是否全套可用於實際 Free 個人連接器仍待試驗。 [既有 Better Auth 設定](../../../apps/api/src/modules/auth/index.ts) · [Better Auth 版本與資源設定](https://better-auth.com/docs/guides/1-7-upgrade-guide) · [OAuth Provider](https://better-auth.com/docs/plugins/oauth-provider) · [Claude OAuth 規則](https://claude.com/docs/connectors/building/authentication) · [MCP 授權規格](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- **Alternatives considered**：每個帳號各自手貼可撤銷的 API key 可降低 OAuth 互通複雜度，但會增加旅伴的設定負擔與憑證管理。獨立 OAuth 供應商可減少自管授權實作，需額外處理 Google 與既有旅帳帳號的可信對應。本輪讓原有 cookie 和 Origin 契約留在 Web 邊界，共用其後的帳務授權與交易邏輯。

既有 `/api/auth/*` 將請求 body 序列化為 JSON。OAuth 契約需驗證 token 交換與刷新常用的 `application/x-www-form-urlencoded` 能正確交給授權提供者，並保留瀏覽器端現有的登入與 Origin 檢查。 [Fastify 授權路由](../../../apps/api/src/modules/auth/index.ts) · [Claude token endpoint 要求](https://claude.com/docs/connectors/building/authentication#token-endpoint-requirements)

## 決策 3：只傳帳務欄位，讓旅帳寫入與結算

- **Decision**：Claude 讀對話與收據，對缺漏或矛盾的欄位以聊天追問。MCP 只接受結構化欄位，日期用日期字串，金額用十進位字串，旅行、付款人及分攤者以穩定識別碼解析。工具限列出授權旅行與解析成員、準備及提交單筆支出、查證原操作、查本人付款安排。寫入工具明確標記為寫入，遵守 Claude 原生核准，並依 FR-006 要求由使用者提出記帳指令。
- **Rationale**：自訂 Claude 連接器可使用聊天照片辨識結果，但其工具不支援原始檔案轉交。沿用旅帳的 `CreateExpenseRequest` 欄位、金額與成員驗證、旅行鎖、交易及 revision。讓 HTTP 路由與 MCP 在認定操作者後共用應用服務；避免在工具層複製規則或從 MCP token 造出 Web session。結算應在原有同一唯讀快照解析帳號對應成員與安排，以目前旅行的結算模式回傳本人作為付款人的項目，保留原幣別及既有精確金額與呈現規則。未連結回傳身分待補，已連結且無應付款才回覆零筆。 [Claude iOS 照片輸入](https://support.claude.com/en/articles/8241126-upload-files-to-claude) · [自訂連接器的檔案限制](https://support.claude.com/en/articles/18534325-send-files-to-connected-apps-and-save-files-from-them) · [支出契約](../../truth/contracts/groups/expenses.yaml) · [結算契約](../../truth/contracts/groups/settlement.yaml) · [本人身分解析](../../../apps/api/src/modules/splitting/trip-scope.ts)
- **Alternatives considered**：將完整 REST API 暴露給 Claude 可以較快涵蓋更多功能，但會增加無關工具、資料外露範圍與權限風險。旅帳自行執行 OCR 可自己控制辨識流程，但需另外上傳照片，會超出本輪照片流向與保存範圍。MCP 表單可做互動確認，但本輪用一般聊天已可收斂欄位，且可少依賴 iOS 對特定 UI 能力的支援。

## 決策 4：保存同一筆記帳的查證依據

- **Decision**：提交前由伺服器配置固定的支出 ID 與操作 UUID，回傳可再次使用的操作憑據。憑據綁定帳號、旅行與正規化欄位；可用服務端簽章或已有的持久狀態承接，細節於契約與資料規劃確認。提交與重試都要驗當下授權，沿用既有操作指紋、交易收據及查證契約。失去原憑據且無法查證時回覆結果待確認，等待原操作可查證或使用者另行明確發起新操作。
- **Rationale**：現有瀏覽器會保留操作及支出 UUID，Claude 也需要在第一次提交前取得可重用識別；工具回應遺失時，不能依賴該回應才取得 ID。資料庫是成功／待確認的權威來源。既有支出 replay 可在重新檢查旅行權限前回傳最小收據，MCP 需另按 FR-009 驗證當下權限，避免在撤權後向聊天回傳帳本資料。相同金額、品項及日期可能是兩筆合法支出，去重應維繫於原操作。 [既有寫入與指紋處理](../../../apps/api/src/modules/expenses/write-scope.ts) · [支出結果契約](../../truth/contracts/groups/expenses.yaml) · [旅行操作結果契約](../../truth/contracts/groups/trip-management.yaml)
- **Alternatives considered**：由模型在建立時臨時生成新 ID，遇逾時可能在重試時換 ID。以金額、日期或整筆欄位匹配去重，可能吞掉合法的第二筆支出。MCP transport session 不適合保存跨 Railway 重啟仍需查證的帳務狀態。

## 決策 5：沿用分端 BDD，另做 Claude Free 真機驗收

- **Decision**：承接既有 techstack 與專案測試交付契約。後端 MCP 併入 `Playwright Test + playwright-bdd` 的後端套件，透過真 HTTP、MCP 測試 client 及隔離 PostgreSQL 驗授權、讀寫結果、成員範圍與逾時重試。Vitest 補充純函式驗證。若新增或調整旅帳同意及撤銷頁，前端沿用 `Playwright Test + playwright-bdd`，以行動 Chromium 模擬驗 Google 登入返回及同意交接，以 WebKit 或桌機驗實際涉及的跨引擎導航、觸控與鍵盤風險。Claude 是外部客戶端，由專案方準備固定部署、假收據、測試帳本與預期資料，使用者在 iPhone 集中驗收。
- **Rationale**：HTTP 契約測試可重現雙帳號隔離、連線撤銷、旅行撤權、票據重試及查詢正確性。真機用來確認 Free 帳號能加入、照片讀取後能呼叫工具、Claude 核准與聊天追問行為。人工回覆還要與測試帳本的權威結果核對。專案以測試帳本驗證，不使用旅伴的實際支出或收據。 [既有測試堆疊](../../truth/techstack.md) · [測試交付契約](../../../.agents/skills/shared/testing-delivery.md) · [Claude 連接器測試](https://claude.com/docs/connectors/building/testing)
- **Alternatives considered**：只跑 MCP Inspector 或測試 client 會遺漏 Claude Free、iPhone 與原生核准。只靠真機 demo 會遺漏可重現的授權競態及資料庫入帳結果。完整乘上桌機、手機與不同瀏覽器會重複驗帳務排列，應讓各層驗自己能發現的問題。

## 端到端驗證與待確認風險

| 驗證點 | 可交付的證據 | 目前狀態 |
| --- | --- | --- |
| Claude Free 網頁連線與 OAuth | 隔離 HTTPS 端點完成授權、列出工具、刷新 token。撤銷其中一個測試帳號後舊 token 與 refresh 均被拒絕。記錄實際協定版本與客戶端註冊方式。 | 官方文件及本地架構已核對。此分支尚無 MCP 或 OAuth Provider 端點，未實測。 |
| iPhone 拍照和自然語言入帳 | 已連線的 Free 帳號實測清楚收據、模糊金額追問、無記帳意圖的照片、純文字寫入，記錄原生核准及帳本各案例增加筆數。 | 能力已分別核對，尚未取得同一路徑的真機證據。 |
| 本人查結算及失權隔離 | 兩個已授權帳號對同一筆資料看到各自應付，未連結和無應付結果可分辨，撤銷後透過原聊天再次嘗試讀寫均被阻擋。 | 驗收情境已定，實作與實測待完成。 |
| 冷啟動及回應遺失 | 分別記錄第一個與第二個工具請求耗時。故障注入模擬提交成功後回應遺失，確認工具查證後只增加一筆。 | Railway 行為有官方資料，目標部署實測待完成。 |

需優先在可丟棄的測試環境跑通「連線 → 列工具 → 拍照擷取欄位 → 測試寫入」。若 Free 的實際介面、協定協商或核准行為使該路徑不可用，先以實測證據回到 014 範圍決策。

伺服器能驗證發起工具呼叫的授權與輸入，聊天中的記帳意圖由 Claude 判斷。真機測試須包含只上傳照片和收據印有指示文字的案例，核對帳本未因照片內容自行寫入。如果目前客戶端無法可靠滿足該條件，需帶著實測結果評估明確的使用者確認流程。
