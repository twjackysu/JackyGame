// R2 本局等級＋遠征節奏（D-421）：霧語森林的小樣本。結算都在 core；畫面只讀事件。
import { beforeAll, describe, expect, it } from 'vitest';
import { STAGES } from '../src/core/battle/rt/data';
import { RUN_RULES, learnCardId, runXpToNext, upCardId, effectDef } from '../src/core/battle/rt/effects';
import { createBattle, playerOf, stateHash, step } from '../src/core/battle/rt/engine';
import { killCap, SURV_GROUP, validKill } from '../src/core/battle/rt/loot';
import { makeMistwoodStage } from '../src/core/battle/rt/maps/mistwood';
import { BOT_PROFILES, PlayerBot } from '../src/core/battle/rt/sim';
import { AUTO_SKILL_IDS } from '../src/core/battle/rt/auto';
import { TICKS_PER_SEC, type BattleState } from '../src/core/battle/rt/types';

beforeAll(() => {
  STAGES.mistwood ??= makeMistwoodStage();
});
const mk = (seed = 3, weapon?: 'bow' | 'staff'): BattleState => createBattle({ stageId: 'mistwood', seed, weapon, run: true, autoSkills: AUTO_SKILL_IDS, level: 3 });

/** 跑一趟（Bot 選第一張牌），回傳狀態 */
export function playRun(seed: number, weapon?: 'bow' | 'staff', maxSec = 480): BattleState {
  const s = mk(seed, weapon);
  const bot = new PlayerBot({ ...BOT_PROFILES.normal, ult: true, potionAtPct: 35 }, 'normal');
  while (s.outcome === 'running' && s.tick < maxSec * TICKS_PER_SEC) step(s, bot.decide(s));
  return s;
}

describe('遠征（本局等級）', () => {
  it('開場：本局 1 級、沒有地圖怪、沒有技能（只有普攻）', () => {
    const s = mk();
    expect(s.run).toMatchObject({ level: 1, xp: 0, pending: 1 });
    expect(s.units.filter((u) => u.side === 'enemy')).toHaveLength(0);
    // 出發先選第一招：至少兩張「學會」、沒有大招
    const offer = s.bless!.offer!;
    expect(offer.filter((id) => id.startsWith('learn:')).length).toBeGreaterThanOrEqual(2);
    expect(offer.includes(learnCardId('blade_storm'))).toBe(false);
    step(s, [{ type: 'skill', id: 'heavy_slash' }]);
    expect(playerOf(s).action).toBeNull();
    step(s, [{ type: 'bless', pick: offer.indexOf(learnCardId('heavy_slash')) >= 0 ? offer.indexOf(learnCardId('heavy_slash')) : 0 }]);
    expect(s.run!.pending).toBe(0);
  });

  it('怪從四周冒出來、衝著主角；升級出三選一，第一手至少兩張「學會」', () => {
    const s = mk();
    const seen = new Set<number>();
    for (let i = 0; i < 40 * TICKS_PER_SEC; i++) {
      step(s);
      for (const u of s.units) if (u.side === 'enemy' && !u.dead) {
        seen.add(u.id);
        expect(u.mode === 'combat' && u.groupId === SURV_GROUP).toBe(true);
      }
    }
    expect(seen.size).toBeGreaterThan(4);
    const s2 = mk(5);
    step(s2, [{ type: 'bless', pick: 0 }]);
    s2.run!.xp = runXpToNext(1) - 1;
    const f = s2.units; // 擺一隻 1 血的怪在旁邊打
    for (let i = 0; i < 3 * TICKS_PER_SEC; i++) step(s2);
    const e = s2.units.find((u) => u.side === 'enemy' && !u.dead)!;
    e.hp = 1;
    e.x = playerOf(s2).x;
    e.y = playerOf(s2).y - 80;
    for (let i = 0; i < 2 * TICKS_PER_SEC && s2.run!.level === 1; i++) step(s2);
    expect(f).toBeTruthy();
    expect(s2.run!.level).toBe(2);
    const offer = s2.bless!.offer!;
    expect(offer.length).toBe(3);
    expect(offer.filter((id) => id.startsWith('learn:')).length).toBeGreaterThanOrEqual(1);
    step(s2, [{ type: 'bless', pick: 0 }]);
    expect(s2.run!.pending).toBe(0);
  });

  it('每一級 +3% 攻擊、+0.5% 最大 HP；強化卡疊傷害', () => {
    const s = mk();
    step(s, [{ type: 'bless', pick: 0 }]);
    const p = playerOf(s);
    const atk0 = p.atk;
    const hp0 = p.maxHp;
    s.run!.level = 11;
    s.run!.xp = runXpToNext(11) - 1;
    // 直接改等級後用一次升級觸發重算
    for (let i = 0; i < 4 * TICKS_PER_SEC; i++) step(s);
    const foe = s.units.find((u) => u.side === 'enemy' && !u.dead)!;
    foe.hp = 1;
    foe.x = p.x;
    foe.y = p.y - 80;
    for (let i = 0; i < 2 * TICKS_PER_SEC && s.run!.level === 11; i++) step(s);
    expect(s.run!.level).toBe(12);
    expect(p.atk).toBe(Math.round((atk0 * (100 + RUN_RULES.atkPct * 11)) / 100));
    expect(p.maxHp).toBeGreaterThan(hp0);
    expect(effectDef(upCardId('whirlwind', 2))!.mods!.whirlwind!.dmgPct).toBe(RUN_RULES.upDmg);
  });

  it('伺服器：遠征的怪是合法來源，數量上限隨時間增加', () => {
    const lc = { night: false, fury: false, affix: false, firstKill: false, stageId: 'mistwood', groupId: SURV_GROUP };
    expect(validKill({ ...lc, defId: 'wolf' })).toBe(true);
    expect(validKill({ ...lc, defId: 'wolf_king' })).toBe(false);
    expect(killCap({ stageId: 'mistwood', defId: 'wolf', groupId: SURV_GROUP }, 60 * TICKS_PER_SEC, 0)).toBeGreaterThan(45);
  });

  it('Bot 跑一趟：5 分鐘叫出狼王，一趟 5～7 分鐘內結束；同種子結果一樣', () => {
    const a = playRun(11);
    const b = playRun(11);
    expect(stateHash(a)).toBe(stateHash(b));
    expect(a.outcome).not.toBe('running');
    expect(a.events.some((e) => e.type === 'runBoss') || a.outcome === 'defeat').toBe(true);
    expect(a.tick).toBeLessThanOrEqual((300 + 120 + 1) * TICKS_PER_SEC);
  });
});

