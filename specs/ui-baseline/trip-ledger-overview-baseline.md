# 旅行帳本總覽 UI 基準 v0.5

Plan 012 的手機應收應付對齊、付款入口，以及單筆／多筆總覽見 [手機結算 v0.7](mobile-settlement-baseline.md)。

2026-12-01（Asia/Taipei）依已驗收的產品 commit `bc887714be69aea9e2bdbffc7109313623d9e3d3` 回填 Plan 009。使用者於 2026-11-27 確認「產品驗收 ok，請幫我回填 ui baseline」。本次涵蓋手機與桌機的旅行清單、帳本總覽及支出區、卡片下拉選單、首頁全站設定及面板內語系選項。確認範圍與原始畫面見 [產品驗收](../plans/009-trip-ledger-overview/validation.md#v2-產品驗收通過)。

[split-ledger.pen](split-ledger.pen) 由官方 Pen CLI 0.3.19 儲存，格式為 2.25。基準 SHA-256 為 `6890e1fbc3a2b80da021a82a46c48ce6bb16966c4a50cfa90905b05d87daa7e6`。以 `7e1657c` 的 v0.4 畫布為整合起點，保留原有三區、既有元件和基準歷史。Pencil 表內的 `ledger/main` 對應 Plan 009 的 `ledger/overview`。

## 畫面索引

| 穩定畫面 ID | Frame | 尺寸 | 呈現 | Pencil 預覽 | 已驗收產品 |
| --- | --- | --- | --- | --- | --- |
| `trips/main/mobile` | `i1wuXl` | 390 × 844 | 我的旅行與底部設定入口 | [預覽](previews/trip-ledger-overview/mobile-home.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/mobile-home.png) |
| `trips/main/desktop` | `GlUDZ` | 1440 × 900 | 我的旅行與側欄設定入口 | [預覽](previews/trip-ledger-overview/desktop-home.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/desktop-home.png) |
| `ledger/main/mobile` | `j4FlQR` | 390 × 844 | 總覽、手機 Logo 與浮動記帳 | [預覽](previews/trip-ledger-overview/mobile-overview.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/mobile-overview.png) |
| `ledger/main/desktop` | `K4fUl` | 1440 × 900 | 雙欄摘要與旅行側欄 | [預覽](previews/trip-ledger-overview/desktop-overview.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/desktop-overview.png) |
| `ledger/expenses/mobile` | `pwPFO` | 390 × 844 | 最後一筆支出與浮動記帳 | [預覽](previews/trip-ledger-overview/mobile-scroll.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/mobile-scroll.png) |
| `ledger/expenses/desktop` | `vQfME` | 1440 × 900 | 完整支出區與精簡固定頁首 | [預覽](previews/trip-ledger-overview/desktop-scroll.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/desktop-scroll.png) |
| `trips/edit/mobile` | `b4vzo` | 390 × 844 | 旅行卡片下拉選單向上展開 | [預覽](previews/trip-ledger-overview/mobile-trip-settings.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/mobile-trip-settings.png) |
| `trips/edit/desktop` | `X14HJQ` | 1440 × 900 | 旅行卡片下拉選單向下展開 | [預覽](previews/trip-ledger-overview/desktop-trip-settings.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/desktop-trip-settings.png) |
| `settings/global/home/mobile` | `yBZx4` | 390 × 844 | 首頁全站設定底部面板 | [預覽](previews/trip-ledger-overview/mobile-app-settings.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/mobile-app-settings.png) |
| `settings/global/home/desktop` | `w1GD3L` | 1440 × 900 | 首頁全站設定置中面板 | [預覽](previews/trip-ledger-overview/desktop-app-settings.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/desktop-app-settings.png) |
| `settings/global/home/language/mobile` | `Gt7Qp` | 390 × 844 | 底部面板的語系選項 | [預覽](previews/trip-ledger-overview/mobile-language-options.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/mobile-language-options.png) |
| `settings/global/home/language/desktop` | `grLvI` | 1440 × 900 | 置中面板的語系選項 | [預覽](previews/trip-ledger-overview/desktop-language-options.png) | [產品](../plans/009-trip-ledger-overview/ui/evidence/v2/desktop-language-options.png) |

## 畫布與共用元件

- 版本索引 `ieSpu` 位於 `QBbzP`。旅行清單與帳本沿用原畫面分組 `d0FIv`、`Bf22k`。卡片選單分組為 `gXr36`，首頁全站設定分組為 `QwZ9Y`。
- 六個 AppShell 共用元件位於 `OKWYQ`。原有元件仍供舊畫面使用，本批畫面引用新版元件或其對應的裝置、路由狀態。
  - 桌機側欄／首頁 `KSJR6`
  - 桌機側欄／帳本 `YPIBe`
  - 手機底部導覽／首頁 `Q5lyf3`
  - 手機底部導覽／帳本 `Jt7ZT`
  - 手機 Logo Header `ZHFuE`
  - 手機浮動記帳 `t8dji`

- 首頁 `/trips` 由 `Trips`、`TripManagementMenu` 和 `AppShell` 呈現。旅行總覽 `/trips/:tripId` 由 `TripLedger`、`AppShell` 呈現。全站設定的語系列使用 `LanguageMenu` 的面板內狀態。
- 齒輪只出現在首頁。帳本和還款頁的舊語系入口保留為 v0.4 歷史畫面，登入入口仍可參考 v0.4。新增旅行、支出表單及其他 v0.1 至 v0.4 畫面依各自的產品版本查閱。

## 產品比對與整合核對

- 用本機隔離 PostgreSQL、正式 API 與 Chromium 重建已驗收的兩趟旅行及 12 筆支出。依瀏覽器實際文字與圖層位置，在官方 Pencil 工具建立可編輯的文字、向量圖示、卡片、選單和面板。已驗收截圖連結保留原檔，便於直接對照。
- Pencil 使用 Noto Sans TC 與 Noto Serif TC。瀏覽器使用系統字型與 Georgia。字面、字距及部分陰影有細差。重擷取的個別畫面因滑鼠狀態與同日支出的順序而略有差異。
- 核對手機末筆與浮動記帳、桌機精簡頁首、有效鍵盤焦點、手機上展與桌機下展，以及全站設定與展開語系的兩端面板位置。畫面記錄繁體中文介面與兩個語系選項。
- 保留 6 個既有基準 frame ID。以同版 CLI 回歸匯出另外 11 個既有畫面，回填前後的 PNG 完全相同，包含兩個標記歷史的語系畫面。28 個既有共用元件資料一致。共用元件引用及三區、畫面分組的邊界亦已核對。詳見 [機械核對](evidence/trip-ledger-overview-backfill-checks.json)。
