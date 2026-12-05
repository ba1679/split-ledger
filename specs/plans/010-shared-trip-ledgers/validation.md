# Plan 010｜驗證紀錄

## T144 共享資料遷移

- PostgreSQL 18.3 的隔離資料庫從空庫、0003 及 0005 三種前態執行正式 migration。舊支出的建立者等於原旅行擁有者，初始版本為 0。JPY／TWD 帳務與相鄰旅行的既有識別、付款分攤、還款、結清、調整和縮圖快照維持一致。重跑保留原 migration 紀錄與資料。
- 驗證待接受邀請、有效共享帳號、已連結同行者與待審認領的唯一性，並確認跨旅行同行者引用遭拒。永久刪除移除共享資料，原最小操作收據仍可保留且禁止刪改。
- 部署採維護窗口。停止舊版 API 寫入後，由新版 API 啟動執行正式 migration，再開放請求。本輪僅在隔離測試環境執行。
- 支援測試 3/3，既有支出 API 13/13，API typecheck 與修改檔 ESLint 通過。執行版本為 HEAD `7717407` 加 T130 與 T144 工作樹，Node 24.22.2、pnpm 11.25.0、單一 worker。 [命令與 log](checks/T144.log) · [前後快照](checks/test-results/T144/trip-management-trip-migra-b90cd-nforces-sharing-constraints/legacy-ledger-snapshots.json)

## T163 API 回歸與並行交易

- 正式 API BDD 全跑 489 例，初跑 488 通過。清除分類的舊斷言漏算版本遞增，已修正測試並重跑該分類 feature 14/14。支援測試全跑 403/403（含 migration 與交易 rollback），純函式 39/39。 [API](checks/T163-api.log) · [分類補跑](checks/T163-api-category-recheck.log) · [支援](checks/T163-support.log) · [單元](checks/T163-unit.log)
- 獨立 PostgreSQL 請求 6/6。以旅行列 barrier 核對接受與撤回的兩種順序、兩筆認領核准、撤權與支出的兩種順序，以及重送同 UUID。查驗寫入、拒絕及收據唯一性。 [並行](checks/T163-sharing-race.log)
- 分類分析 0／500／5000 筆成本與精確資料驗證 3/3。大量 seed 依 migration 填寫原擁有者為建立者，保留原資料尺度、分類及分攤分布。實際一致快照保留四個 SELECT，5000 筆三次 API 回應約 98–111 ms。 [成本 log](checks/T163-cost.log) · [0 筆](checks/T163-cost-0.json) · [500 筆](checks/T163-cost-500.json) · [5000 筆](checks/T163-cost-5000.json)

## T164 B 類真實產品畫面

- Chromium 390×844 新例 4/4；WebKit 390×844 的共同支出觸控 1/1；Chromium 1440×900 原同行者多幣別總覽 1/1。既有共同支出、分析與結算 47/47。 [Chromium](checks/T164-chromium.log) · [WebKit](checks/T164-webkit.log) · [桌機](checks/T164-desktop.log) · [既有回歸](checks/T164-legacy.log)
- 固定產品 `b916047c2e7311b2bcfd2ebd79fefc67ddd6f7a4` 與本波工作樹各成功捕捉 8 組。比較相同資料及尺寸的新增表單、原支出詳情、帳本總覽及分析頁。新增表單依 v0.3 `c01mB`／`XKz6N`，總覽依 v0.5 `j4FlQR`／`K4fUl`，其他畫面依固定產品。隔離資料含長旅行名稱、同行者及支出項目，JPY 123456789 為額外的長數字樣本。兩端使用繁中與英文，與固定產品比較時以擁有者呈現同一表單和等額個人份額。
- 表單與捲動操作區的欄位順序、付款／分攤選項、摘要、詳情位置與分析圖表一致。手機長數字在原金額輸入欄只呈現部分數位，捲動區每人分攤完整呈現；兩版本在相同資料下皆如此。
- [手機英文表單](ui/evidence/b/current-form-mobile-en.png) · [手機英文付款及分攤](ui/evidence/b/current-form-actions-mobile-en.png) · [繁中詳情](ui/evidence/b/current-detail-mobile-zh-Hant.png) · [英文桌機總覽](ui/evidence/b/current-summary-desktop-en.png) · [繁中個人分類](ui/evidence/b/current-analysis-mobile-zh-Hant.png) · [雙語、兩尺寸完整對照](ui/evidence/b/) · [固定產品執行](checks/T164-visual-baseline.log) · [工作樹執行](checks/T164-visual-current.log)

