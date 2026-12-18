Feature: 在旅帳同意或拒絕 Claude 授權

  Rule: 登入完成後延續原授權請求
    Example: 未登入的旅伴完成 Google 登入
      Given 旅伴從有效的 Claude 請求進入 Google 登入
      When 旅伴完成此旅帳登入
      Then 原授權頁顯示已登入帳號與 Claude 讀寫權限

  Rule: 同意後交回原 Claude 授權流程
    Example: 本人在有效授權頁同意
      Given 旅伴已看見本人可操作的 Claude 授權頁
      When 旅伴選擇 "同意並連接"
      Then 此次同意只送出一次並返回原 Claude 授權流程

  Rule: 拒絕後交回原 Claude 授權流程
    Example: 本人在有效授權頁拒絕
      Given 旅伴已看見本人可操作的 Claude 授權頁
      When 旅伴選擇 "拒絕"
      Then 此次拒絕返回原 Claude 授權流程而沒有新連線

  Rule: 失效的授權頁不能做決定
    Scenario Outline: 請求逾時或登入帳號已切換
      Given 原 Claude 授權請求 "<情境>"
      When 旅伴開啟原 Claude 授權頁
      Then 旅帳顯示授權已失效並保留返回旅帳入口

      Examples:
        | 情境         |
        | 已過期       |
        | 已換旅帳帳號 |

  Rule: 暫時無法取得同意頁時可重查原請求
    Example: 首次預覽暫時無法載入
      Given Claude 授權頁顯示暫時無法載入
      When 旅伴重試載入原 Claude 授權請求
      Then 原授權頁顯示已登入帳號與 Claude 讀寫權限
