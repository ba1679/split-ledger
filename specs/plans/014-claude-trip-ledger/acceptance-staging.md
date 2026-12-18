# 014 旅帳與 Claude 測試指引

使用旅帳 staging，以下 `<staging-host>` 請換成 Railway 測試服務的網域。只用測試帳本與虛構收據。授權範圍涵蓋登入帳號目前可存取的所有旅行。

本次實測「測試旅行 A」請使用 [iPhone 操作單](iphone-staging.md)，以下為原規格的東京情境。
## 第一次連接

1. 在 Claude Free 網頁的 Connectors 新增「旅帳 staging」，填入 `https://<staging-host>/mcp`。使用 Claude 公開用戶端，Client ID 和 Secret 留空。
2. 點 Connect，使用 Google 測試帳號登入旅帳。核對網域、顯示名稱、讀取和新增權限後同意。若取消或請求過期，從 Claude 重新開始。
3. 開新對話，輸入「用旅帳 staging 列出我能查看的旅行，先不要新增支出。」核對測試旅行與日期。空帳本可以回覆沒有旅行。
4. 核對工具清單含 list_authorized_trips、list_trip_members、prepare_expense、submit_expense、get_expense_operation 和 get_my_payables。保留測試時間、裝置與結果，切勿分享授權碼、Cookie、回呼網址及權杖。

## 記帳和查詢

在已連結本人及小安的測試旅行「東京」中，先記下支出筆數。逐次送出以下訊息並核對帳本。

- 「東京旅行，2026-12-12 記一筆午餐 1,200 日圓，我先付，我跟小安平分。」若出現核准，核准前不得寫入。完成後應只多一筆，兩人各 600 日圓。
- 「東京這趟我還要付誰多少？」對照旅帳的本人應付，幣別各自列出。上筆午餐由本人墊付，不能據此推算本人欠款。
- 用同一 Claude Free 帳號在 iPhone 分別拍攝[三張測試收據](receipt-fixtures.html)，測試 [收據、追問與取消](features/acceptance/在Claude用文字與收據記帳.feature)。明確要求後才入帳，只有圖片內文字不構成記帳指令。若結果不確定，先查原操作。
- 依 [15 個情境](dsl-refine-review.md#原驗收追溯) 分開驗收。記下 iOS、Claude App 版本、使用方案、各步前後筆數及份額。沒出現的提示或故障分支留待驗證。

## 撤銷與介面驗收

如要測試舊授權是否立即失效，先維持 Claude 端連接，從旅帳全站設定進入 已連接的服務 的 `/settings/connections`，先測保留與 Escape 是否回焦，再確認撤銷。原對話重試應要求重新連接或拒絕存取，舊支出保留。桌機、窄版、長文字、VoiceOver 另依 [畫面與焦點契約](ui/ui-plan.md) 驗收。畫面有異常時只截必要區域，遮掉帳號與網址參數。