## T165 Web 查詢及分頁回歸

- 共用旅行詳情查詢選項於表單、總覽、分析及 Shell 使用相同帳號與旅行 key。B 類 Chromium 4/4、WebKit 觸控 1/1、桌機 1/1。
- 既有 55 例首輪 53 通過。分頁測試補入舊資料建立者，進一步修正命中測試，排除既有固定頁首、手機底導與浮動記帳的幾何範圍，仍確認露出的列表列可操作及只有原尾端狀態忙碌。該 feature 重跑 5/5。雙語兩尺寸畫面重拍 8/8，版型比對見上節。
  [既有回歸](checks/T165-legacy.log) · [分頁補跑](checks/T165-pagination.log) · [畫面重拍](checks/T165-visual.log)

## T220–T223 已確認的分類及 C 類產品

- 旅行分類查詢、重驗、撤權與舊私人分類，共 79/79，涵蓋只在別趟旅行使用及最後一筆分類關聯已清除。 [API](checks/T221.log) · [契約](../../truth/contracts/groups/expenses.yaml)
- Chromium 390×844 共 17/17，包含 C 類 13 例及 B 類 4 例。WebKit 390×844 的邀請登入返回、認領、付款觸控共 3/3。桌機 Chromium 1440×900 的撤回、認領審核及多幣別總覽共 3/3。兩瀏覽器使用隔離資料庫及測試 Google 提供者。 [Chromium](checks/T223-final-chromium.log) · [WebKit](checks/T223-final-webkit.log) · [桌機](checks/T223-final-desktop.log)
- 邀請新 fragment 取代舊前態、原邀請已提交後只重試讀取、舊請求晚回應、支出重新讀取時保留有修改欄位，以及快取暖機後的 404 或 503，6/6。獨立複查核對受影響程式、原 UUID 查證與最新授權，無未結事項。 [復原測試](checks/T223-recovery-final.log)
- C 類畫面以使用者 2026-12-04 核准的 d5 SHA-256 `e191a77fe7ad2901cf4e530a318e13326a2759465ab7065e40425581b5c45489` 為比對依據。產品為 HEAD `7717407` 加本輪工作樹。兩語系、手機 390×844、桌機 1440×900 各捕捉 6 個入口，4 個捕捉情境通過且無水平溢出。比對範圍見下表。

