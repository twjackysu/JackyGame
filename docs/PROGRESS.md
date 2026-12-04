# 進度紀錄（新的在最上面）

## 2026-12-04 14:46–15:50（台北）第四期第 3 輪 — R3 五階品質＋怪物卡片：做完
**基準** e9e1eb5 → **結果** 832348a（程式 8 個 commit）。FOR_JACKY「回覆」已處理完、沒有新回覆；沒有 Issue、art-inbox 空。
- **里程碑**（7 個全做完）：① 五階品質核心＋掉落（e3e5043）② 怪物卡片資料＋掉落＋收藏（f730eb9）③ 鐵匠「插卡」＋ card.socket（9a2b5ae）④ 圖書館「怪物」頁變卡片圖鑑（c182ec7）⑥ Bot 量、卡片掉率調高（e491294＋3d8e273 快照）⑦ Wiki 卡片一節、結算寫卡片數（b7986bb）⑤ 交易放卡片（832348a）。D-429～D-432。
- **驗證**：每個里程碑 typecheck、lint、build、`npx vitest run` 全綠（最後 **191 檔過 1 跳過、1315 項過 3 跳過**；新 `tests/rt-tiers.test.ts` 6 項、`tests/rt-cards.test.ts` 9 項、交易契約多 1 項）；動到伺服器的跑過 `build:server`、`build:online`。**失誤**：e491294 改了掉率沒先跑 golden hash 就推，CI 紅；下一個 commit 3d8e273 補快照、全套重跑（CI 綠）。另外 e3e5043 的 Claude-Session 行抄錯成上一輪的 session（不改寫歷史）。CI：e3e5043、f730eb9、9a2b5ae、c182ec7、3d8e273、b7986bb 綠；832348a（run 47290946807）收尾時看。
- **Bot 量（遠征、四張圖 × 三武器 × 4 種子，`scripts/probe-tiers.test.ts.txt`）**：卡片一趟 0.6～1.1 張（起步值只有 0.1～0.25）；品質（每 12 趟）霧語 普通 67／優良 36／稀有 11／史詩 9／傳說 6，星隕 22／64／80／30／2。
- **畫面（Playwright 390×844、360×640）**：舊存檔（第三期的獨特＝橘、夜燼＝紫）＋五階裝備在鐵匠排得清楚；插卡頁點裝備 → 卡片孔＋收藏的卡 → 插上（伺服器回來、說明多一行 ◆）；怪物圖鑑一怪一卡；交易放野狼卡、模擬冒險者出 60 金。新存檔 Bot 一路玩 5:55 打倒狼王、回據點；舊存檔 360×640 進鐵匠。**頁面錯誤 0**。圖：`docs/screenshots/r3-cards.jpg`（插卡頁｜插上後｜怪物圖鑑｜交易）。
- **已知限制**：卡面是程式畫的；卡片插上拔不下來；拍賣所不收單張卡（D-432）；線上版的結算「卡片 n 張」是本機引擎的數字（伺服器擲的才算數，線上還沒部署）；手感（卡片多久掉一張、紫橘夠不夠顯眼）**要 Jacky 實機確認**。
- **下一段**：R4 關卡內節奏、局內金幣、難度滑桿。

