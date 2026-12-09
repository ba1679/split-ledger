# 手機結算 v0.7

2026-12-09 回填 Plan 012 的五個已驗收手機畫面。產品 commit 為 `35660a310a7cf9b424189f586a5d40423f28ec04`，以已 rebase 的 `origin/main` 版本 `f37c10ec4c2961063f618a1de9e0467d7f5d3ace` 為起點。[驗收與獨立審查](../plans/012-mobile-settlement-flow/handoff.md#t044-驗收確認)

畫布使用 [split-ledger.pen](split-ledger.pen)，版本區索引 `v7pl12index`，產品區分組 `v7pl12group`。五個畫面皆為繁體中文 390×844。

| 畫面 | 已驗收 v2 ID | 基準 frame ID | Pencil 預覽 | 同版產品 |
| --- | --- | --- | --- | --- |
| 單筆總覽 | `w3E9ZH` | `v7pl12single` | [預覽](previews/mobile-settlement/v7pl12single.png) | [截圖](evidence/mobile-settlement/v7pl12single.png) |
| 多筆總覽 | `dScfH` | `v7pl12multi` | [預覽](previews/mobile-settlement/v7pl12multi.png) | [截圖](evidence/mobile-settlement/v7pl12multi.png) |
| 多筆收款人面板 | `YUvjU` | `v7pl12picker` | [預覽](previews/mobile-settlement/v7pl12picker.png) | [截圖](evidence/mobile-settlement/v7pl12picker.png) |
| 單筆實付草稿 | `j0qHi` | `v7pl12draft1` | [預覽](previews/mobile-settlement/v7pl12draft1.png) | [截圖](evidence/mobile-settlement/v7pl12draft1.png) |
| 多筆實付草稿 | `Pgf5H` | `v7pl12draft2` | [預覽](previews/mobile-settlement/v7pl12draft2.png) | [截圖](evidence/mobile-settlement/v7pl12draft2.png) |

- 總覽保留付款列與一般列的共用對齊和預設底色，可付款列常駐箭頭。滑鼠移入及觸控按下才顯示背景回饋，鍵盤有可見焦點。
- 單筆直接進入實付草稿，多筆先選收款人。輸入 JPY 5,000 後，兩趟旅行分別預覽尚欠 Amy JPY 7,000 和 JPY 3,000。截圖取自正式建置與隔離的示範旅行。
- Pencil 以 Chromium 量測位置建立可編輯的文字、形狀與圖示。照片是同版圖像素材。Pencil 使用基準字型和簡化陰影，產品截圖保留瀏覽器字型、焦點與原生控制呈現。
- 桌機長姓名另有正式建置截圖。1100px 和 320px 均驗證金額單行、頁面無水平溢出，以及 Enter／Escape 焦點行為。實體手機與 VoiceOver 沒有逐項驗證紀錄。[桌機截圖](evidence/mobile-settlement/desktop-long-name.png)
- 最新基準與固定起點 `c990be8` 的 Pencil 內容相同。回填保留 12,091 個既有節點 ID、元件庫及舊預覽，只加新索引與分組，並延伸既有產品區高度。[檔案雜湊、預覽尺寸與畫面 IDs](evidence/mobile-settlement-backfill-checks.json)