| 畫面 | 核准 frame | 產品證據及比對 |
| --- | --- | --- |
| 我的旅行 | 手機 d20001l／d2000v7，桌機 d2000g1／d2000JN | 共享標記與 owner-only 控制依角色顯示，沿用旅行卡與原 AppShell。 [英文桌機](ui/evidence/c/shared-home-desktop-en.png) |
| 擁有者同行者 | 手機 ent00100／ent00208，桌機 ent00151／ent00259 | 共享與邀請從既有同行者入口進入，原新增同行者表單保留。 [繁中手機](ui/evidence/c/owner-members-mobile-zh-Hant.png) |
| 未連結的帳本 | 手機 d20005r／d2000zd，桌機 d2000kg／d2000O2 | 個人摘要及應收應付卡呈現未連結提示，原分析及記帳入口保留。 [英文手機](ui/evidence/c/unlinked-ledger-mobile-en.png) |
| 共享與邀請 | 手機 d20008L／d2000Cx，桌機 d2000nC／d2000Ro | 邀請為主按鈕，移除／撤回／拒絕採 danger 線框。真實測試同時有多位成員及待審資料，後續卡片隨資料量往下延伸。長電郵能換行或於原輸入欄操作。 [繁中手機](ui/evidence/c/sharing-management-mobile-zh-Hant.png) · [英文桌機](ui/evidence/c/sharing-management-desktop-en.png) |
| 共享成員同行者 | 手機 d2000cl／d2000G7，桌機 d2000rm／d2000V8 | 候選與原成員清單共處，未選候選時送出停用。退出入口位於成員區塊下方右側，使用 danger 文字且觸控高度至少 44px。 [繁中手機](ui/evidence/c/member-directory-mobile-zh-Hant.png) |
| 邀請接受 | 手機 d2000fI／d2000Ju，桌機 d2000uL／d2000Yx | 手機沿邀請品牌面板，桌機使用 480px 置中卡。本次接受狀態畫面顯示旅行名稱和相符帳號條件，保留標題語意。 [英文桌機](ui/evidence/c/invitation-desktop-en.png) |

[24 張產品畫面](ui/evidence/c/) · [最後畫面執行](checks/T223-final-visual.log) · [核准 d5 原圖](ui/ui-plan.md)

## T166、T224 整合回歸與獨立審查

