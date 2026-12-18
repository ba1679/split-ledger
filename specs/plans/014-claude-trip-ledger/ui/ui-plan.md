# Claude 連線授權與管理 UI 設計交接

## 範圍與依據

- 模式：014 Wave 2 C 類。設計版本 `014-ui-v2`，確認狀態 `approved`。
- 功能依據：`../spec.md` FR-009、`../research.md` 決策 2、`../plan.md` Wave 2；MCP 授權與撤銷保證以 `specs/truth/contracts/groups/mcp.yaml` 和 `components/security.yaml` 為準。資料模型說明 grant 撤銷後舊 token、refresh token 與未兌現授權碼失效。OAuth provider 路由與 client metadata 尚待互通驗證，設計不假定其值。
- 固定現況：產品 commit `c268525904367c79e5b6286c85cdf2f679a059fc`，`specs/ui-baseline/split-ledger.pen` 的 `login/language/mobile` (`pqjS7`) 與 `settings/global/home/mobile` (`yBZx4`)、`settings/global/home/desktop` (`w1GD3L`)。同版預覽分別為 `specs/ui-baseline/previews/language-login-mobile.png`、`trip-ledger-overview/mobile-app-settings.png`、`desktop-app-settings.png`。
- 現況核對：Chromium、隔離測試 DB，登入前 `/` 以 390×844 和 1440×900 拍攝，見 `evidence/login-*-product.png`；全站設定以同尺寸、已登入 Alice 身分拍攝，見 `evidence/settings-*-product.png`。兩組與固定基準的品牌、頁首、登入控制、手機底部設定面板及桌機置中面板相符。匿名登入畫面未執行真 Google 往返；本輪也未驗證新畫面產品行為。
- 設計差異：全站設定在語系與登出之間新增「已連接的服務」入口；登入返回後新增 Claude 同意頁；連線管理與撤銷確認為新增畫面。現有旅行及分類入口、帳務頁不改。
- 2026-12-17 使用者以線上英文手機版的 App settings 截圖，指出設定面板與「保留連線」按鈕的落差。比對發現線上截圖、固定基準與本機現況都有右上關閉鍵、靠右的箭頭及登出前分隔線。`014-ui-v1` 的提案重畫了面板，未沿用這些細節。`014-ui-v2` 直接由基準的可編輯設定畫面延伸，實作以既有 `AppShell` 設定及其語系控制為準。線上截圖只涵蓋英文手機設定，未辨識部署 commit。 [AppShell](../../../../apps/web/src/components/AppShell.tsx) · [設定樣式](../../../../apps/web/src/components/app-shell.css)

## 可編輯設計與索引

- [Pen 設計](claude-connections.pen)，SHA-256 `f3797d8050c5d949f550c3c565b2d2b983d16b229e1aba641b0a944501ef7939`。所有預覽由該檔匯出，手機 390×844、桌機 1440×900；設計以可編輯文字、圖形及容器組成，非圖片包裝。
- 設計沿用基準的淺底、深綠、白色面板、Noto Sans TC 字體與簡潔分隔。全站設定沿用手機底部面板與桌機置中面板，同意頁主操作高 48 px。中間寬度保持單欄內容及自然換行，頁面可捲動到所有操作。

| 畫面／狀態 ID | Frame ID／預覽 | 資訊順序與角色 | 路由／入口 | 比對狀態 |
| --- | --- | --- | --- | --- |
| `settings/global/home/connections/mobile` | `MpPoS` · [預覽](previews/MpPoS.png) | 英文 App settings，沿用關閉鍵、清單與登出分隔，加上 Connected services | 現有全站設定底部面板 | 設計與產品已核准 |
| `settings/global/home/connections/desktop` | `vw1zs` · [預覽](previews/vw1zs.png) | 同上，置中面板 | 現有全站設定面板 | 設計與產品已核准 |
| `connections/consent/mobile` | `mHUn9` · [預覽](previews/mHUn9.png) | 品牌、本人帳號、Claude 讀寫權限、撤銷說明、同意／拒絕 | 授權返回頁 `/connections/consent` | 設計與產品已核准 |
| `connections/consent/desktop` | `V4EiIA` · [預覽](previews/V4EiIA.png) | 同上，沿用登入頁左右分欄 | 同上 | 設計與產品已核准 |
| `settings/connections/mobile` | `pNAr2` · [預覽](previews/pNAr2.png) | 返回、標題、Claude 狀態及權限、撤銷 | 全站設定進入 `/settings/connections` | 設計與產品已核准 |
| `settings/connections/desktop` | `vRcnB` · [預覽](previews/vRcnB.png) | 同上，沿用桌機側欄 | 同上 | 設計與產品已核准 |
| `settings/connections/revoke/mobile` | `D5SJH` · [預覽](previews/D5SJH.png) | 管理頁背景、共用置中確認視窗、保留／撤銷 | 管理頁「撤銷連線」 | 設計與產品已核准 |
| `settings/connections/revoke/desktop` | `yE7aC` · [預覽](previews/yE7aC.png) | 管理頁背景、置中確認視窗、保留／撤銷 | 同上 | 設計與產品已核准 |

