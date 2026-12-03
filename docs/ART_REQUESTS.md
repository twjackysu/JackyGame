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
- **R-034～R-043　據點 NPC 全身立繪 `npc_body_<id>`**（D-427；Jacky 12/3「NPC 要看起來真的在畫面裡，不要用圈圈代替」）。現在的備援＝圓形頭像（`npc_hub_<id>`）。檔案到了據點就自動換成站在地上的全身圖（高 230px 左右、腳底對齊地面、會面向營火、照火光染色）。
  - Positive：`<角色描述>, single character, full body standing, three-quarter view, feet visible, anime gacha game character art, thick dark clean outline, cel shading, vibrant colors, warm campfire rim light from one side, centered, plain flat white background`
  - Negative：共用＋`bust, portrait, cropped feet, sitting, multiple people, weapon pointing at viewer`
  - 尺寸 832×1216（直的）；匯入：去背 → 高 512 px WebP，檔名 `art-inbox/npc_body_<id>.png`。
  - 驗收：腳底在圖的最下面（不要留一大塊空白）；和主角 `hero_sword` 放在一起畫風、大小比例不衝突（大約和主角一樣高）。
  - R-034 `npc_body_captain`（遠征隊長）：`a seasoned silver-haired female expedition captain in a dark leather coat with a short cape, map case at her hip, confident stance`
  - R-035 `npc_body_shop`（行商）：`a friendly middle-aged traveling merchant with round glasses and a wide-brim hat, big backpack stuffed with goods, holding a small lantern`
  - R-036 `npc_body_smith`（鐵匠）：`a burly red-bearded blacksmith with a leather apron and rolled-up sleeves, holding a forging hammer over his shoulder`
  - R-037 `npc_body_skill`（技能導師）：`an elderly sword master in flowing purple-trimmed robes, long white braid, one hand resting on a sheathed katana`
  - R-038 `npc_body_weapon`（武器架）：`a wooden weapon rack standing on the ground holding a sword, a longbow and a wooden staff, small banner on top (object, no person)`
  - R-039 `npc_body_market`（拍賣所）：`a cheerful young auctioneer woman in a vest and bow tie, holding a small gavel, standing behind a short wooden podium`
  - R-040 `npc_body_trade`（交易）：`a calm young courier with a satchel and scarf, holding out a wrapped package with both hands`
  - R-041 `npc_body_vault`（倉庫）：`a sturdy dwarf-like storehouse keeper with a ring of keys on his belt, standing next to a large iron-bound chest`
  - R-042 `npc_body_arena`（競技場）：`a muscular arena herald in light plate armor with a red sash, holding a round shield and a horn`
  - R-043 `npc_body_codex`（圖書館員）：`a gentle bespectacled librarian girl in a long scholar robe, hugging a thick glowing book, a few floating pages around her`
- **R-044　據點背景放大 `bg_hub_camp`（同一個 key）**：據點變成可以捲動的大地圖（寬 1440，D-427），現在的 832×1216 被放大 1.7 倍、看起來糊。請用同一張圖 img2img／放大到約 1664×2432（denoise 0.3 左右，構圖不要變：營火在 48%／28%），存 WebP < 1 MB。
- 據點其他 NPC 的圓形頭像（`npc_hub_<id>`）先不用排：全身立繪到了就用不到。

### 產圖筆記（12/3）
- NPC 頭像：rembg（isnet-anime）去背 → 從頭頂往下裁正方形（約 75% 寬）→ 圓形遮罩、圓內墊暗棕底 → 256×256 WebP。`seal()` 直接把整張縮進圓章，所以圖本身就要是圓的。
- 怪物：rembg 去背 → 翻成朝右 → 高 360 px WebP。
- **背景構圖 SDXL 不聽**（寫「營火在上方」照樣畫在中間）：改用「把好看的那張往上裁、下半部補沒有火的草地 → img2img（denoise 0.58）融合」。需要指定位置的背景都照這個做。

## 已完成（prompt 見 git 歷史）
| 編號 | 工具 | 檔名 | 用在 |
|---|---|---|---|
| R-030 | ComfyUI SDXL（img2img 調構圖） | `bg_hub_camp` | 據點「燼火營地」背景：營火在上方、下半部暗草地（12/3） |
| R-031～033 | ComfyUI SDXL | `npc_hub_captain`／`npc_hub_shop`／`npc_hub_smith` | 據點的遠征隊長、行商、鐵匠圓形頭像（12/3） |
| R-022 | ComfyUI SDXL | `enemy_wolf_pup` | 小狼（狼王召喚的），取代霧狼染淡藍（12/3） |
| R-018 | GPT | `bg_title_keyart` | 標題主視覺：主角拿劍背弓站在崖上，遠景是四張地圖（11/5，取代提燈版） |
| R-020 | Gemini | `sheet_starfall_foes` → `enemy_star_sentinel`／`enemy_crystal_golem`／`enemy_star_wolf` | 星隕高原：Boss 星骸守望者、晶殼魔像、星痕狼（星輝狼首用同一張放大）（11/11） |
| R-021 | Gemini | `sheet_wolf_variants` → `enemy_ember_wolf`／`enemy_magma_stalker`／`enemy_obsidian_alpha`／`enemy_eclipse_wolf` | 燼紅裂谷三種狼＋星隕的星蝕狼（11/11） |
| R-019 | Gemini | `sheet_hero_weapons` → `hero_sword`／`hero_bow`／`hero_staff` | 戰鬥中的主角，依目前武器換圖（11/5）。拿著弓／杖的圖就不再疊程式畫的弓與木杖，只留拉弓、施法的發光 |

- R-019 的切格沒用 `art-sheets.json` 均分：弓的箭尖貼到第 2／3 格分界，均分＋內縮會切掉箭尖，所以照空白欄手切（494／1053 px）。洋紅底改用「跟背景相連、而且是純洋紅」的區塊去背，法杖的紫水晶才不會被當背景吃掉。

## 目前遊戲用到的 AI 圖（`public/art/`）
`bg_hub_camp`、`npc_hub_captain`／`npc_hub_shop`／`npc_hub_smith`、`enemy_wolf_pup`（R-022、R-030～033，SDXL）、`bg_title_keyart`（R-018）、`hero_sword`／`hero_bow`／`hero_staff`（R-019）、`hero_lian`（舊提燈版，保留當備援）、`enemy_boss_wolfking`、`enemy_mist_wolf`、`enemy_thorn_shroom`、`enemy_thorn_mother`、`enemy_boss_thornqueen`、`enemy_thorn_wolf`、`enemy_thorn_stalker`、`enemy_ember_colossus`、`enemy_slag_slime`。

- R-020／R-021 沒用 `import-art.mjs`：`python3 scripts/cut-sheet.py sheet.png 名字,名字`（照離洋紅底色的距離算透明度、取相連區塊分開每一隻，尾巴互相重疊也不會切到），再 `python3 scripts/rim-art.py 圖 顏色 gamma`（深色的狼在深色地圖上看不見，調亮＋加一圈柔光邊）。
