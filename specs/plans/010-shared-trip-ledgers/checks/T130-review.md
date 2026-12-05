# T130 後端測試層審查

獨立審查者 `/root/backend_review` 未參與執行或寫入測試程式。複審核對最新 working tree，回報無未解決 findings。

| 問題 | 修正 |
| --- | --- |
| 舊測試的直接支出 fixture 未提供新 schema 的建立者 | 共用 `insertExpenseFixture` 在同一 DB client 偵測欄位，存在時保存原 owner 的 creator；舊 schema 仍可建立資料。 |
| 舊成功 PATCH 的整列斷言會拒絕合法的版本遞增 | 六處 oracle 以舊 DB 來源的 revision + 1 比對，保留其他欄位及 legacy 精確度。 |
| 已結束共享的時間來源不同，認領 state 的 SQL 型別未明示 | fixture 共用 PostgreSQL 時鐘，明確 cast `trip_claim_state`。 |
| 垃圾桶認領命令瞄準原已連結的同行者 | 為該前態加入不同且未連結的啟用同行者，保留乙在 T113 的原連結。 |
| 拒絕接受舊邀請可能留下未被測試偵測的成功收據 | 比對拒絕前後的邀請、共享與查證收據，並核對撤權後的舊版本寫入遭拒時共享來源未動。 |

新共享前態中的實際授權、收據和版本行為在產品 migration 後重跑。嚴格正式生成及執行結果另外保存。