## 2026-12-03 17:24–18:40（台北）第四期第 2 輪 — R2 本局等級＋遠征（含 Jacky 12/3 回覆）：做完
**基準** f59831f → **結果** c85b07e（程式 8 個 commit）。FOR_JACKY「回覆」有 4 件（據點太像選單、每趟只有普攻技能局內拿、圖書館／鐵匠分頁、像倖存者一樣怪自己找上門 5～7 分鐘），全部併進這一段；沒有 Issue、art-inbox 空。
- **里程碑**（8 個全做完）：① 遠征核心（b6e0380）② 遠征畫面（4dca22e）③ 據點走得動（f81f222）④ 圖書館三頁＋鐵匠兩頁（cf99531）⑤ 遠征紀錄（b195d69）⑥ 戰利品每 4 隻一次（95e31c9）⑦ 擴到四張圖＋開頭 30 秒緩衝（13693af）⑧ 驗收修正（c85b07e）。D-421～D-426。
- **驗證**：每個里程碑 typecheck、lint、build、`npx vitest run` 全綠（最後 **189 檔過 1 跳過、1296 項過 3 跳過**；新 `tests/rt-run.test.ts` 9 項）；動到伺服器的跑過 `build:server`、`build:online`。CI：b6e0380、4dca22e、f81f222、cf99531、95e31c9、13693af、c85b07e（run 47086081333）全綠；b195d69 的 CI 被下一次 push 取消（內容含在後面）。
- **Bot 量（normal、沒裝備、三武器×3 種子，`scripts/probe-run.test.ts.txt`）**：一趟 5:35～7:00；本局等級升級間隔中位數 14～19 秒（第一次約 15 秒、後段 20～30 秒），到 Boss 時本局 Lv19～25；過關率 霧語 Lv1 7/9、荊棘 Lv6 6/9、燼紅 Lv10 7/9、星隕 Lv14 2/9（Lv16 約 6/9）。一趟戰利品（霧語 Lv3）金幣 560～640、裝備 7～13 件、永久 +1～2 級（探索同時間約 170～290 金、1～4 件、+1 級）。
- **一路玩（Playwright＋Bot，390×844）**：新存檔 → 序章 → 選長劍 → 走到遠征隊長 → 霧語森林遠征 → 5:55 打倒狼王（本局 Lv23）→ 回據點 → 荊棘谷開放掛「!」；舊存檔進據點、鐵匠／圖書館各頁正常；360×640 據點與遠征 HUD 排得下。**頁面錯誤 0**。
- **截圖**：`docs/screenshots/r2-run.jpg`（據點｜選關｜出發三選一｜打 30 秒｜荊棘谷狼后登場｜結算）。
- **已知限制**：Bot 很少喝藥水（死的時候常剩 16～20 瓶），過關率偏保守；一趟裝備還是偏多（新存檔一趟 17 件，精英每隻都掉）；NPC 是圓形頭像沒有全身；手感（走路、三選一的節奏、5 分鐘會不會太長）**要 Jacky 實機確認**。
- **下一段**：R3 五階品質＋怪物卡片。

## 2026-12-03 08:39–09:10（台北）第四期第 1 輪 — R1 據點與選關：做完
**基準** c619ca2 → **結果** c717db6（程式 4 個 commit）。FOR_JACKY「回覆」空；沒有 Issue、art-inbox 空。
- **里程碑**（全部做完）：① 營火面板的伺服器接線抽成 `campPanels.ts`（ffa7b46，行為不變）；② 據點「燼火營地」`HubScene`＋NPC 接面板；③ 遠征隊長選關卡片（`expedition.ts`，適合等級／Boss／預估時間／最佳紀錄／解鎖條件／「!」）；④ 標題 → 出發 → 據點，序章與選武器搬到據點，暫停選單換地圖改成「回據點」，競技場返回據點（②～④＝88da83e）；⑤ 驗收腳本 `scripts/shot-hub.mjs`、`?scene=Hub`（37621ea）；⑥ 營地背景與 NPC 立繪到了自動換上（c717db6）。D-417～D-420。
- **驗證**：typecheck、lint、build、`build:online`、`build:server`、`npx vitest run` **188 檔過 1 跳過、1287 項過 3 跳過**（新 `tests/expedition.test.ts` 3 項；棘輪數字照「搬家」調整）。CI：ffa7b46、88da83e、c717db6（run 47008073390）全綠；37621ea 的 CI 被下一次 push 取消（內容含在 c717db6 裡）。
- **一路玩（Playwright＋Bot，390×844）**：新存檔 → 標題「出發」→ 據點播序章（略過）→ 選長劍 → 據點（隊長掛「!」「第一次出發：霧語森林」）→ 遠征隊長 → 霧語森林 → Bot 297 秒打倒狼王（Lv3）→ 暫停「回據點」→ 隊長「下一站：荊棘谷」、鐵匠 ▲5、技能導師 +2 → 選關裡荊棘谷掛「!」、寫「等級低於建議」、燼紅裂谷寫「在荊棘谷打倒棘冠狼后後開放」。**頁面錯誤 0**。舊存檔（Lv5、長弓、狼王 3 次）直接進據點、荊棘谷開著、鐵匠面板正常；360×640 也排得下。
- **截圖**：`docs/screenshots/r1-hub.jpg`（新存檔據點｜選關｜打倒狼王後的據點｜選關｜360×640）。
- **已知限制**：NPC 是圓章裡一個字（圖在 ART_REQUESTS R-030～033）；390×844 卡片下面還空一塊；暴怒／深夜開關還在地圖的暫停選單；星隕高原的預估時間沒量過。手感（點起來順不順、據點會不會太像選單）**要 Jacky 實機確認**。
- **下一段**：R2 本局等級（先只在霧語森林做小樣本）。

