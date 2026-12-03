// 遠征隊長的選關卡片（R1）：解鎖條件、「!」、最佳紀錄、不劇透後面的圖
import { describe, expect, it } from 'vitest';
import { expeditionCards, levelRange, type MapProgress } from '../src/game/expedition';
import { WORLD_MAPS } from '../src/game/worldMaps';

const P = (open: boolean, rec: MapProgress['rec'] = {}, seen = false): MapProgress => ({ open, rec, seen });

describe('選關卡片', () => {
  it('新存檔：霧語森林開著、荊棘谷寫差什麼、更後面的是？？？', () => {
    const c = expeditionCards({ mistwood: P(true), thornvale: P(false), emberrift: P(false), starfall: P(false) }, 1);
    expect(c.map((x) => x.open)).toEqual([true, false, false, false]);
    expect(c[0]!.fresh).toBe(false); // 第一張不掛「!」
    expect(c[1]!.lock).toBe('在霧語森林打倒霧角狼王後開放');
    expect(c[1]!.name).toBe('荊棘谷');
    expect(c[2]!.name).toBe('？？？');
    expect(c[2]!.hidden).toBe(true);
    expect(c[3]!.lock).toBe('通關之後開放');
  });
  it('打倒狼王：荊棘谷新開放掛「!」、等級不夠提醒；霧語森林寫最佳紀錄', () => {
    const c = expeditionCards({ mistwood: P(true, { bossKills: 2, bestBossSec: 245 }), thornvale: P(true), emberrift: P(false), starfall: P(false) }, 4);
    expect(c[0]!.best).toBe('討伐 2 次・最快 4 分 05 秒');
    expect(c[1]!.fresh).toBe(true);
    expect(c[1]!.under).toBe(true);
    expect(c[2]!.name).toBe('燼紅裂谷');
    const seen = expeditionCards({ mistwood: P(true, { bossKills: 2 }), thornvale: P(true, {}, true) }, 6);
    expect(seen[1]!.fresh).toBe(false);
    expect(seen[1]!.under).toBe(false);
  });
  it('每張圖都有適合等級與預估時間', () => {
    expect(WORLD_MAPS.map(levelRange)).toEqual(['Lv 1–5', 'Lv 6–9', 'Lv 10–13', 'Lv 14+']);
    for (const m of WORLD_MAPS) expect(m.estMin[0]).toBeLessThanOrEqual(m.estMin[1]);
  });
});
