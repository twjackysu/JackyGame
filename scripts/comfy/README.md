# Jacky 本機 ComfyUI 的產圖設定

Claude 在對話裡用內建瀏覽器打 Jacky 電腦上的 ComfyUI（`http://127.0.0.1:8188`）的 API 產圖；開發迴圈連不到，只寫 `docs/ART_REQUESTS.md`。

## 2D（SDXL）
`sd_xl_base_1.0`，30 steps、CFG 6.5、`dpmpp_2m`＋`karras`、batch 2。prompt 寫法與去背、裁切的做法在 `docs/ART_REQUESTS.md`。

## 3D 道具（TRELLIS.2，12/4 起）
- `trellis2_prop_512.json`：ComfyUI 官方範本「Pixal3D & TRELLIS.2: Image to Model」轉成 API 格式，**改成適合 8 GB 顯卡**：
  - 用 TRELLIS.2（不是 Pixal3D）；**跳過高解析度那一段**（`Trellis2UpsampleStage` 最低 1024，在 RTX 2080 SUPER 上一步要 79 秒、1536 會卡死），形狀直接用 512 上材質；貼圖 2048。
  - 一個模型約 3 分鐘。輸出 `output/3d/<名字>_00001.glb`（很重：幾百萬面、約 40 MB，只拿來渲染，不進 repo）。
- 用法：先把輸入圖（SDXL 產的道具、去背的 PNG）用 `/upload/image` 傳到 input，把 JSON 裡的 `__INPUT_IMAGE__` 換成檔名、`__NAME__` 換成輸出名，POST 到 `/prompt`。
- 渲染成遊戲的 2D 圖：`scripts/tripo/render_view.py`（`--view yaw:<度> --elev <0~0.6>`）＋ `stickerize.py`（貼紙描邊），跟 Tripo 模型同一套。
- **只適合道具與場景物件**（寶箱、營火、木箱、武器架…）：模型是一整塊、沒有骨架，做不了走路；要開合的東西（例如寶箱蓋）要另外拆。角色與怪物仍用 SDXL 2D 或 Tripo。
- 試產結果：`docs/screenshots/trellis2-chest-test.jpg`（輸入圖 → 三個角度 → 加描邊）。
- 模型（都在 Jacky 電腦的 ComfyUI，從 Comfy-Org 的 Hugging Face 下載）：`trellis_2_int8_convrot`、`trellis_2_shape_vae_bf16`、`trellis_2_texture_vae_bf16`、`dino_v3_L_naf_fp32`、`birefnet`、`moge_2_vitl_normal_fp16`（Pixal3D 用；範本會載入）。