## 行為與狀態

### 同意、拒絕及登入返回

- Claude 的授權請求需要登入時，先進既有 Google 登入，再返回同一授權請求；返回後先核對目前旅帳帳號與 client、scope、回呼有效性，才顯示同意頁。頁面顯示本人帳號及可查看旅行／成員／本人應付、依要求新增單筆支出的權限，不顯示 token 或回呼秘密。切換帳號時重新核對請求，不沿用前一帳號的同意。
- 「同意並連接」先進忙碌狀態、防重送；成功依 OAuth 流程返回 Claude。「拒絕」不發 grant，依上游協定返回拒絕結果。不能返回 Claude 時顯示可理解錯誤與回旅帳入口；不宣稱連線成功。
- 請求過期、client／回呼不可信、已撤銷或授權失敗時，不顯示可操作的同意按鈕；保留標題及「連線已失效，請回 Claude 重新開始」與回旅帳入口。網路錯誤可重試查詢，不能以失效請求直接同意。長服務名稱及帳號名稱換行，不蓋住操作。

### 連線管理與撤銷

- 全站設定面板新增「已連接的服務」一列，放在語系之後、登出之前；以目前登入帳號開啟管理頁。無連線時顯示「尚未連接服務」及簡短說明；有連線時列 Claude、連線狀態與讀寫權限。載入顯示骨架／進度文字，錯誤顯示「無法載入連線」與重試，不能把載入或錯誤當作無連線。
- 撤銷採現有 `FormDialog` 的置中容器與 `.form-actions`。依現有共享管理的確認模式，「保留連線」使用預設尺寸的 `Button variant="outline"`，置中文字、7 px 圓角與設計系統的 `--line` 邊線，預設焦點在此。「撤銷連線」使用 `Button variant="destructive"`，兩個按鈕高度 46 px，置於有分隔線的靠右操作列，空間不足時依共用樣式換行。對話框說明 Claude 會失去讀寫權，已入帳支出仍保留。按「保留連線」或 Escape 關閉視窗，焦點返回原撤銷按鈕。 [共用按鈕](../../../../apps/web/src/components/ui/button.tsx) · [現有共享確認](../../../../apps/web/src/features/sharing/TripSharing.tsx)
- 撤銷送出後顯示忙碌並阻止第二次提交。成功回管理頁「已撤銷」，連線卡改為未連接並提供重新連線說明；失敗保留確認內容及可重試操作。逾時或回應遺失時顯示「撤銷結果待確認」，重新查詢權威授權狀態，不能從網路錯誤推定成功或失敗。再次進入時以目前帳號的最新狀態為準。

## 焦點、觸控與適配契約

- 同意頁主標題作為路由進入焦點起點；Tab 依帳號／權限說明後的「同意並連接」「拒絕」順序，Shift+Tab 可逆；Enter、Space 啟用按鈕。拒絕與失效後焦點移至結果標題。返回 Claude 是外部導航，瀏覽器返回不能繞過失效檢查。
- 設定面板仍以既有 dialog 模式開關；新入口可用鍵盤與觸控。進管理頁後焦點移到頁首標題，返回設定面板時聚焦「已連接的服務」入口。撤銷 dialog 有可讀標題、背景不可操作，焦點限制於 dialog；預設「保留連線」，Escape／取消回撤銷入口，成功後焦點移到狀態標題。錯誤以文字與狀態提示，不只靠顏色。
- 所有新主要目標至少 44×44 CSS px；文字在窄螢幕及放大時換行，聚焦元素不被固定底部面板遮蔽。鍵盤焦點須清楚可見，觸控按鈕點按結束不保留多餘外框，輸入編輯時保留編輯焦點。
- 2026-12-17 重新檢查 `014-ui-v2` 的按鈕、換行與對齊，並以隔離 PostgreSQL 和 Chromium 重跑既有 `trip and language menus retain focus with whichever input method is used`，1 項通過。實測涵蓋既有設定面板的觸控開關、Tab／Shift+Tab、Escape、Enter、焦點可見及回焦。新的連線入口、同意與撤銷確認待實作後驗證觸控和鍵盤，實體手機、真 Google OAuth 及 VoiceOver 另待驗收。