## 2026-11-14 22:11–22:45（台北）第 207 輪 — 隱藏寶箱看得出是寶箱了，打開有掀蓋、金光和金幣
**基準** 72e3b2e → **結果** 00f3f3b（程式一個 commit）。FOR_JACKY「回覆」空；沒有 Issue、art-inbox 空；上一輪之後只有手動 session 的 47af93c（D-414，Jacky 核准的 Tripo 模型）。第 0 項、RF、P1～P3 都已 verified，這輪是第 3 項「看得見的打磨」。
- **先補驗 47af93c**（它沒跑到 CI）：本機 typecheck、lint、build、`npm test` 全過（1274 項）；霧影狼（霧語森林深夜）、夜棘首領（荊棘谷深夜）各拍一張，圖有載到、面向正確、大小正常。
- **巡看（本次拍的）**：法杖燼紅裂谷、長劍荊棘谷自然打鬥；法杖三種打法的圓形招與大招（`sk-r207`）。沒有比寶箱更礙眼的：**寶箱在 390 寬只有 25px 左右的一小塊暗褐色**，深色地面上像污漬；打開那一刻箱子本身只是蓋子變黑、整個淡到幾乎消失（第 206 輪列的「還沒做 ①」）。
- **目標｜玩家感覺**：走近看到的是一個「寶箱」；打開時東西是從箱子裡噴出來的；開過的箱子看得出開過了。
- **改了什麼（D-415）**：`fx/chestArt.ts`——箱子放大 1.5 倍，畫木板縫、兩條鐵箍、金色鎖片、弧形蓋子與高光；打開時蓋子 0.3 秒往後掀（帶回彈）、箱口一團金光＋往上的光柱 1.5 秒收掉、七枚金幣拋出來落在兩側（省電畫質三枚）；開過的箱子留著掀開的空箱（濃淡 0.55 → 0.8）。夜光寶箱同一套畫法、藍色。進圖前就開過的直接畫成開著（不重播）。`CHEST_ART.on=false` 回舊樣子。開箱時機與內容仍由核心決定，畫面只讀 `chest` 事件。
- **驗證（本次）**：typecheck、lint、build、`build:online`、`npm test` **187 檔過 1 跳過、1281 項過 3 跳過**；`build:server` **沒跑**（沒動 core／server）。純畫面：golden hash、campaign、PvP 契約都沒動。新測試 `tests/chest-art.test.ts` 6 項（蓋子 0→1 且會回彈、金光只會變淡且會收完、金幣先上後下且同種子同軌跡、省電少幾枚）。
- **截圖**：`docs/screenshots/chest-art-before-after.jpg`（星隕高原 390 寬；上＝以前：開箱後 4／30／100 幀；下＝現在：蓋著、開箱後 9／16／100 幀）。另外看過：霧語森林 390 寬、燼紅裂谷 360×640 省電畫質＋法杖、霧語森林與荊棘谷的夜光寶箱（蓋著／打開中／開過）。**沒看**：真的深夜暈影下的夜光寶箱（是把 `night` 旗標直接打開拍的）、英文介面。
- **狀態**：`verified`（靜態）。掀蓋和金幣的動態節奏、音效搭不搭——**需要 Jacky 實機確認**。
- **已知限制**：金幣只是演出（不分內容物，只有粉塵的箱子也噴金幣——目前每個箱子都有金幣）；蓋子是往上長出來的平面畫法，不是真的旋轉；箱子仍是程式畫的，不是立繪。
- **工具**：`scripts/shot-chest.mjs` 多 `CLOSED=1`（先在旁邊拍一張蓋著的 `-closed`）。巡看時 `shot-survey.mjs` 會被祝福三選一擋住（之後的圖都是面板）——要長一點的巡看得另外處理選牌。
- **CI**（收尾前查過）：00f3f3b 的 CI（check、mssql 契約）、Pages、APK 都 **success**——這次也等於把 47af93c 的內容跑過一遍。
- **下一項**：看 Jacky 的回饋；沒有就 NEXT「第 207 輪注意」的候選。

