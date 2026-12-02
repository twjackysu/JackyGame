# 給 Jacky（只寫重點，最多 5 項）

> 有想法直接寫在最下面「回覆」，不用逐題回；沒回的照預設做。舊的逐輪說明在 git 歷史（ec750b7 以前的版本）。

## 🟢 12/2 第四期開始：照 RO 倖存者的教訓改（D-416）
- 路線在 `docs/design/28-ro-survivors-lessons.md`：R1 據點與選關 → R2 本局等級 → R3 五階品質＋怪物卡片 → R4 關卡內節奏／局內金幣／難度 → R5 成就特權 → R6 無盡挑戰。每項先做小樣本，做完會寫在這裡請你玩。
- **等你決定的**（不回就照預設）：R2 要不要學到「每趟只有普攻，技能在局內才拿」？預設**不學**：永久的等級和技能點照舊，本局等級疊在上面。
- 需要圖時迴圈會寫進 `docs/ART_REQUESTS.md`（ComfyUI 的 positive／negative），你在對話裡叫 Claude 用你的 ComfyUI 產就好。

## 🟡 第三期上線、還在等你實機回饋的（不回就維持現狀）
- 技能全自動（只管走位、閃避、喝水）、燼火祝福三選一＋「蓋著的牌」、獨特效果裝備＋效果圖鑑——R2 會把祝福併進本局等級，玩過有想法先講。
- 競技場（PvP）已帶入等級、裝備、技能；Boss 紅圈有 3 秒回圈倒數；主角走路會邁步；Tripo 瘴氣狼＋武器圖示。
- 手感類：普攻每下 0.025 秒停頓、冷卻 4／8／7／8 秒、鏡頭遠近、裝備物品等級上限 12——覺得不對再說。

## 只有你能做的
- **線上版**：建 Entra External ID 租戶＋App registration（SPA）、部署 API，然後在 GitHub 的 Actions Variables 設 `ONLINE_API_URL`、`ENTRA_AUTHORITY`、`ENTRA_CLIENT_ID`（`docs/DEPLOY_AZURE.md`）；確認 JackyAIStudio 的資料庫方案（serverless 會被遊戲流量吵醒）。
- **真機順手看**：中階手機打一群怪（旋風斬掃 5 隻以上）會不會掉格——我這邊沒有真機數據。
- **iOS**：需要 Mac＋Xcode（README「安裝」）。**上架**的話：名字還沒查商標、Android 要你自己的 release keystore。

## 回覆
（寫在這裡，一兩句就好）
