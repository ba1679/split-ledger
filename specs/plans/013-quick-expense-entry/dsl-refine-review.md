# 013 DSL 細化交接

## 範圍與畫面依據

- C 類：新增支出 `/trips/:tripId/expenses/new`。有效設計 [ui-plan](ui/ui-plan.md) 狀態 approved，固定設計 `quick-entry.pen` SHA256 `0074735cf516e89385c19d62213f618c3f101d96eb7404fc542b2866b9d59547`；手機主畫面 `jWv7h`、桌機 `OkF81`、幣別選單 `g6yzFV`、手機計算鍵盤 `rcIvy`。prototype 不製作。基準及產品版本見 UI 交接。
- [前端快速輸入 feature](../../truth/features/frontend/expenses/快速輸入支出.feature) 及 [支出 DSL](../../truth/features/frontend/expenses/dsl.md)：品項在名稱後、幣別選單頂部近期群組；手機點金額直接開底部鍵盤、總額在金額欄；桌機直接輸入。付款／分攤仍在 011 對應位置，沒有新增帳務資訊區。
- [後端近期來源 feature](../../truth/features/backend/expenses/近期支出快選來源.feature) 及 [支出 DSL](../../truth/features/backend/expenses/dsl.md)：承接近期資料來源、五／三上限、順序、去重及權限；本輪不新增資料庫介面 DSL。
- 既有前端支出 truth 繼續承接幣別搜尋、精度、手動輸入、分攤與保存查證；本輪另覆蓋快選、計算總額及原幣結果。產品尚未實作，不宣稱測試已通過。

## 驗證與交接

- 前端與後端各依 testing-delivery 的風險分層：手機 Chromium 核心旅程與真 API／DB；桌機及 WebKit 僅焦點、觸控、切幣等風險 smoke；精度與資料隔離由單元／API 承接。桌機完整視覺與 VoiceOver 由使用者集中驗收，實作代理另做觸控及鍵盤焦點自查。
- `python3 .agents/skills/gherkin-and-dsl/scripts/audit_feature_dsl_topology.py --root specs/truth/features/frontend`：PASSED，44 feature、1365 steps。
- 相同腳本後端：PASSED，38 feature、1058 steps。環境無 `uv`，直接以 Python 執行同腳本。
- 在 `/tasks` 盤點時依已確認 UI 補入手機有效暫算的即時人均預覽 Rule／DSL，並重新通過前端拓樸。獨立語意檢查指出上限、搜尋、空旅行保存、幣別精度四處缺口，已補至前端；本輪新 Example 均以單一 When 表達單一 Act。這些是規格及拓樸檢查，不代表產品自動測試通過。
- 可交 `/tasks` 拆解；依具體 feature 範圍可交 `/bdd`。設計已確認，但實際產品、真機與輔助工具尚未驗收；011 先前人工驗收仍待完成。
