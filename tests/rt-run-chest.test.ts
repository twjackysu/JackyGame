// R4 遠征的局內金幣、寶箱三選一、怪群收攏、難度（D-433／D-434）：結算都在 core。
import { beforeAll, describe, expect, it } from 'vitest';
import { STAGES } from '../src/core/battle/rt/data';
import { RUN_CHEST, RUN_DIFF, chestCost, cleanRunDiff, effectDef, giftKindOf, runDiffLootPct } from '../src/core/battle/rt/effects';
import { createBattle, playerOf, step } from '../src/core/battle/rt/engine';
import { rollEnemyLoot } from '../src/core/battle/rt/loot';
import { makeMistwoodStage } from '../src/core/battle/rt/maps/mistwood';
import { AUTO_SKILL_IDS } from '../src/core/battle/rt/auto';
import { TICKS_PER_SEC, type BattleState } from '../src/core/battle/rt/types';
import { mulberry32 } from '../src/core/rng';

beforeAll(() => {
  STAGES.mistwood ??= makeMistwoodStage();
});
const mk = (seed = 3, runDiff?: Parameters<typeof createBattle>[0]['runDiff']): BattleState => {
  const s = createBattle({ stageId: 'mistwood', seed, run: true, autoSkills: AUTO_SKILL_IDS, level: 3, runDiff });
  step(s, [{ type: 'bless', pick: 0 }]);
  return s;
};

/** 擺一隻 1 血的精英在主角旁邊，等牠倒下 */
function killEliteNear(s: BattleState): void {
  for (let i = 0; i < 60 * TICKS_PER_SEC && !s.units.some((u) => u.tier === 'elite' && !u.dead); i++) step(s);
  const e = s.units.find((u) => u.tier === 'elite' && !u.dead)!;
  const p = playerOf(s);
  s.units = s.units.filter((u) => u.side !== 'enemy' || u === e);
  e.hp = 1;
  e.x = p.x;
  e.y = p.y - 70;
  for (let i = 0; i < 4 * TICKS_PER_SEC && !e.dead; i++) step(s, s.bless!.offer ? [{ type: 'bless', pick: 0 }] : []);
  expect(e.dead).toBe(true);
}

describe('遠征：局內金幣與寶箱', () => {
  it('價錢越開越貴；寶箱牌有名字', () => {
    expect([0, 1, 2, 3].map(chestCost)).toEqual([20, 40, 60, 80]);
    for (const k of ['potion', 'heal', 'atk', 'hp']) expect(effectDef(`gift:${k}:0`)?.name).toBeTruthy();
    expect(effectDef('gift:nope:0')).toBeUndefined();
  });

  it('精英倒下留寶箱；金幣不夠不開，夠了走過去就開、出寶箱三選一', () => {
    const s = mk();
    killEliteNear(s);
    expect(s.run!.chests).toHaveLength(1);
    expect(s.events.some((e) => e.type === 'runChest')).toBe(true);
    const c = s.run!.chests![0]!;
    const p = playerOf(s);
    s.run!.coins = chestCost(0) - 1;
    p.x = c.x;
    p.y = c.y;
    step(s);
    expect(s.run!.chests).toHaveLength(1);
    s.run!.coins = chestCost(0) + 3;
    if (s.bless!.offer) step(s, [{ type: 'bless', pick: 0 }]); // 剛好有升級牌在等
    p.x = c.x;
    p.y = c.y;
    step(s);
    expect(s.run!.chests).toHaveLength(0);
    expect(s.run!.coins).toBe(3);
    expect(s.run!.opened).toBe(1);
    expect(s.run!.giftOffer).toBe(true);
    const offer = s.bless!.offer!;
    expect(offer).toHaveLength(3);
    // 一張燼火祝福＋補給；滿血不出回復
    expect(offer.filter((id) => !id.startsWith('gift:'))).toHaveLength(1);
    expect(offer.includes('gift:heal:0')).toBe(p.hp * 100 < p.maxHp * 75);
  });

  it('選攻擊牌：攻擊力變高；選藥水：藥水變多（不超過上限）；升級牌不受影響', () => {
    const s = mk(7);
    const p = playerOf(s);
    s.potions = 0;
    s.run!.coins = 999;
    killEliteNear(s);
    const atk0 = p.atk;
    for (let k = 0; k < 6 && !s.run!.giftOffer; k++) {
      if (s.bless!.offer) step(s, [{ type: 'bless', pick: 0 }]);
      const c = s.run!.chests?.[0];
      if (c) [p.x, p.y] = [c.x, c.y];
      step(s);
    }
    expect(s.run!.giftOffer).toBe(true);
    const offer = s.bless!.offer!;
    const pend = s.run!.pending;
    const iAtk = offer.findIndex((id) => giftKindOf(id) === 'atk');
    const iPot = offer.findIndex((id) => giftKindOf(id) === 'potion');
    expect(iAtk >= 0 || iPot >= 0).toBe(true);
    step(s, [{ type: 'bless', pick: iAtk >= 0 ? iAtk : iPot }]);
    if (iAtk >= 0) expect(p.atk).toBeGreaterThan(atk0);
    else expect(s.potions).toBe(RUN_CHEST.potions);
    expect(s.run!.pending).toBe(pend);
  });
});