## 2026-11-14 18:11–19:17（台北）第 206 輪：摘要（第 207 輪合併；細節看 git log 與 DECISIONS D-411～D-413）
- 開寶箱的字從寶箱旁邊一行一行跳出來、不再用置中大字（2aeefb9；`fx/chestPop.ts`、`tests/chest-pop.test.ts` 5 項）；效果圖鑑每條寫出搭配的祝福（403e524）；冰霜新星的地面從灰圓盤改成往外爬的霜＋貼地寒氣波（9973692、f552f0b；`fx/frostGround.ts`、5 項）。
- 圖 `chest-pop-before-after.jpg`、`codex-syn-before-after.jpg`、`frost-ground-before-after.jpg`、`frost-wave-before-after.jpg`。純畫面，hash 沒變；當輪四項檢查全過（1274 項）、CI 綠。已知限制：結霜圈前 0.5 秒和魔法陣線條疊得密；動態等 Jacky 實機。
- **之後（20:06–20:24）有一場 Jacky 在場的手動 session**（47af93c，D-414）：武器欄圖示與霧影狼／夜棘首領換成他的 Tripo 模型渲染圖。那個 commit 和 `[skip ci]` 的文件 commit 一起推，**沒有跑到 CI**（第 207 輪補驗）。

## 2026-11-14 16:12–16:57（台北）第 205 輪：摘要（第 206 輪合併；細節看 git log 與 DECISIONS D-410）
- 祝福三選一的卡片寫出觸發方式的小標；和身上的祝福／獨特裝備真的會連動時掛「搭配」的籤，清單與選定那一刻（「搭配成形」）也提示（9fa68ef、a8d91aa、118addf；`ui/blessCard.ts`、`tests/bless-card.test.ts` 4 項）。圖 `bless-card-before-after.jpg`、`bless-list-before-after.jpg`、`bless-combo-formed.jpg`。純畫面，hash 沒變；當輪四項檢查全過（1259 項）、CI 綠。已知限制：沒有改抽選；小標在 390 寬偏小。

## 2026-11-14 14:11–14:40（台北）第 204 輪：摘要（第 205 輪合併；細節看 git log 與 DECISIONS D-409）
- 技能樹下面三排打法格每格畫出那種打法的小圖示、鎖與「使用中」用畫的（4f5f1bf；`ui/branchCell.ts`、`tests/branch-cell.test.ts` 3 項）。圖 `skill-branch-before-after.jpg`。純畫面，hash 沒變；當輪四項檢查全過（1254 項）、CI 綠。已知限制：剛滿級的閃光還是直角；說明框沒有圖示。

## 2026-11-14 12:12–13:02（台北）第 203 輪：摘要（第 204 輪合併；細節看 git log 與 DECISIONS D-406～D-408）
- 介面不再像佔位用的：營火捷徑改成深色底板＋色框＋小圖示（b1caf23；`ui/campBtn.ts`）、全遊戲文字按鈕圓角＋厚度（a477c1f；`fx/btnSkin.ts`，改 Phaser Text 的 `updateText`）、暫停選單兩欄對齊（4ead66e；`ui/menuGrid.ts`）、競技場大廳說明移到空位（8c4007e；`ui/lobbyNote.ts`）、「技能會自己放了」提示改短（ca532a2）。
- 圖 `camp-btn-before-after.jpg`、`btn-skin-before-after.jpg`、`pause-grid-before-after.jpg`、`pvp-lobby-note-before-after.jpg`。純畫面，hash 沒變；當輪四項檢查全過（1250 項）、CI 綠。已知限制：`btnSkin` 只在 Chromium 看過，Android WebView／iOS 沒有實機（`BTN_SKIN.on=false` 退回）。

