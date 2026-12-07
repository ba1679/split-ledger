Feature: 從旅伴摘要選擇付款與預覽剩餘

  Rule: 單一安排可從摘要直達實付
    Example: 擁有者代 Bob 登記
      Given 旅伴 "Amy" 的旅行有 "單筆" 日圓付款
      And 已開啟該旅行的手機總覽
      When 從總覽開啟 Bob 的日圓付款
      Then 顯示 Bob 付給 "Amy" 的表單並預填 JPY 12000


  Rule: 多筆安排先依付款人與幣別選收款人
    Example: Bob 另有美元安排
      Given 旅伴 "Bob" 的旅行有 "多筆" 日圓付款
      And 已開啟該旅行的手機總覽
      When 從總覽開啟 Bob 的日圓付款
      Then 收款人面板只列出當前日圓安排


  Rule: 所選收款人決定表單
    Example: 以鍵盤選 Dana
      Given 旅伴 "Bob" 的旅行有 "多筆" 日圓付款
      And 已在 Bob 的日圓收款人面板
      When 在收款人面板選 "Dana"
      Then 顯示 Bob 付給 "Dana" 的表單並預填 JPY 4000


  Rule: 關閉選人面板後回到入口
    Example: 取消鍵盤選擇
      Given 旅伴 "Bob" 的旅行有 "多筆" 日圓付款
      And 已在 Bob 的日圓收款人面板
      When 以 Escape 關閉收款人面板
      Then 焦點回到 Bob 的日圓入口


  Rule: 有照片與缺圖者皆能辨識
    Example: 總覽
      Given 旅伴 "Bob" 的旅行有 "多筆" 日圓付款
      When 查看手機結算的 "總覽"
      Then Amy 顯示帳號照片且 Dana 顯示姓名首字

    Example: 收款人面板
      Given 旅伴 "Bob" 的旅行有 "多筆" 日圓付款
      When 查看手機結算的 "收款人面板"
      Then Amy 顯示帳號照片且 Dana 顯示姓名首字


  Rule: 缺圖回退到旅伴姓名首字
    Example: 照片載入失敗
      Given 旅伴 "Bob" 的旅行有 "多筆" 日圓付款
      And Amy 的帳號照片無法載入
      When 查看手機結算的 "收款人面板"
      Then Amy 顯示姓名首字且仍可被選取


  Rule: 認領決定總覽登記資格
    Example: 已認領付款人
      Given 旅伴 "Bob" 的旅行有 "多筆" 日圓付款
      When 查看手機結算的 "總覽"
      Then 只有自己的付款列提供登記入口

    Example: 未認領的 Carol
      Given 旅伴 "Carol" 的旅行有 "多筆" 日圓付款
      When 查看手機結算的 "總覽"
      Then 顯示認領提示且沒有付款入口


  Rule: 草稿只預覽所選安排的剩餘
    Example: 單筆安排從 12000 改為 5000
      Given 旅伴 "Amy" 的旅行有 "單筆" 日圓付款
      And Bob 付給 Amy 的表單已有實付草稿 "12000"
      When 把本次實付改成 "5000"
      Then 預覽本次實付 JPY 5000 且預計尚欠 Amy JPY 7000

    Example: 多筆安排從 8000 改為 5000
      Given 旅伴 "Amy" 的旅行有 "多筆" 日圓付款
      And Bob 付給 Amy 的表單已有實付草稿 "8000"
      When 把本次實付改成 "5000"
      Then 預覽本次實付 JPY 5000 且預計尚欠 Amy JPY 3000

    Example: 多筆安排從 5000 改為 6000
      Given 旅伴 "Amy" 的旅行有 "多筆" 日圓付款
      And Bob 付給 Amy 的表單已有實付草稿 "5000"
      When 把本次實付改成 "6000"
      Then 預覽本次實付 JPY 6000 且預計尚欠 Amy JPY 2000


  Rule: 無效日圓草稿清除先前預覽
    Example: 從有效實付改為 空白
      Given 旅伴 "Amy" 的旅行有 "多筆" 日圓付款
      And Bob 付給 Amy 的表單已有實付草稿 "5000"
      When 把本次實付改成 "空白"
      Then 表單已清除先前的部分付款預覽

    Example: 從有效實付改為 0
      Given 旅伴 "Amy" 的旅行有 "多筆" 日圓付款
      And Bob 付給 Amy 的表單已有實付草稿 "5000"
      When 把本次實付改成 "0"
      Then 表單已清除先前的部分付款預覽

    Example: 從有效實付改為 30.5
      Given 旅伴 "Amy" 的旅行有 "多筆" 日圓付款
      And Bob 付給 Amy 的表單已有實付草稿 "5000"
      When 把本次實付改成 "30.5"
      Then 表單已清除先前的部分付款預覽


  Rule: 取消草稿保留原帳務
    Example: 輸入六千日圓後返回
      Given 旅伴 "Amy" 的旅行有 "多筆" 日圓付款
      And Bob 付給 Amy 的表單已有實付草稿 "6000"
      When 離開尚未送出的實付表單
      Then 該草稿的實付與欠款均未入帳變動

  Rule: 部分付款只更新所選原幣安排
    Example: Bob 登記付給 Amy 的五千日圓
      Given 旅伴 "Bob" 的旅行有 "多筆" 日圓付款
      And Bob 付給 Amy 的表單已有實付草稿 "5000"
      When 確認登記這筆部分付款
      Then 這次只登記付給 Amy 的五千日圓且其餘收款安排保留原額
