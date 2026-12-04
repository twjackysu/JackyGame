// R3 五階品質（D-429）：普通白／優良綠／稀有藍／史詩紫／傳說橘；舊存檔不改內容、照 gearTier 顯示。
import { describe, expect, it } from 'vitest';
import { RARITY_NAME, TIER, gearBase, gearColor, gearTier, gearTierName, genGear, isGear, salvageDust, RARITY_COLOR, type Rarity, type RtGear } from '../src/core/battle/rt/gear';
import { BOSS_MIN_RARITY, rollEnemyLoot, type LootContext } from '../src/core/battle/rt/loot';
import { stageDef } from '../src/core/battle/rt/maps/world';
import { sellPrice } from '../src/core/meta/shop';

function rng(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
}

describe('五階品質：產生', () => {
  it('名字與顏色五階都不同；倍率、詞綴數照階往上', () => {
    expect(Object.values(RARITY_NAME)).toEqual(['普通', '優良', '稀有', '史詩', '傳說']);
    expect(new Set(Object.values(RARITY_COLOR)).size).toBe(5);
    for (const r of [2, 3, 4, 5] as Rarity[]) {
      expect(TIER[r].mult).toBeGreaterThan(TIER[(r - 1) as Rarity].mult);
      expect(TIER[r].affixes).toBeGreaterThanOrEqual(TIER[(r - 1) as Rarity].affixes);
    }
    expect(TIER[5].cardSlots).toBe(2);
  });

  it('直接要史詩／傳說：三條詞綴、必有特效；傳說一定帶獨特效果；同種子同結果、通過讀檔檢查', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const e = genGear(seed * 977, 4, 9);
      expect(e.rarity).toBe(4);
      expect(e.affixes.length).toBe(3);
      expect(e.special).toBeDefined();
      expect(e.unique).toBeUndefined();
      expect(e.base).toEqual(gearBase(e.slot, 9, 4));
      const l = genGear(seed * 977, 5, 9);
      expect(l.rarity).toBe(5);
      expect(l.unique).toBeDefined();
      expect(l.affixes.length).toBe(3);
      expect(genGear(seed * 977, 5, 9)).toEqual(l);
      expect(isGear(e) && isGear(l)).toBe(true);
      expect(salvageDust(l)).toBeGreaterThan(salvageDust(e));
      expect(sellPrice(l)).toBeGreaterThan(sellPrice(e));
    }
  });

  it('1～3 階和第三期一模一樣（行商的貨、舊的掉落不變）', () => {
    const g = genGear(424242, 3, 6, { region: 'thornvale' });
    expect(g.affixes.length).toBe(2);
    expect(g.base).toEqual(gearBase(g.slot, 6, 3));
    expect(genGear(424242, 1, 6).affixes.length).toBe(0);
    expect(genGear(424242, 2, 6).affixes.length).toBe(1);
  });

  it('讀檔檢查：收 1～5、擋 0 與 6', () => {
    const g = genGear(5, 2, 3);
    expect(isGear({ ...g, rarity: 6 })).toBe(false);
    expect(isGear({ ...g, rarity: 0 })).toBe(false);
    expect(isGear({ ...g, rarity: 4 })).toBe(true);
  });
});

describe('五階品質：舊存檔', () => {
  // 第三期存下來的樣子：稀有＋獨特、稀有＋深夜（三條詞綴）
  const oldUnique: RtGear = { uid: 'old1', slot: 'weapon', rarity: 3, ilvl: 8, name: '召雷之霧鋼劍', base: { atk: 11 }, affixes: [{ stat: 'atk', value: 3 }, { stat: 'hpPct', value: 4 }], unique: 'storm_caller' };
  const oldNight: RtGear = { uid: 'old2', slot: 'ring', rarity: 3, ilvl: 8, name: '夜燼・鋒利的霧晶戒', base: { atk: 5 }, affixes: [{ stat: 'atk', value: 3 }, { stat: 'hp', value: 40 }, { stat: 'def', value: 2 }], night: true };
  it('獨特 → 傳說、深夜稀有 → 史詩、其他照舊；存檔內容不用改', () => {
    expect(gearTier(oldUnique)).toBe(5);
    expect(gearTierName(oldUnique)).toBe('傳說');
    expect(gearColor(oldUnique)).toBe(RARITY_COLOR[5]);
    expect(gearTier(oldNight)).toBe(4);
    expect(gearTierName(oldNight)).toBe('史詩');
    expect(gearTier({ ...oldNight, night: undefined })).toBe(3);
    expect(gearTier({ ...oldNight, rarity: 2, night: undefined })).toBe(2);
    expect(isGear(oldUnique) && isGear(oldNight)).toBe(true);
  });
});

describe('五階品質：掉落', () => {
  const bossOf = (stageId: string): LootContext => {
    const st = stageDef(stageId)!;
    const i = st.enemies.findIndex((e) => st.gearDrops?.[e.enemyId]?.firstRare);
    return { stageId, defId: st.enemies[i]!.enemyId, fixedIdx: i, night: false, fury: false, affix: false, firstKill: false };
  };
  it('Boss 不掉普通；稀有權重裡有一部分是史詩', () => {
    for (const id of ['mistwood', 'thornvale', 'emberrift', 'starfall']) {
      const n: Record<number, number> = {};
      for (let seed = 1; seed <= 600; seed++)
        rollEnemyLoot(bossOf(id), rng(seed), (k, _a, r) => {
          if (k === 'gear') n[r ?? 1] = (n[r ?? 1] ?? 0) + 1;
        });
      expect(n[1] ?? 0).toBe(0);
      expect(n[4] ?? 0).toBeGreaterThan(0);
      expect(n[3] ?? 0).toBeGreaterThan(n[4] ?? 0);
    }
    expect(BOSS_MIN_RARITY).toBe(2);
  });
});
