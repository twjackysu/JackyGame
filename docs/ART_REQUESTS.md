# 美術需求清單（Jacky 本機的 ComfyUI＋SDXL 產圖）

> **唯一的美術需求佇列。** 開發迴圈需要 2D 圖時只在這裡新增，然後**繼續做事、不要等**：每一項都要先有程式備援，圖到了才換。
> 2026-12-02 起改用 Jacky 本機的 **ComfyUI＋`sd_xl_base_1.0`**（RTX 2080 SUPER，1024² 一次 2 張約 36 秒）。由 Claude 在對話裡透過 ComfyUI 的本機 API 代產、挑圖、去背、放進 `art-inbox/`；GPT／Gemini 額度已經用完，不再排。

## 規則
1. **一項＝一個主體**。SDXL 畫不好「一張圖排好幾隻」或「一組圖示」：圖示組也拆成每個圖示一項，共用同一段風格句。
2. **沒有透明背景、不會寫字**：一律產在白／淺灰底（`plain flat white background`），去背交給 `import-art.mjs`（rembg）；圖上要字的部分用程式畫。洋紅底不適用。
3. **朝向不用硬拗**：側面的怪朝左或朝右都可以，匯入時統一翻成朝右（遊戲的 `SPRITE.flip` 假設原圖朝右）。寫「side view」就好。
4. 一項先產 2～4 張挑一張；風格對了才排同系列的其他項。舊圖保留當備援。
5. AI 圖記 `docs/CREDITS.md`（SDXL 1.0，CreativeML Open RAIL++-M，可商用）。

## 每一項要寫的欄位
| 欄位 | 說明 |
|---|---|
| 編號／檔名 | `R-0xx`；`art-inbox/<檔名>.png`，匯入後的 key（例 `enemy_wolf_pup`） |
| 用在哪裡 | 哪隻怪、哪個面板；目前的備援是什麼 |
| Positive | **主體描述（英文）＋下面的共用風格句**，一行 |
| Negative | 共用 negative＋這一項特別要避開的 |
| 尺寸 | 預設 1024×1024；橫長的主體寫 1216×832 |
| 驗收 | 遊戲裡要長怎樣（大小、朝向、跟哪些舊圖放在一起） |

### 共用風格句（Positive 結尾）
- **怪物**：`anime gacha game monster art, thick dark clean outline, cel shading, vibrant saturated colors, mobile RPG sprite style, centered, full body, plain flat white background`
- **圖示**（裝備、卡片、祝福）：`single game item icon, anime mobile RPG style, thick dark clean outline, cel shading, vibrant colors, centered, isolated object, no hands, plain flat white background`

### 共用 Negative
`realistic, photo, photorealistic, 3d render, painting texture, blurry, lowres, jpeg artifacts, text, watermark, signature, logo, frame, border, multiple subjects, deformed, bad anatomy, extra limbs, cropped, cut off, scenery, ground shadow, gradient background`
（怪物再加 `front view, facing viewer, sitting`；圖示再加 `hand, person, character`）

### 參數（Claude 用 API 送，Jacky 不用設）
30 steps、CFG 6.5、`dpmpp_2m` + `karras`、batch 2、固定 seed 方便比較。Jacky 自己試 prompt 用 ComfyUI 裡的 `JackyGame Sprite (SDXL)` workflow（同一組設定）。

### 範例（12/2 實測過，可以照抄格式）
- **R-022　幼狼 `enemy_wolf_pup`**（霧語森林；備援＝霧狼染淡藍）
  - Positive：`a single cute chibi wolf pup, side view, walking pose, fluffy pale blue-grey fur with faint mist wisps, big round shiny eyes, tiny fangs, small paws, ` ＋怪物風格句
  - Negative：共用＋`front view, facing viewer, sitting`
  - 驗收：跟 `enemy_mist_wolf` 放在一起畫風不衝突；比霧狼小一號。

## 需求清單（待產）
- R-022 幼狼（上面的範例）：12/2 測試產過 2 張（`E:\Comfy-Desktop\ComfyUI-Shared\output\jackygame\test_0000{1,2}_.png`），還沒挑、還沒匯入。

