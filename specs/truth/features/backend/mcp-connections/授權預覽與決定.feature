Feature: Claude 的旅帳授權決定

  Rule: 只向原請求的已登入本人預覽授權
    Example: 顯示目前帳號與 Claude 讀寫範圍
      Given 旅伴有一筆可用的 Claude 授權請求
      When 旅伴預覽原授權請求
      Then 授權預覽只列本人帳號及 Claude 的已驗證權限
      And 本次預覽沒有核發授權或變更連線

    Scenario Outline: 帳號或瀏覽器不符合原授權請求
      Given 旅伴有一筆可用的 Claude 授權請求
      And 預覽授權的人使用 "<存取情境>"
      When 旅伴預覽原授權請求
      Then 授權預覽因 "<存取情境>" 受阻
      And 本次預覽沒有核發授權或變更連線

      Examples:
        | 存取情境       |
        | 未登入         |
        | 另一個旅帳帳號 |
        | 另一個瀏覽器   |

  Rule: 同意只核發原請求的一次性授權
    Example: 同意後等待 Claude 完成授權
      Given 旅伴有一筆可用的 Claude 授權請求
      When 旅伴送出 Claude 授權決定 "同意"
      Then 原請求的一次性授權碼返回原 Claude 授權流程
      And Claude 完成授權前沒有新連線可用

  Rule: 拒絕只結束目前請求
    Example: 拒絕重新授權而保留既有連線
      Given 旅伴有一筆可用的 Claude 授權請求
      And 旅伴已有可用的 Claude 連線
      When 旅伴送出 Claude 授權決定 "拒絕"
      Then 原 Claude 授權流程收到拒絕結果且既有連線仍可用

  Rule: 失效請求不能再核發授權
    Scenario Outline: 已過期或已作決定的請求
      Given 旅伴的 Claude 授權請求 "<請求狀態>"
      When 旅伴送出 Claude 授權決定 "同意"
      Then 失效的授權決定留在旅帳且未核發新授權

      Examples:
        | 請求狀態 |
        | 已過期   |
        | 已同意   |

  Rule: 只有原瀏覽器流程的旅帳表單可做決定
    Scenario Outline: 不可信的授權決定
      Given 旅伴有一筆可用的 Claude 授權請求
      And 授權決定來自 "<送出情境>"
      When 旅伴送出 Claude 授權決定 "同意"
      Then 授權決定因 "<送出情境>" 被拒且原請求保持可用

      Examples:
        | 送出情境       |
        | 外部網站       |
        | 另一個旅帳帳號 |
        | 另一個瀏覽器   |
