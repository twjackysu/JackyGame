# 設計文件索引（第 18 輪整理，D-089）

> **第四期（12/2 起）只看 `28-ro-survivors-lessons.md`。** 24（線上架構）、25（Azure）、26（安全）碰到線上／伺服器時才查；17～23、27 是第一～三期的歷史紀錄，不用讀（程式註解裡引用到的段落用 grep 查）。

> 開發迴圈選工作時看這幾份＋ `docs/NEXT.md`；衝突時以 `docs/DECISIONS.md` 較新的決策為準。

## 現行（新玩法：單人即時動作戰鬥＋大地圖刷寶）
| 文件 | 內容 | 狀態 |
|---|---|---|
| [23-v2-roadmap.md](23-v2-roadmap.md) | **第二期主線（11/6～11/13，D-276／277）**：程式品質 Q1～Q8、新功能 F1～F6（交易、PvP）、美術 A1～A6、里程碑 V1～V7 | **現行主線** |
| [26-security.md](26-security.md) | **資安與防作弊**（D-279）：敏感邏輯只在後端、PvE 掉落伺服器擲＋抽查重跑、PvP 伺服器判定、交易鎖與帳本、輸入驗證、頻率限制、秘密管理 | **現行** |
| [27-quality-review.md](27-quality-review.md) | **第三期現況評估**（D-336）：哪些品質建議已經有／一半／沒有、戰鬥缺的爽感、美術與效能問題、最值得先做的 10 件事（對應 NEXT 的 Q 清單） | **現行** |
| [25-azure-backend.md](25-azure-backend.md) | **Azure 後端**（D-278）：Node.js＋TS、Container Apps、與 JackyAIStudio 共用 Azure SQL 的 `game` schema、權限隔離、資料表、Bicep／部署 | **現行雲端規格** |
| [24-online-architecture.md](24-online-architecture.md) | **單機模擬線上版**（D-277）：本機權威伺服器、Transport、Repository／LocalDb、資料模型、拍賣所與託管交易、模擬玩家、PvP（非同步驗證＋即時 BattleRoom） | **現行架構規格** |
| [20-swordsman-and-map.md](20-swordsman-and-map.md) | **主規格**：劍士技能、森林地圖、死亡與回復、刷寶三層目標、§B8 實作順序 P1～P5 | P1～P3 完成；**下一步 P4 刷寶** |
| [19-realtime-combat.md](19-realtime-combat.md) | 即時戰鬥核心規格（30 ticks/秒、預告、仇恨、狀態、模擬器） | 已實作；同伴與戀愛部分作廢（D-063） |
| [18-combat-class-world-v2.md](18-combat-class-world-v2.md) | 傷害公式、屬性、職業、名詞表 | 公式與名詞有效；回合制部分作廢（D-062） |
| [17-repositioning.md](17-repositioning.md) | 10/24 方向重定位（自選職業、戰鬥重寫、美術重做、淺白名詞） | 背景 |
| [21-p2-forest-integration.md](21-p2-forest-integration.md) | 森林地圖整合四個選擇 | Jacky 10/25 同意 ⭐ 方案，已實作 |
| [22-mistwood-draft.md](22-mistwood-draft.md) | 霧語森林 48×96 版面 | 已實作（`src/core/battle/rt/maps/mistwood.ts`） |

## 已刪除
- 01～16（舊主線：回合制戰鬥、自由探索、劇本、燼牌、技能樹等）已隨舊主線一起刪除（D-097），要查看 git 歷史。

## 遊戲現在只有一種玩法
**霧語森林・即時戰鬥**：`src/core/battle/rt/`（純 TS 核心）＋ `src/game/scenes/RtBattleScene.ts`（畫面）。
