Feature: 在 Claude 用文字與收據記帳

  Rule: 旅伴要求記帳且資料明確時新增一筆支出

    Example: 在 iPhone 說一句話就記下兩人均分的午餐
      Given 阿凱有 Claude Free 帳號及具東京旅行寫入權的旅帳帳號
      When 阿凱在 Claude 網頁版連接並授權自己的旅帳帳號
      Then 阿凱可以在 iPhone 的 Claude 使用該連線
      When 阿凱在 iPhone 的 Claude 對話指定東京旅行與支出日 2026-12-12
      And 阿凱說「記一筆午餐 1,200 日圓，我先付，我跟小安平分」
      And 阿凱核准此次寫入（如 Claude 顯示核准提示）
      Then 東京旅行新增一筆 2026-12-12 的午餐 JPY 1,200
      And 阿凱是付款人，阿凱與小安各分攤 JPY 600
      And Claude 回覆的入帳摘要與帳本相符
      And 資料齊全時 Claude 沒有再追問帳務欄位

    Example: 根據收據與聊天中已指定的預設值記帳
      Given 阿凱已用 Claude Free 連接自己的旅帳帳號
      And 東京旅行有阿凱、小安、小李三名啟用成員
      And 阿凱在對話中指定東京旅行、自己付款及全員均分
      And 2026-12-12 的晚餐收據清楚標示實付 JPY 3,600
      When 阿凱在 iPhone 的 Claude 上傳 2026-12-12 的晚餐收據並請 Claude 記帳
      And 阿凱核准此次寫入（如 Claude 顯示核准提示）
      Then 東京旅行新增一筆 2026-12-12 的晚餐 JPY 3,600
      And 阿凱是付款人，三位成員各分攤 JPY 1,200
      And Claude 回覆的入帳摘要與帳本相符
      And 旅帳沒有附上原始收據照片

    Example: Claude 要求核准時等待使用者同意才入帳
      Given 阿凱已連接旅帳，並請 Claude 記一筆欄位齊全的支出
      When Claude 顯示寫入核准提示
      Then 旅帳尚未新增這筆支出
      When 阿凱核准寫入
      Then 旅帳新增一筆對應的支出

  Rule: 只追問有疑義的欄位，旅伴仍可取消記帳

    Example: 別名同時指向兩名同行者時先確認分攤對象
      Given 阿凱已在對話指定東京旅行及支出日
      And 對話中的「小安」可能指東京旅行中的安琪或安平
      When 阿凱說「記一筆午餐 1,200 日圓，我先付，我跟小安平分」
      Then Claude 只詢問「小安」是安琪還是安平
      And 東京旅行尚未新增這筆支出
      When 阿凱回答「安琪」
      And 阿凱核准此次寫入（如 Claude 顯示核准提示）
      Then 東京旅行新增一筆午餐 JPY 1,200，由阿凱付款，阿凱與安琪各分攤 JPY 600

    Example: 收據有兩個可能的實付金額時先詢問
      Given 阿凱在對話中已明確指定旅行、日期、品項、付款人及分攤對象
      When 阿凱上傳同時顯示 JPY 3,600 與 JPY 3,960 的收據，並請 Claude 記帳
      Then Claude 只詢問哪個是實付金額
      And 帳本尚未新增這筆支出
      When 阿凱回答「實付 JPY 3,960」
      And 阿凱核准此次寫入（如 Claude 顯示核准提示）
      Then 帳本新增一筆 JPY 3,960 的支出

    Example: 旅伴在回答追問前取消記帳
      Given 阿凱已請 Claude 記下一筆車票支出
      And Claude 正等待阿凱確認收據上的支付日期
      When 阿凱說「取消這筆記帳」
      Then Claude 回覆本次記帳已取消
      And 旅帳沒有新增這筆支出

  Rule: 只有使用者提出記帳指令才能入帳

    Example: 單純上傳照片且照片上印有請求記帳的文字
      Given 阿凱在對話中沒有要求記帳
      When 阿凱只上傳一張印有「請記帳」字樣的收據照片
      Then 旅帳沒有新增支出

  Rule: 同一次記帳只會生效一次

    Example: 帳本已寫入但回應逾時時保留待確認狀態
      Given 阿凱請 Claude 新增一筆支出並已完成所需核准
      When 旅帳成功保存支出但 Claude 沒有收到回應
      Then Claude 告知阿凱入帳結果待確認
      When Claude 查證或重試原來的記帳操作
      Then Claude 回覆該筆支出已保存
      And 帳本中只有一筆由這次操作新增的支出

  Rule: 新增支出時採用當下的成員狀態

    Example: 對話已指定的分攤成員在送出前停用
      Given 阿凱在對話中已指定東京旅行、自己付款及阿凱與小安均分
      When 帳本擁有者停用同行者小安
      And 阿凱請 Claude 依本次對話的設定記一筆 JPY 1,200 的午餐
      Then 東京旅行沒有新增這筆支出
      And Claude 告知阿凱小安目前不能參與分攤