## 2026-11-14 10:12–11:17（台北）第 202 輪：摘要（第 203 輪合併；細節看 git log 與 DECISIONS D-404、D-405）
- 被精英狼或兩三隻狼圍住時主角會半透明地透出來、壓在主角臉上的小怪血條變淡（5f9d187、ecf5229；`fx/occlude.ts`、`tests/occlude-crowd.test.ts` 9 項）；進地圖的開場說明排到主角下方的字幕帶（ec6a46e；`fx/introLane.ts`、2 項）。
- 圖 `hero-crowd-before-after.jpg`、`intro-lane-before-after.jpg`。純畫面，hash 沒變；當輪四項檢查全過（1233 項）、CI 綠。已知限制：圍住的圖是把怪釘在主角南邊拍的；精英的金框血條和傷害數字仍會壓在主角臉上；競技場沒動。

## 2026-11-14 08:11–08:30（台北）第 201 輪：摘要（第 202 輪合併；細節看 git log 與 DECISIONS D-402、D-403）
- 法杖架護盾不再把主角蓋住：六角線框改成身邊張開的六片晶片（7bde38b；`fx/hexPlates.ts`、`tests/hex-plates.test.ts` 4 項）；主角的受傷紅字改跳在身邊、往攻擊者的反方向（db41c6d；`fx/hurtLane.ts`、`tests/hurt-lane.test.ts` 3 項）。
- 圖 `staff-guard-plates-before-after.jpg`、`hurt-lane-before-after.jpg`。純畫面，hash 沒變；當輪四項檢查全過（1221 項）、CI 綠。已知限制：360 寬、深夜、省電沒拍；「護盾 +N」仍在頭頂正上方；競技場的受傷數字沒動。

## 2026-11-14 00:11–06:40（台北）第 197～200 輪：每日摘要（第 206 輪合併；細節看 git log 與 DECISIONS D-396～D-401）
- 緩速有記號了：被緩的怪／對手／主角腳邊往下沉的藍紫色小箭頭（e6d9028；`fx/statusMarks.ts`、`tests/status-marks.test.ts` 4 項）；競技場補上灼燒、中毒、破甲、虛弱；主角中毒改成綠泡泡（b95aa57）。
- 圖 `status-marks-before-after.jpg`、`hero-poison-before-after.jpg`。純畫面，hash 沒變；當輪四項檢查全過（1212 項）、CI 綠。已知限制：競技場的狀態是直接塞進去拍的；箭頭偏小、紫色的棘背狼身上不突出。
- 被冰住的怪變成冰雕：整隻結霜變白＋腳邊冰晶，不畫圈、不畫暈眩星（9b22343；`fx/iceCase.ts`、`tests/ice-case.test.ts` 5 項）；競技場畫出護盾罩、冰凍、暈眩（3f5acd1；`drawDome`／`drawIceShards` 兩個場景共用）。
- 圖 `ice-case-before-after.jpg`、`pvp-status-before-after.jpg`。純畫面，hash 沒變；當輪四項檢查全過（1207 項）、CI 綠。已知限制：精英被冰、快解凍的閃爍沒拍；競技場對手的護盾沒拍到。
- 星隕高原的墜星預告整段看得到星星往下掉、落點有收攏的刻度與閃白（d372d67；`fx/starWarn.ts`、`tests/star-warn.test.ts` 2 項）；護盾罩從硬線圈改成玻璃罩（3ec99ed；`fx/shieldDome.ts`、`tests/shield-dome.test.ts` 3 項）。
- 圖 `star-warn-before-after.jpg`、`shield-dome-before-after.jpg`。純畫面，hash 沒變；當輪四項檢查全過（1200 項）、CI 綠。已知限制：守望者一階段的 `sentinel_meteor` 沒拍到；護盾罩定案後只重拍了劍、高光很小；動起來夠不夠警覺／會不會太淡等 Jacky 實機。
- 相遇結語、連殺的回想、深夜提示從主角頭上（560／600）改排到腳下的 `TIP_Y`（2d29562）；「護盾 +N」每次進地圖只冒前三次（6fbe43b；`fx/shieldText.ts`、`tests/shield-text.test.ts` 2 項）。
- 圖 `caption-lane-before-after.jpg`。純畫面，hash 沒變；當輪四項檢查全過（1193 項）、CI 綠。已知限制：深夜提示在出生點會落在營火旅人身上；弓／杖時怪在主角下方，字幕條一樣會蓋到。
