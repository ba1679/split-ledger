Feature: 在手機旅行總覽找到待付款並核對部分實付

  Rule: 從付款人的原幣摘要進入目前可登記的安排

    Example: Amy 點一次 Bob 的日圓摘要就能登記唯一的一筆
      Given Amy 是「東京五日」的擁有者，Bob 在這趟旅行只有一筆日圓安排，應付 Amy JPY 12,000
      When Amy 在手機旅行總覽點選「Bob・應付 JPY 12,000」
      Then 直接開啟「Bob 付款給 Amy」，應付為 JPY 12,000，實付欄位已帶入 12,000
      When Amy 把實付改為 JPY 5,000
      Then 送出前即顯示本次實付 JPY 5,000，預計尚欠 Amy JPY 7,000
      When Amy 送出並收到保存確認
      Then 帳本新增一筆 Bob 付給 Amy 的 JPY 5,000 實付，畫面確認尚欠 Amy JPY 7,000

    Example: 同時有日圓和美元安排，Amy 從日圓列選出要登記的一筆
      Given 擁有者 Amy 在手機旅行總覽查看 Bob 的待付款
        | 收款人 | 應付       |
        | Amy    | JPY 8,000  |
        | Dana   | JPY 4,000  |
        | Dana   | USD 50.00  |
      When Amy 點選「Bob・應付 JPY 12,000」
      Then 可選的收款人及金額恰為 Amy 的 JPY 8,000 和 Dana 的 JPY 4,000
      When Amy 選 Dana
      Then 直接看到 Bob 付給 Dana 的表單，應付 JPY 4,000
      When Amy 未送出就回到總覽，再從 Bob 的日圓列選 Amy，輸入實付 JPY 5,000
      Then 送出前即顯示本次實付 JPY 5,000，預計尚欠 Amy JPY 3,000
      When Amy 送出並收到保存確認
      Then 新增一筆 Bob 付給 Amy 的 JPY 5,000 實付，確認尚欠 Amy JPY 3,000
      And Bob 付給 Dana 的 JPY 4,000 和 USD 50.00 仍全額待付

  Rule: 總覽以繁中文案說明已平衡幣別

    Example: 台幣已平衡，日圓仍有待付款
      Given 此旅行有台幣帳務，全員台幣淨額精確為零且沒有台幣待付款安排
      And Bob 仍有一筆日圓待付款
      When Amy 用繁體中文開啟旅行總覽
      Then 台幣摘要顯示「TWD 目前無待付款」
      And Amy 仍可從 Bob 的日圓列開啟該筆安排

  Rule: 從總覽到選收款人均可辨識旅伴姓名與頭像

    Example: 一位收款人有照片，另一位尚未連結帳號
      Given Bob 的日圓安排分別應付 Amy 與 Dana
      And Amy 的已連結 Google 帳號有照片，Dana 尚未連結帳號
      When Bob 查看總覽並從自己的日圓列開啟收款人面板
      Then 兩個畫面都在 Amy 姓名旁顯示 Amy 的照片，在 Dana 姓名旁顯示首字 D
      When Amy 的照片載入失敗
      Then Amy 的姓名旁顯示首字 A，Bob 仍可選擇她的原安排

  Rule: 共享旅伴依認領身分查看與登記付款

    Example: 已認領的 Bob 可登記自己的日圓付款，未認領的 Carol 可查看結算
      Given Bob 與 Carol 均已加入旅行，只有 Bob 已認領自己的同行者身分
      And Bob 應付 Amy JPY 800，Dana 應付 Amy USD 20
      When Bob 從手機總覽點自己的日圓列，送出實付 JPY 300
      Then 保存成功後 Bob 可核對尚欠 Amy JPY 500
      And Bob 可查看 Dana 的美元安排，但不能代 Dana 登記
      When Carol 在自己的帳號開啟旅行總覽，再進入分帳結算
      Then 總覽提示 Carol 認領身分，結算頁可唯讀查看目前安排

  Rule: 預覽隨草稿更新，離開草稿時帳本保留原額

    Example: Amy 用鍵盤修改金額再取消
      Given Bob 目前應付 Amy JPY 8,000、Dana JPY 4,000，Amy 是擁有者
      When Amy 用鍵盤從 Bob 的日圓摘要選 Amy，再到實付欄輸入 5,000
      Then 各步焦點均可辨識且未被固定導覽完全遮住，實付欄仍可繼續輸入
      And 預計尚欠 Amy JPY 3,000
      When Amy 在原欄位改為 6,000
      Then 預計尚欠立即更新為 JPY 2,000
      When Amy 離開表單而未送出
      Then 還款紀錄新增零筆，Bob 仍應付 Amy JPY 8,000、Dana JPY 4,000

    Scenario Outline: Amy 把有效的日圓草稿改成無效金額
      Given Amy 從分帳結算開啟 Bob 應付自己 JPY 800 的安排，輸入 300 後看到預計尚欠 JPY 500
      When Amy 將實付改為「<輸入>」
      Then 先前的 JPY 500 預覽消失
      When Amy 嘗試送出
      Then 畫面提示修正實付欄位，帳本新增零筆還款

      Examples:
        | 輸入  |
        | 空白  |
        | 0     |
        | 30.5  |

  Rule: 以精確應付及原幣最小單位判斷是否仍有可支付欠款

    Scenario Outline: 日圓安排的足額、超額與不足一圓的尾差
      Given 擁有者 Amy 開啟 Bob 應付自己的安排，精確應付為 <應付> 日圓
      When Amy 輸入實付 <實付> 日圓
      Then 畫面提供結清這筆安排的操作，沒有可繼續支付的尾差或負欠款
      When Amy 確認送出
      Then 實付紀錄為 <實付> 日圓，這筆安排已結清
      And 總覽中該幣別已無待付款時只顯示摘要

      Examples:
        | 應付  | 實付 |
        | 33    | 33   |
        | 33    | 34   |
        | 100/3 | 33   |

  Rule: 保存結果未明時查證原次付款

    Example: Bob 送出部分付款後失去連線
      Given 已認領的 Bob 應付 Amy JPY 12,000，輸入 JPY 5,000 後看到預計尚欠 JPY 7,000
      When Bob 送出，帳本已保存這筆實付，但手機未收到結果
      Then 畫面顯示結果待確認，提供查證原次付款的操作
      When Bob 恢復連線後查證
      Then 畫面確認實付 JPY 5,000、尚欠 Amy JPY 7,000，帳本只新增一筆還款

  Rule: 帳務或權限已變動時禁止以舊預覽保存

    Scenario Outline: Bob 輸入部分付款後，原安排或共享關係改變
      Given 已認領的 Bob 正在預覽自己付給 Amy 的 JPY 5,000
      When <變動>，Bob 嘗試送出原本的付款
      Then Bob 看到<結果>，帳本沒有新增 Bob 這次的 JPY 5,000 實付

      Examples:
        | 變動                     | 結果             |
        | Amy 已經結清這筆安排     | 重新載入安排提示 |
        | Amy 修改支出使應付額改變 | 重新載入安排提示 |
        | Bob 的共享存取已被撤銷   | 無法存取旅行提示 |
