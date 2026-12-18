Feature: 在旅帳設定管理 Claude 連線

  Rule: 從全站設定讀取本人最新連線
    Example: 由設定入口查看已連接的 Claude
      Given 旅伴的全站設定已開啟且本人有可用的 Claude 連線
      When 旅伴開啟 "已連接的服務"
      Then 連線管理頁聚焦標題並顯示目前 Claude 狀態與權限

  Rule: 讀取失敗不能顯示沒有連線
    Example: 無法取得連線清單
      Given 旅伴的全站設定已開啟且連線清單暫時無法載入
      When 旅伴開啟 "已連接的服務"
      Then 連線管理頁顯示載入失敗與重試入口

  Rule: 空狀態需由有效的清單查詢確認
    Example: 本人沒有可用的連線
      Given 旅伴的全站設定已開啟且本人沒有可用連線
      When 旅伴開啟 "已連接的服務"
      Then 連線管理頁顯示尚未連接服務

  Rule: 撤銷前先確認且焦點預設保留連線
    Example: 已連線的旅伴打開確認視窗
      Given 旅伴正在管理目前可用的 Claude 連線
      When 旅伴開啟撤銷 Claude 的確認視窗
      Then 撤銷視窗說明影響並將焦點放在 "保留連線"

  Rule: 取消撤銷會回到原撤銷操作
    Scenario Outline: 保留連線按鈕或 Escape
      Given 撤銷 Claude 的確認視窗已開啟
      When 旅伴以 "<方式>" 取消撤銷
      Then 撤銷視窗關閉且焦點返回原操作
      And 原 Claude 連線仍可使用

      Examples:
        | 方式     |
        | 保留連線 |
        | Escape   |

  Rule: 撤銷成功後更新狀態並聚焦結果
    Example: 本人確認撤銷 Claude
      Given 撤銷 Claude 的確認視窗已開啟
      When 旅伴確認撤銷 Claude 連線
      Then 連線管理頁顯示原 Claude 連線已撤銷
      And 原 Claude 連線無法再使用且帳務紀錄一致

  Rule: 撤銷結果不明時保留待確認
    Example: 未收到撤銷回應也無法立即查到原連線
      Given 撤銷視窗已開啟且本次撤銷回應與立即查證結果將遺失
      When 旅伴確認撤銷 Claude 連線
      Then 連線管理頁保留原撤銷結果待確認

  Rule: 後續查證以原連線為準
    Example: 回應遺失後查到原連線已撤銷
      Given 撤銷結果待確認且權威狀態顯示原連線已撤銷
      When 旅伴重新查證原 Claude 撤銷結果
      Then 連線管理頁顯示原 Claude 連線已撤銷
      And 原 Claude 連線無法再使用且帳務紀錄一致

    Example: 回應遺失後查到原連線仍可用
      Given 撤銷結果待確認且權威狀態顯示原連線仍可用
      When 旅伴重新查證原 Claude 撤銷結果
      Then 旅伴可再次撤銷同一個原連線

  Rule: 明確失敗時可由原確認視窗重試
    Example: 旅帳確定拒絕本次撤銷
      Given 撤銷視窗已開啟且本次撤銷將被拒絕
      When 旅伴確認撤銷 Claude 連線
      Then 撤銷視窗保留原因與針對原連線的重試操作
      And 原 Claude 連線仍可使用

  Rule: 返回設定時恢復原入口焦點
    Example: 從連線管理回到全站設定
      Given 旅伴正在管理目前可用的 Claude 連線
      When 旅伴從連線管理返回全站設定
      Then 全站設定重新開啟並聚焦已連接的服務