### R1 據點（12/3 加；備援＝程式畫的夜空＋營火光、NPC 是圓章裡一個字）
- 共用 NPC 風格句：`anime gacha game character bust portrait, head and shoulders, thick dark clean outline, cel shading, vibrant colors, warm campfire rim light, centered, plain flat white background`；Negative＝共用＋`full body, multiple people, weapon pointing at viewer`
- **R-030　營地背景 `bg_hub_camp`**（`HubScene` 整張背景，會壓暗到 55%）
  - Positive：`night fantasy adventurers camp in a forest clearing, a big campfire in the center, a few canvas tents and wooden stalls with lanterns around it, starry sky, top-down three-quarter view, no people, anime mobile game background art, soft painterly cel shading, warm orange light against deep blue night`
  - Negative：`realistic, photo, 3d render, text, watermark, logo, people, character, blurry, lowres`
  - 尺寸：832×1216（直式）。驗收：營火在畫面上方三分之一（遠征隊長卡片底下）；下半部比較暗、單純，疊上兩欄卡片字還清楚。
- **R-031　遠征隊長 `npc_hub_captain`**：`a veteran expedition captain, middle-aged woman with short silver hair and a scar on her cheek, leather coat with a fur collar, holding a rolled map, confident smile, ` ＋NPC 風格句。驗收：縮到 100px 圓圈裡看得出臉。
- **R-032　行商 `npc_hub_shop`**：`a cheerful traveling merchant, plump young man with a wide-brimmed hat and round glasses, big backpack full of goods, holding a gold coin, ` ＋NPC 風格句。
- **R-033　鐵匠 `npc_hub_smith`**：`a sturdy blacksmith, bearded dwarf-like man with braided red beard, leather apron, soot on cheeks, holding a hammer over shoulder, ` ＋NPC 風格句。
- 其他 NPC（技能導師 `npc_hub_skill`、拍賣所 `npc_hub_market`、交易 `npc_hub_trade`、倉庫 `npc_hub_vault`、競技場 `npc_hub_arena`、圖書館員 `npc_hub_codex`）：前三張風格對了再排，檔名照這個規則。
- 匯入：`import-art.mjs` 認得 `bg_`、`npc_` 開頭；放進 `public/art/` 後 `HubScene` 會自動換上（沒有就用備援）。

## 已完成（prompt 見 git 歷史）
| 編號 | 工具 | 檔名 | 用在 |
|---|---|---|---|
| R-018 | GPT | `bg_title_keyart` | 標題主視覺：主角拿劍背弓站在崖上，遠景是四張地圖（11/5，取代提燈版） |
| R-020 | Gemini | `sheet_starfall_foes` → `enemy_star_sentinel`／`enemy_crystal_golem`／`enemy_star_wolf` | 星隕高原：Boss 星骸守望者、晶殼魔像、星痕狼（星輝狼首用同一張放大）（11/11） |
| R-021 | Gemini | `sheet_wolf_variants` → `enemy_ember_wolf`／`enemy_magma_stalker`／`enemy_obsidian_alpha`／`enemy_eclipse_wolf` | 燼紅裂谷三種狼＋星隕的星蝕狼（11/11） |
| R-019 | Gemini | `sheet_hero_weapons` → `hero_sword`／`hero_bow`／`hero_staff` | 戰鬥中的主角，依目前武器換圖（11/5）。拿著弓／杖的圖就不再疊程式畫的弓與木杖，只留拉弓、施法的發光 |

- R-019 的切格沒用 `art-sheets.json` 均分：弓的箭尖貼到第 2／3 格分界，均分＋內縮會切掉箭尖，所以照空白欄手切（494／1053 px）。洋紅底改用「跟背景相連、而且是純洋紅」的區塊去背，法杖的紫水晶才不會被當背景吃掉。

## 目前遊戲用到的 AI 圖（`public/art/`）
`bg_title_keyart`（R-018）、`hero_sword`／`hero_bow`／`hero_staff`（R-019）、`hero_lian`（舊提燈版，保留當備援）、`enemy_boss_wolfking`、`enemy_mist_wolf`、`enemy_thorn_shroom`、`enemy_thorn_mother`、`enemy_boss_thornqueen`、`enemy_thorn_wolf`、`enemy_thorn_stalker`、`enemy_ember_colossus`、`enemy_slag_slime`。

- R-020／R-021 沒用 `import-art.mjs`：`python3 scripts/cut-sheet.py sheet.png 名字,名字`（照離洋紅底色的距離算透明度、取相連區塊分開每一隻，尾巴互相重疊也不會切到），再 `python3 scripts/rim-art.py 圖 顏色 gamma`（深色的狼在深色地圖上看不見，調亮＋加一圈柔光邊）。
