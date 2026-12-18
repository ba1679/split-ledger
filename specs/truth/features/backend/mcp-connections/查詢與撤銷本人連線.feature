Feature: 查詢與撤銷旅帳的 Claude 連線

  Rule: 連線清單只列本人的可用連線
    Example: 另一位旅伴及已結束的連線不列入
      Given 旅伴的連線帳號情境為 "本人有新舊連線及他人連線"
      When 旅伴查詢自己可用的 Claude 連線
      Then 可用 Claude 連線清單為 "只列本人新連線"

    Example: 本人只剩已撤銷或已到期的連線
      Given 旅伴的連線帳號情境為 "本人無可用連線"
      When 旅伴查詢自己可用的 Claude 連線
      Then 可用 Claude 連線清單為 "沒有可用連線"

  Rule: 撤銷指定連線即終止該次授權
    Example: 尚存取、更新與待兌現的憑據同時失效
      Given 旅伴已有可用的 Claude 連線
      When 旅伴撤銷原 Claude 連線
      Then 原 Claude 連線已撤銷且其憑據皆失效
      And 連線變更前後的帳務紀錄一致

  Rule: 原連線的查證依自己的真實授權狀態
    Scenario Outline: 撤銷回應未收到時可查原連線
      Given 旅伴的原 Claude 連線目前 "<原連線狀態>"
      When 旅伴查證原 Claude 連線
      Then 原 Claude 連線查證為 "<原連線狀態>"

      Examples:
        | 原連線狀態 |
        | 仍可使用   |
        | 已撤銷     |
        | 已到期     |

  Rule: 重送原撤銷只處理原連線
    Example: 已重新授權時重送舊連線撤銷
      Given 旅伴已用新連線取代原 Claude 連線
      When 旅伴撤銷原 Claude 連線
      Then 原 Claude 連線已撤銷且其憑據皆失效
      And 本人的新 Claude 連線仍可使用
      And 連線變更前後的帳務紀錄一致

    Example: 原連線已到期
      Given 旅伴的原 Claude 連線目前 "已到期"
      When 旅伴撤銷原 Claude 連線
      Then 原連線維持到期且無法再使用
      And 連線變更前後的帳務紀錄一致

  Rule: 指定連線只讓擁有者查證
    Example: 另一位旅伴持有原連線識別
      Given 旅伴指定另一帳號的 Claude 連線
      When 旅伴查證原 Claude 連線
      Then 旅伴查不到指定連線且原擁有者的連線保持可用

  Rule: 指定連線只讓擁有者撤銷
    Example: 另一位旅伴嘗試撤銷
      Given 旅伴指定另一帳號的 Claude 連線
      When 旅伴撤銷原 Claude 連線
      Then 旅伴查不到指定連線且原擁有者的連線保持可用
      And 連線變更前後的帳務紀錄一致

  Rule: 撤銷只接受旅帳頁面送出
    Example: 外部網站遞交撤銷
      Given 旅伴已有可用的 Claude 連線
      And 撤銷要求來自外部網站
      When 旅伴撤銷原 Claude 連線
      Then 撤銷要求被拒且原 Claude 連線仍可使用
      And 連線變更前後的帳務紀錄一致