describe('遠征：怪群收攏與難度', () => {
  it('霧語森林 90 秒來一圈怪群', () => {
    const s = mk(11);
    const p = playerOf(s);
    const r = STAGES.mistwood!.survivor!.horde!;
    while (s.tick < r.firstTicks + 2) {
      if (s.tick === r.firstTicks - 1) s.units = s.units.filter((u) => u.side !== 'enemy');
      if (s.bless!.offer) step(s, [{ type: 'bless', pick: 0 }]);
      p.hp = p.maxHp; // 只看刷怪
      step(s);
    }
    const h = s.events.find((e) => e.type === 'runHorde');
    expect(h && h.type === 'runHorde' && h.count).toBeGreaterThanOrEqual(8);
    expect(s.run!.nextHorde).toBe(r.firstTicks + r.everyTicks);
  });

  it('難度：清掉不合法的值；拉高怪物生命與攻擊；戰利品加成', () => {
    expect(cleanRunDiff({ count: 9, hp: -1, dmg: 1.5 })).toEqual({ count: RUN_DIFF.max, hp: 0, dmg: 0 });
    expect(runDiffLootPct({ count: 2, hp: 2, dmg: 2 })).toBe(100);
    const a = mk(13);
    const b = mk(13, { hp: 2, dmg: 2 });
    expect(a.run!.diff).toBeUndefined();
    expect(b.run!.diff).toEqual({ count: 0, hp: 2, dmg: 2 });
    for (let i = 0; i < 8 * TICKS_PER_SEC; i++) {
      step(a);
      step(b);
    }
    const ea = a.units.find((u) => u.side === 'enemy' && u.defId === 'wolf_pup');
    const eb = b.units.find((u) => u.side === 'enemy' && u.defId === 'wolf_pup');
    if (ea && eb) {
      expect(eb.maxHp).toBeGreaterThan(ea.maxHp);
      expect(eb.atk).toBeGreaterThan(ea.atk);
    }
    // 戰利品加成：同一串亂數，加成越高金幣越多
    const gold = (lootPct?: number): number => {
      const r = mulberry32(99);
      let g = 0;
      for (let i = 0; i < 200; i++) rollEnemyLoot({ stageId: 'mistwood', defId: 'wolf', groupId: 'surv', night: false, fury: false, affix: false, firstKill: false, lootPct }, r, (k, n) => (g += k === 'gold' ? n : 0));
      return g;
    };
    expect(gold(100)).toBeGreaterThan(gold() * 1.6);
  });
});
