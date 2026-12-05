Feature: Google 邀請與共享授權

  Rule: 只有擁有者能核發指定 Google 電子郵件的邀請

    Example: 建立並保存待接受邀請
      Given 甲擁有尚未與乙共享的日本旅行
      When 甲為乙建立日本旅行邀請
      Then 只保存一份指定乙的待接受邀請

    Example: 擁有者可列出待接受邀請
      Given 甲已為乙的 Google 帳號建立日本旅行的待接受邀請
      When 甲查閱日本旅行邀請清單
      Then 邀請清單包含指定乙的待接受摘要

  Rule: 預覽只提供給指定帳號

    Scenario Outline: 受邀者與同名他人使用相同連結
      Given 甲已為乙的 Google 帳號建立日本旅行的待接受邀請
      When 帳號"<帳號>"預覽日本旅行的原邀請
      Then 原邀請預覽的結果為"<預覽結果>"

      Examples:
        | 帳號 | 預覽結果 |
        | 乙 | 待接受 |
        | 丙 | 找不到 |

    Example: 接受後以同帳號的新 session 開啟原邀請
      Given 乙已接受日本旅行邀請且使用同一 Google 帳號的另一個 session
      When 乙以同一 Google 帳號重新登入後預覽已接受邀請
      Then 原邀請指向同一趟已加入的旅行

  Rule: 只有指定 Google 帳號接受有效邀請才建立共享

    Scenario Outline: 待接受邀請由對應或錯誤帳號提交
      Given 甲已為乙的 Google 帳號建立日本旅行的待接受邀請
      When 帳號"<帳號>"接受日本旅行的原邀請
      Then 接受原邀請的結果為"<接受結果>"

      Examples:
        | 帳號 | 接受結果 |
        | 乙 | 成功 |
        | 丙 | 找不到 |

  Rule: 撤回待接受邀請後不能用原連結加入

    Example: 甲撤回未接受邀請
      Given 甲已為乙的 Google 帳號建立日本旅行的待接受邀請
      When 甲撤回日本旅行的原邀請
      Then 待接受邀請變成已撤回且沒有共享關係

    Example: 指定帳號預覽已撤回邀請
      Given 乙的日本旅行邀請已被撤回
      When 乙預覽已撤回的日本旅行邀請
      Then 預覽回覆邀請不可用且沒有帳本資料

    Example: 指定帳號嘗試接受已撤回邀請
      Given 乙的日本旅行邀請已被撤回
      When 乙嘗試接受已撤回的日本旅行邀請
      Then 已撤回邀請拒絕接受且未新增任何共享關係