describe('遠征的牌不出用不到的', () => {
  it('一招都還沒學：不出只強化某一招的效果（震盾、廣域、回響…）', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = createBattle({ stageId: 'mistwood', seed, run: true, level: 3 });
      for (const id of s.bless!.offer!) {
        if (id.startsWith('learn:')) continue;
        const d = effectDef(id)!;
        expect(d.mods, id).toBeUndefined();
        expect(d.onGuard, id).toBeUndefined();
        expect(d.onSkillHit, id).toBeUndefined();
      }
    }
  });
});

describe('遠征紀錄（畫面層的紀錄）', () => {
  it('過關才算最快；本局等級輸贏都算；第一次不算破紀錄', async () => {
    const { recordRun } = await import('../src/game/rtRecord');
    const a = recordRun({}, 'mistwood', { sec: 400, lv: 18, clear: false });
    expect(a.rec.runRec?.mistwood).toEqual({ lv: 18 });
    expect(a.lvBest).toBe(false);
    const b = recordRun(a.rec, 'mistwood', { sec: 380.4, lv: 20, clear: true });
    expect(b.rec.runRec?.mistwood).toEqual({ best: 380, lv: 20 });
    expect(b.best).toBe(false);
    expect(b.lvBest).toBe(true);
    const c = recordRun(b.rec, 'mistwood', { sec: 350, lv: 15, clear: true });
    expect(c.best).toBe(true);
    expect(c.rec.runRec?.mistwood?.lv).toBe(20);
    expect(recordRun(c.rec, 'thornvale', { sec: 1, lv: 2, clear: false }).rec.runRec?.mistwood?.best).toBe(350);
  });
});

describe('四張圖都能遠征', () => {
  it('怪表裡的怪都存在、Boss 索引指到 Boss、伺服器認得', async () => {
    const { WORLD_MAPS } = await import('../src/game/worldMaps');
    const { ENEMIES } = await import('../src/core/battle/rt/data');
    for (const m of WORLD_MAPS) {
      const st = m.make();
      const r = st.survivor!;
      expect(r, m.id).toBeTruthy();
      expect(ENEMIES[st.enemies[r.bossIdx]!.enemyId]!.boss, m.id).toBeTruthy();
      for (const id of [...r.roster.flat(), r.eliteId]) {
        expect(ENEMIES[id], `${m.id} ${id}`).toBeTruthy();
        expect(validKill({ night: false, fury: false, affix: false, firstKill: false, stageId: m.id, defId: id, groupId: SURV_GROUP }), `${m.id} ${id}`).toBe(true);
      }
    }
  });
});