- 最終產品清單包含 189 個檔案。API BDD 495/495、後端支援 403/403、單元 39/39。並行交易及既有分類成本證據沿用 T163。 [產品版本](checks/T224-product-version.txt) · [API](checks/T224-api.log) · [後端支援](checks/T224-support.log) · [單元](checks/T224-unit.log)
- 正式 Web BDD 生成並列出 41 檔、980 例跨瀏覽器清單。回歸依 [測試範圍](tasks.md#本波工程驗收與後續關卡) 選取：Chromium 覆蓋登入、分類、支出修改／查證、分頁、帳務、生命週期及雙語；WebKit 覆蓋登入、鍵盤日期、帳號切換、帳務與生命週期 24/24。B／C 類手機、觸控與桌機執行見上一節。 [完整清單](checks/T224-web-list.log) · [Chromium 選取](checks/T224-web-chromium-list.log) · [WebKit 選取](checks/T224-web-webkit-list.log) · [WebKit 結果](checks/T224-web-webkit.log)
- Chromium 首輪 282/288。四例補上支出每次有效寫入恰好增加一個版本的斷言，兩例把縮圖檢查限定在目標旅行。包含原六例及獨立還款的五檔補跑 57/57，與首輪合併共 299 個既有 Chromium 案例通過。兩輪產品來源一致。較早的 T166 部分執行仍保留為歷史。 [首輪](checks/T224-web-chromium.log) · [補跑](checks/T224-chromium-recheck.log) · [T166 歷史](checks/T166-web-chromium-part1.log)
- 前端支援 17/17。已知 WebKit 手機分類圖表點按案例 F32、F58 以控制按鈕 2/2 及實際扇區 2/2 通過。 [前端支援](checks/T224-web-support-recheck.log) · [圖表按鈕](checks/T224-webkit-touch-analysis.log) · [圖表扇區](checks/T224-webkit-touch-sector.log) · [補跑結果](checks/T224-recheck-results.tsv)
- 根 typecheck、lint、format、build 全數通過，跨瀏覽器 smoke 4/4。獨立審查核對雙語與兩尺寸證據、邀請及草稿復原、權限快取失效、支出版本斷言及指定旅行縮圖，沒有未結事項。 [工程檢查](checks/T224-command-results.tsv) · [煙霧測試](checks/T224-smoke.log)

## T225 產品實機驗收入口

- 2026-12-05（Asia/Taipei）使用者確認：「我用受邀帳號驗過了，部分付款、付清跟刪除支出後返回總覽都正常，「TWD 已平衡」也沒問題。T225 驗收通過，繼續 T226 吧。」此回覆對應下列產品版本；各裝置與 VoiceOver 的個別操作結果未在本次回覆列明。

- [T225 HTTPS 測試站](https://table-deeper-upgrading-virginia.trycloudflare.com/) 沿用原測試資料庫。驗收版包含共享成員自行登記結算付款與支出刪除後返回總覽的修正，產品來源 SHA-256 為 `4d5f01ba8676a21d6fe80682c72ab390927477fbb88701f75cc18039d792c643`。從「同行者」進入「共享與邀請」。 [目前版本](checks/T225-overview-verification-product-manifest.txt) · [原 T224 版本](checks/T224-product-manifest.txt)
- 測試站在這台 Mac 的 Docker 執行，透過 Cloudflare Quick Tunnel 對外提供 HTTPS。驗收期間維持 Mac 在線及 Docker 執行。若隧道停止，重新開站需要登記新的 Google 回呼。應用程式以 189 個來源檔案重新建置，前端沿用 T224 的正式建置檔。PostgreSQL 18.3 使用獨立空白卷，套用六筆 migration，初始帳號及旅行各 0 筆。資料庫和應用埠未發布至主機。
- Google OAuth 用戶端已存入該站的專用 HTTPS 回呼。公開健康檢查回 204，登入頁於 390×844 和 1440×900 都能操作，且無水平溢出。Google 接受精確回呼並開啟登入頁，容器也可連 Google token 端點。兩帳號實際登入、邀請與跨裝置驗收由 T225 執行。首次架站補上遷移測試對舊支出建立者及初始版本的斷言，部署測試 7/7。
- 驗收回饋修正：正式伺服器補上邀請與共享管理頁的直達及重新整理入口，維持 HTML 頁面、API 與靜態資產各自的 404 行為。邀請卡的電子郵件、操作鈕和複製提示之間留 14px，兩按鈕間留 12px。修正版已部署至同一網址與資料庫，公開 `/invite` 從 404 變為 200，原待接受邀請保留。部署 7/7、共享流程 13/13，390×844 與 1440×900 的卡片間距及複製檢查 2/2。
- 第二輪驗收回饋：共享旅行在桌機側欄與手機頁首提供登出。未連結的共享成員新增支出時自行選擇付款人與分攤者，表單提供認領入口，沒有候選人時提示請擁有者新增。英文邀請頁標誌和語言選單排入同一個可換行容器，「退出共享」保留左右各 16px 內距。Chromium／WebKit 兩尺寸 4/4，共享記帳、邀請與登入 20/20，擁有者總覽 4/4。原臨時網域由 Cloudflare 回收，新網域已重驗邀請入口及 Google 回呼。
- 第三輪驗收回饋：撤回邀請和移除成員共用未定義的取消鍵與按鈕容器。修正共用詞條並沿用表單操作區樣式，退出共享確認視窗同步修正。補驗兩種語系、確認區間距、取消焦點及返回原按鈕，同名帳號場景同時核對擁有者看見電郵與同行者入口。唯讀 DB 與請求紀錄顯示兩帳號電郵及 ID 不同且邀請接受成功，該旅行當時沒有啟用的同行者，也沒有認領。同一旅行的同行者名稱仍須可區分。Chromium／WebKit 支援情境 10/10，共享流程 13/13，typecheck、lint、格式與 build 通過，同網址重新部署後健康與頁面檢查通過。
- 加入後直接顯示分帳身分設定。可認領原同行者或申請暱稱，核准後才建立並連結新同行者。擁有者從共享頁依電郵審核，Email 通知列為後續。隔離 Chromium／WebKit 驗收兩條入口 4/4，涵蓋同名帳號、拒絕重複暱稱、待審時未新增、原同行者認領，以及核准後以新身分實際保存 JPY 120 並分攤 JPY 60。既有 Web 17/17、API 41/41、部署 7/7。測試站已套用 `0007_companion_nickname_requests.sql`，有效共享筆數保持一致，公開健康檢查 204。
- 使用者後續確認停止暱稱申請。沒有可選同行者時在接受邀請時以 Google 姓名新增；有可選對象時，由受邀者選定後立即連結，原同行者 ID 與歷史金額不變。認領及加入驗證受邀的 Google 電郵，同名者的帳務畫面用部分電郵區分。Chromium／WebKit 新流程 4/4，既有 Web 17/17、API 59/59、部署 7/7。測試站已套用 `0008_google_companion_identity.sql`，原有兩筆有效共享及兩筆已核准決策均保留。
- 有效共享成員可修改及刪除旅行內所有新舊支出。API 70/70，涵蓋跨建立者寫入、實付歷史、有效共享檢查與舊版本拒絕。Chromium 共享與帳本流程 17/17，WebKit 重跑擁有者舊支出情境 1/1，涵蓋完整表單及刪除遇版本衝突後重新讀取。部署測試 7/7。公開健康檢查回 204，邀請、共享頁及新前端資產回 200，更新前後支出與有效共享筆數一致。
- 已連結且仍有存取權的受邀者可在「分帳結算」點自己的「記錄付款」。先記錄實付 JPY 300，確認原欠 JPY 500 剩 JPY 200，再付剩餘金額並由擁有者核對兩筆實付。API 付款與並行測試 10/10，涵蓋他人付款、未連結及撤權拒絕。Chromium／WebKit 付款流程 8/8。Chromium 擴大結算／共享回歸 50/51，唯一紅燈為既有總覽的幣別摘要「TWD 已平衡」與舊測試預期逐人成員列「已結清」不符。本版與前版的總覽相關產品檔案 SHA 相同。
- 自行付款版的 API 結算及共享回歸 87/87、部署測試 7/7。公開健康檢查回 204，結算頁與新版資產回 200。更新前後還款、結清及有效共享筆數一致。
- 追溯 009 v2 已驗收手機／桌機總覽，當一個幣別的成員淨額全為精確零且沒有付款安排時，總覽確定顯示一列「TWD 已平衡」。更新舊總覽斷言及 DSL，保留結算頁逐人「已結清」的檢查，並核對 JPY 應收應付及結算資料未被改寫。擴大回歸另重現刪除後重新讀取已刪支出，使表單先卸載而停在舊網址。修正確認刪除後只將支出明細快取標記過期，讓導頁完成，並加入刪除成功提示、導頁及請求順序斷言。兩個案例在 Chromium／WebKit 各重跑兩次，8/8。
- 最終 Chromium 結算及共享回歸 51/51，Chromium／WebKit 總覽、付款、刪除與失權快取回歸 24/24，部署 7/7。失權回歸改用現行支出表單實際項目欄位核對，仍驗證權限待查或拒絕時不顯示舊資料。正式測試站公開 `/healthz` 回 204，結算及新版前端資產回 200，部署前後支出、還款、結清與有效共享筆數一致。
- 兩個真 Google 帳號。由甲於同行者頁建立並自行轉傳指定乙的邀請，先以不符的帳號查看，再切換至乙完成登入返回與接受。核對共享旅行可從清單進入，其他旅行資訊維持隔離。
- 在手機由乙接受後選擇既有同行者，核對立即連結並以 Google 姓名顯示歷史帳務。用另一趟沒有候選人的旅行核對接受時的自動加入及同名辨識。由乙新增支出，並挑一筆甲在邀請前建立的測試支出完成修改、確認刪除。甲在桌機修改另一筆乙開啟的支出，核對乙的舊草稿能顯示衝突並保留原輸入。另用兩趟測試旅行分別測甲移除與乙退出，再重開舊連結，核對共享帳本及支出均無法讀取。
- 核對繁中及英文的長電郵、鍵盤與 VoiceOver，包含焦點返回、錯誤及成功播報。使用者確認時記錄測試版本、實際裝置、兩帳號流程與原回覆。正式 UI 基準更新依 T226。

## T226 UI 基準回填

- baseline-v0.6 依 T225 已驗收版本的 194 個來源檔案回填。使用隔離 PostgreSQL、Chromium、正式 API 與測試帳號，390×844 及 1440×900、繁中及英文共 4/4 產品擷取流程通過，保存 92 個產品畫面。Pencil CLI 0.3.19 匯出同尺寸的 92 張畫面預覽及索引／元件預覽。 [版本、畫面與對照](../../ui-baseline/shared-trip-ledger-baseline.md)
- 6 個共用元件各有有效引用。2,644 個既有節點資料及原有變數均一致，三個根區僅在必要處擴展外框並各新增一組。以同版 CLI 重新匯出 `j4FlQR`、`K4fUl`、`c01mB`、`pqjS7`，新舊 PNG 逐位元組相同。畫布 SHA-256 `35bb0e66545820708eeb82b5422c225c3b1201e668063bcd230dad7c1dac8cce`。 [機械核對](../../ui-baseline/evidence/shared-trip-ledger-backfill-checks.json)
- 未參與回填的審查者獨立重算產品及畫布指紋、核對 92 組圖檔索引及尺寸、比對舊節點與元件引用，抽查雙語邀請、視窗、同行者連結、付款、刪除和修正後的分析與分類畫面。無阻擋事項。分類選單展開的焦點外框和箭頭方向差異已記到基準文件。
- 16 GiB 單一 worker。截圖測試與 Pencil 匯出程序已結束，隔離測試 DB 已停止，T225 原測試站繼續保留。

## PR 收尾驗證

- **使用者人工驗收**。2026-12-05（Asia/Taipei）使用者在本機前端 `http://127.0.0.1:5173` 實測 FR-007／FR-011 的重新加入流程，回覆「OK，我手動驗證通過。」確認範圍是接受新邀請後自動連回原同行者，接續既有分攤與欠款。
- **版本追溯**。人工驗收版為 `010-shared-trip-ledgers` 的 `c03d313` 加工作樹。逐檔比對 `0009_share_companion_history.sql`、`companion-link.ts`、`invitations.ts`、`shares.ts`、`InviteLanding.tsx`、`TripLedger.tsx`，與整合 `origin/main`（`b561d79`）後的 PR worktree 內容一致。這六檔以列出順序串接路徑、NUL、內容、NUL，SHA-256 為 `6e1c0044c7f92f0101d26d7b42084fb37c9cf4fffa24ed05790b20b61ff815e2`。
- **既有證據**。重新加入復用已連結同行者的帳本畫面。T225 與 T226 的畫面驗收、比對與基準仍對應各自記載的產品版本。本次手動回覆僅記錄自動連回旅程。
- **整合回歸**。整合 `origin/main`（`b561d79`）後，API BDD 498/498、API 支援 414/414、部署 7/7、單元 39/39。Chromium 與 WebKit 的前端 BDD 選取矩陣分別為 205/205、72/72，涵蓋共享、記帳、權限、分類及相鄰流程。兩瀏覽器各通過 37/37 個前端支援案例與 2/2 個冒煙案例，包含鍵盤焦點、觸控及表單復原。測試註記型別修正後另重跑舊資料遷移 2/2。
- **工程與複審**。工作區 typecheck、lint、格式檢查、正式 build 與 diff 檢查通過。獨立複審核對 `main` 整合、自動連回、舊資料相容性、權限斷言及 WebKit 真實剪貼簿操作，無阻擋事項。額外執行 `tsc -p tsconfig.tests.json` 仍回報先前的 4 項 Web 測試型別診斷，分布於 fixture 選項、舊資料樣本的 `name` 與兩處 `ImportMeta.glob`。
- **執行環境**。16 GiB 低記憶體模式，Node 24.22.2、pnpm 11.25.0、PostgreSQL 18.3。各重型測試序列以單一 worker 執行，PR 專用測試資料庫驗證後停止。