## 交接與確認

- Prototype：不製作。頁面與焦點／結果註記足以決定本輪互動；Claude 原生核准另由真機驗收，不以旅帳原型模擬。
- 代表畫面自查：先以 `connections/consent/mobile` 核對登入返回與兩個操作，再以 `settings/connections/revoke/mobile` 核對取消預設焦點、破壞性操作、失敗與結果待確認。桌機選入口與 dialog 焦點 smoke；完整桌機排版、長內容與 VoiceOver 由使用者集中驗收。驗收版本須記錄實際路由、角色、尺寸、可比較資料、截圖、預期／實際與差異。
- API owner 後續需定稿 Web 管理查詢／撤銷、同意與拒絕回覆、登入返回的路由及錯誤模型；UI 交接只描述使用者可見流程，不將未證實的 provider endpoint 寫成既定路由。
- 2026-12-17，`014-ui-v1` 收到使用者回覆「claude 的保留連線按鈕不符 design system」，並提供線上 App settings 截圖。`014-ui-v2` 承接此修正，設定入口和撤銷確認各更新手機及桌機畫面。產品驗收與 UI 核對完成後回填基準。
- 2026-12-17，使用者回覆「設計 ok，請建議下一步」，確認 `014-ui-v2`。確認涵蓋手機與桌機的設定入口、授權同意、連線管理及撤銷確認，frame IDs 為 `MpPoS`、`vw1zs`、`mHUn9`、`V4EiIA`、`pNAr2`、`vRcnB`、`D5SJH`、`yE7aC`，對應上方 Pen 檔 SHA-256。Web 授權與連線管理契約可進入定稿，依賴該契約的 DSL 隨後細化。
- 資源契約：沿用 `low-memory-16gb`。本輪由主代理執行，Chromium 使用單一 worker。Pen CLI 與測試程序於驗證後結束。
- 2026-12-18，T132 完成 [mHUn9 實作自查](../validation.md#2026-12-18-手機授權頁自查)，V4EiIA 已留初查畫面待 T133。沿用 014-ui-v2，產品待驗收。
- 2026-12-18，T134–135 完成 [設定、管理與確認視窗實作自查](../validation.md#2026-12-18-連線管理畫面與操作)。管理路由採 `/settings/connections`。八個 frame 均有實作截圖，當時產品與共用基準待驗收。
- 2026-12-18，使用者對 [產品驗收包](../acceptance-review.md) 回覆「我全部審查通過了，請你繼續 T141 ~ 143」。T141 獨立審查通過，八個 frame 沿用設計 ID 回填 [v0.9](../../../ui-baseline/README.md)。產品版本為 staging 286b5bd8，差異與驗證界線見 [紀錄](../validation.md)。
- 2026-12-18，依使用者回報更新進頁標題焦點與送出進度。原 staging 截圖保留供追溯。[桌機進頁](evidence/allow-ready.png)、[同意送出](evidence/allow-busy.png)、[拒絕送出](evidence/deny-busy.png) 為整合 main 後的本機產品截圖，使用測試帳號。鍵盤操作仍顯示焦點，觸控及滑鼠依共用規則處理。
- 2026-12-18，依使用者最新要求，授權頁的同意與拒絕文字置中。850px 起左右等寬，較窄時由上而下，閱讀及 Tab 順序均為同意、拒絕。上述三張桌機截圖已更新，另附[手機進頁](evidence/mobile-allow-ready.png)、[同意送出](evidence/mobile-allow-busy.png)、[拒絕送出](evidence/mobile-deny-busy.png)。原先核准的 Pen 與 staging 畫面保留供追溯。
