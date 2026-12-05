// 控制器、無畫面模擬器與統計（design/19 §7、D-063 P2）。
// 控制器只讀 BattleState、回傳 BattleCommand；同種子＋同控制器＝同結果（stateHash 驗證）。
import { ENEMIES, STAGES } from './data';
import { createBattle, ctlOf, dist, foesOf, skillDef, enemiesOf, inShape, isSolidAt, playerDef, playerOf, stateHash, step, type BattleSetup } from './engine';
import { aggroUnitsOf, CAMPFIRE_RULES, UNIT, type BattleCommand, type BattleState, type Telegraph } from './types';
import { chestCost } from './effects';

export interface BattleController {
  readonly name: string;
  decide(s: BattleState): BattleCommand[];
}

/** 什麼都不按（只靠自動追擊與普攻） */
export class IdleController implements BattleController {
  readonly name = 'idle';
  decide(): BattleCommand[] {
    return [];
  }
}

/** 照輸入紀錄重播（tick → 指令） */
export class ScriptedTestController implements BattleController {
  readonly name = 'scripted';
  constructor(private log: Record<number, BattleCommand[]>) {}
  decide(s: BattleState): BattleCommand[] {
    return this.log[s.tick + 1] ?? [];
  }
}

export interface BotSkill {
  /** 看到預告後幾 tick 才反應（新手 18、普通 9、熟練 4；undefined ＝不閃） */
  reactTicks?: number;
  /** 會不會用格擋反擊去接可格擋的攻擊 */
  parries: boolean;
  /** 會不會放大招（劍刃風暴）；試玩鍵位還沒有大招，預設不放，報表另列 */
  ult?: boolean;
  /** HP 低於這個百分比就喝藥水（undefined＝不喝；試玩鍵位還沒有藥水） */
  potionAtPct?: number;
  /** 地圖怪關卡（D-073）：清完一組後，HP 回到這個百分比才點下一隻待機的怪（undefined＝馬上點） */
  restUntilPct?: number;
  /** 地圖怪關卡：挑「不會連帶拉到第二組」的怪（safestPull）；沒設＝直接點最近的 */
  safePull?: boolean;
  /** 有營火的地圖：沒在打的時候，藥水少於這個數就走回最近的營火休息補滿（undefined＝不回營火） */
  campfireBelowPotions?: number;
  /**
   * 地圖版：往這個點推進（例如 Boss 巢穴）。挑怪時只挑「不比自己離目標更遠」的待機怪（清路往前走），
   * 前面沒有怪了才照原本規則挑；沒設＝原本行為（只挑最近／最安全的）。
   */
  advanceTo?: { x: number; y: number };
  /** 有 advanceTo 時也順路去打不會動的世界精英（荊棘母樹）拿經驗；沒設＝繞過（D-111） */
  huntStationary?: boolean;
}

export const BOT_PROFILES: Record<'auto' | 'novice' | 'normal' | 'expert', BotSkill> = {
  // AUTO：不保證閃避（design/19 §5：不用隱藏懲罰，只是策略保守）
  auto: { parries: false },
  novice: { reactTicks: 18, parries: false, restUntilPct: 60, safePull: true },
  normal: { reactTicks: 9, parries: true, restUntilPct: 80, safePull: true },
  expert: { reactTicks: 4, parries: true, restUntilPct: 85, safePull: true },
};

type U = BattleState['units'][number];
/** 會打到玩家目前位置、還沒結算的預告 */
function threats(s: BattleState, p: U = playerOf(s)): Telegraph[] {
  return s.telegraphs.filter((t) => t.hitTick > s.tick && inShape(t.shape, t.ox, t.oy, t.dirX, t.dirY, p.x, p.y, p.r + 10));
}

const sleepingOf = (s: BattleState): U[] => s.units.filter((e) => e.side === 'enemy' && !e.dead && (e.mode === 'idle' || e.mode === 'dormant'));

function nearestSleeping(s: BattleState, p: U = playerOf(s)): U | undefined {
  let best: U | undefined;
  for (const e of sleepingOf(s)) if (!best || dist(e.x, e.y, p.x, p.y) < dist(best.x, best.y, p.x, p.y)) best = e;
  return best;
}

/**
 * 拉怪判斷（像真人一樣「一次拉一組」）：點了 e 會一起醒的同伴（3 單位連鎖，同引擎 aggro）＝一組；
 * 在這組位置開打時，仇恨半徑內的其他待機怪＝會被連帶拉到的「第二組」。
 * 依（連帶隻數、這組隻數、距離）挑最安全的；全部都會連帶時仍挑連帶最少的。
 */
export function pullRisk(s: BattleState, e: U, p: U = playerOf(s)): { group: number; extra: number } {
  const sleeping = sleepingOf(s);
  const group = new Set<U>([e]);
  const queue = [e];
  while (queue.length) {
    const g = queue.pop()!;
    for (const o of sleeping) if (!group.has(o) && dist(o.x, o.y, g.x, g.y) <= 3 * UNIT) {
      group.add(o);
      queue.push(o);
    }
  }
  // 第二組：在這組位置開打、或走過去的路上（直線近似），會進入其仇恨半徑的其他待機怪
  let extra = 0;
  for (const o of sleeping) {
    if (group.has(o)) continue;
    const r = aggroUnitsOf(o) * UNIT + p.r;
    if (segDist(o.x, o.y, p.x, p.y, e.x, e.y) <= r) {
      extra++;
      continue;
    }
    for (const g of group) if (dist(o.x, o.y, g.x, g.y) <= r) {
      extra++;
      break;
    }
  }
  return { group: group.size, extra };
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const l2 = vx * vx + vy * vy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2));
  return dist(px, py, ax + t * vx, ay + t * vy);
}

export function safestPull(s: BattleState, advanceTo?: { x: number; y: number }, huntStationary = false, p: U = playerOf(s)): U | undefined {
  let best: U | undefined;
  let key: [number, number, number] | undefined;
  let pool = sleepingOf(s);
  if (advanceTo && !huntStationary) {
    // 不會動的世界精英（荊棘母樹，speed 0）追不上來：不是目的地本身就不去拉（D-111）
    // 巡邏的世界精英（荊棘巡獵者，D-117）也不特地去拉：真人會等牠走開；碰上了照打
    pool = pool.filter((e) => ((ENEMIES[e.defId]?.speed ?? 1) > 0 && !e.patrol) || dist(e.x, e.y, advanceTo.x, advanceTo.y) <= 3 * UNIT);
  }
  if (advanceTo) {
    const ahead = pool.filter((e) => dist(e.x, e.y, advanceTo.x, advanceTo.y) <= dist(p.x, p.y, advanceTo.x, advanceTo.y) + 2 * UNIT);
    if (ahead.length) pool = ahead;
  }
  for (const e of pool) {
    const r = pullRisk(s, e, p);
    const k: [number, number, number] = [r.extra, r.group, dist(e.x, e.y, p.x, p.y)];
    if (!key || k[0] < key[0] || (k[0] === key[0] && (k[1] < key[1] || (k[1] === key[1] && k[2] < key[2])))) {
      best = e;
      key = k;
    }
  }
  return best;
}

/** 缺 MP（不夠放大招）或 HP 低於 80% 時，4 格內最近、已經可以撿的星光碎片 */
function shardNear(s: BattleState, p: U): { x: number; y: number } | undefined {
  const vs = STAGES[s.stageId]?.vents;
  const ultMp = skillDef(s, 'blade_storm', p)?.mp ?? 0;
  if (!vs || (p.mp >= ultMp && p.hp * 100 >= p.maxHp * 80)) return undefined;
  let best: { x: number; y: number } | undefined;
  let bd = 4 * UNIT;
  for (const sh of s.shards ?? []) {
    const v = vs[sh.idx];
    if (!v?.shard || sh.until <= s.tick + 2 || sh.until - v.shard.ticks >= s.tick) continue;
    const d0 = dist(p.x, p.y, v.x, v.y);
    if (d0 < bd) {
      bd = d0;
      best = { x: v.x, y: v.y };
    }
  }
  return best;
}

/**
 * 基礎玩家 Bot：自動追擊＋依情況放技能；看到預告（過了反應時間）就閃避或格擋。
 * 閃避方向：離開預告原點（直線攻擊改往側面）。
 */
export class PlayerBot implements BattleController {
  readonly name: string;
  /** pid：操作哪個玩家（Q6 多人；預設主角） */
  constructor(
    private prof: BotSkill,
    name: string,
    private readonly pid = 0,
  ) {
    this.name = name;
  }
  decide(s: BattleState): BattleCommand[] {
    const out = this.think(s);
    return this.pid ? out.map((c) => ({ ...c, pid: this.pid })) : out;
  }
  private think(s: BattleState): BattleCommand[] {
    const p = playerOf(s, this.pid);
    const ctl = ctlOf(s, p);
    const out: BattleCommand[] = [];
    // 燼火祝福（P2）：有三選一在等就選第一張（只有開了祝福的場次才會有）
    if (!this.pid && s.bless?.offer) out.push({ type: 'bless', pick: 0 });
    const ready = (id: string) => (p.ready[id] ?? 0) <= s.tick + 1;
    const busy = !!p.action && p.action.kind !== 'attack';
    // 地圖怪：沒有戰鬥中的怪時，休息到 restUntilPct 再點下一隻待機的怪（D-073）
    const es0 = s.units.filter((e) => e.side === 'enemy' && !e.dead);
    const sleeping = (e: (typeof es0)[number]) => e.mode === 'idle' || e.mode === 'dormant';
    const fires = STAGES[s.stageId]?.campfires ?? [];
    if (fires.length && this.prof.campfireBelowPotions !== undefined && ctl.potions < this.prof.campfireBelowPotions && !es0.some((e) => e.mode === 'combat')) {
      let c = fires[0]!;
      for (const f of fires) if (dist(f.x, f.y, p.x, p.y) < dist(c.x, c.y, p.x, p.y)) c = f;
      if (dist(c.x, c.y, p.x, p.y) <= CAMPFIRE_RULES.restUnits * UNIT - 10) return [{ type: 'rest' }];
      if (!ctl.moveGoal || ctl.moveGoal.x !== c.x || ctl.moveGoal.y !== c.y + UNIT) return [{ type: 'moveTo', x: c.x, y: c.y + UNIT }];
      return [];
    }
    if (es0.length && !es0.some((e) => e.mode === 'combat') && es0.some(sleeping)) {
      const want = this.prof.restUntilPct ?? 0;
      const tgt = s.units.find((e) => e.id === p.targetId);
      if (p.hp * 100 >= p.maxHp * want && (!tgt || tgt.dead || !sleeping(tgt))) {
        const best = this.prof.safePull ? safestPull(s, this.prof.advanceTo, this.prof.huntStationary, p) : nearestSleeping(s, p);
        if (best) return [{ type: 'target', id: best.id }];
      }
      if (p.hp * 100 < p.maxHp * want) {
        // 第 30 輪：脫戰不會回血——附近（8 格內）有營火就去休息，不要原地等（以前會永遠站著）
        let c = fires[0];
        for (const f of fires) if (c && dist(f.x, f.y, p.x, p.y) < dist(c.x, c.y, p.x, p.y)) c = f;
        if (c && dist(c.x, c.y, p.x, p.y) < 8 * UNIT) {
          if (dist(c.x, c.y, p.x, p.y) <= CAMPFIRE_RULES.restUnits * UNIT - 10) return [{ type: 'rest' }];
          if (!ctl.moveGoal || ctl.moveGoal.x !== c.x || ctl.moveGoal.y !== c.y + UNIT) return [{ type: 'moveTo', x: c.x, y: c.y + UNIT }];
          return [];
        }
        return [{ type: 'stop' }];
      }
    }
    // 0. 藥水（瞬間、不打斷動作）
    if (this.prof.potionAtPct !== undefined && ctl.potions > 0 && ready('potion') && p.hp * 100 < p.maxHp * this.prof.potionAtPct) out.push({ type: 'potion' });
    // 1. 迴避
    if (this.prof.reactTicks !== undefined) {
      const seen = threats(s, p).filter((t) => s.tick + 1 - t.startTick >= this.prof.reactTicks!);
      const t = seen.sort((a, b) => a.hitTick - b.hitTick)[0];
      if (t) {
        const left = t.hitTick - (s.tick + 1);
        // D-345：第 4 欄是「護盾＋打一下」，不看時機也不分可不可格擋——快被打到就先墊護盾（閃避好了的不可格擋招還是用閃的）
        const parryOk = this.prof.parries && (t.blockable || !ready('dodge')) && ready('parry') && !busy && left <= 6 && left >= 0;
        if (parryOk) return [{ type: 'skill', id: 'parry' }];
        let dx = p.x - t.ox;
        let dy = p.y - t.oy;
        if (t.shape.type === 'line' || t.shape.type === 'sector') {
          // 往預告方向的側面離開
          const sx = -t.dirY;
          const sy = t.dirX;
          const side = (p.x - t.ox) * sx + (p.y - t.oy) * sy >= 0 ? 1 : -1;
          dx = sx * side;
          dy = sy * side;
        } else if (t.shape.type === 'ring') {
          // 環形震波：貼近中心比較安全
          dx = t.ox - p.x;
          dy = t.oy - p.y;
        }
        // 閃避的無敵是第 1～6 tick：等到快打到才按（衝鋒要等它真的衝過來）
        const charge = t.attackId.includes('charge');
        if (ready('dodge') && left <= (charge ? 2 : 4)) return [{ type: 'dodge', dx, dy }];
        if (ready('dodge') && !charge) return out;
        // 閃避還在冷卻：用走的離開（技能施放中走不動就算了）
        if (!busy) return [{ type: 'move', dx, dy }];
      }
    }
    if (busy) return out;
    // 1.5 星光碎片（第 42 輪，D-170）：缺 MP 或 HP 時，4 格內的碎片走過去撿（只有會看預告的 Bot；預告閃避優先）
    if (this.prof.reactTicks !== undefined && s.shards?.length) {
      const sh = shardNear(s, p);
      if (sh) return [...out, { type: 'move', dx: sh.x - p.x, dy: sh.y - p.y }];
    }
    // 1.6 遠征寶箱（R4）：金幣夠、6 格內有寶箱就走過去開（真人看到金色價錢牌也會去）
    if (!this.pid && s.run?.chests?.length && (s.run.coins ?? 0) >= chestCost(s.run.opened ?? 0)) {
      const c = s.run.chests.slice().sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0]!;
      if (dist(p.x, p.y, c.x, c.y) < 6 * UNIT) return [...out, { type: 'move', dx: c.x - p.x, dy: c.y - p.y }];
    }
    // 2. 技能
    const es = s.others?.length ? foesOf(s, p) : enemiesOf(s);
    if (es.length === 0) return out;
    // 環形的範圍技（長弓環形箭雨，D-149）：太貼身的打不到，只算落在環上的
    const ws = skillDef(s, 'whirlwind', p)!.hits[0]?.shape;
    const rIn = ws?.type === 'ring' ? ws.rIn : 0;
    const near = es.filter((e) => { const d0 = dist(p.x, p.y, e.x, e.y); return d0 <= (skillDef(s, 'whirlwind', p)!.useRange ?? 0) + e.r && d0 + e.r >= rIn; });
    const tgt = es.find((e) => e.id === p.targetId) ?? es.slice().sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0]!;
    const d = dist(p.x, p.y, tgt.x, tgt.y);
    const ult = skillDef(s, 'blade_storm', p)!;
    const ultNear = es.filter((e) => dist(p.x, p.y, e.x, e.y) <= (ult.useRange ?? 0) + e.r);
    const bossNear = ultNear.some((e) => e.maxHp >= 2000);
    if (this.prof.ult && ready('blade_storm') && p.mp >= (ult.mp ?? 0) && (ultNear.length >= 3 || bossNear)) {
      // 直線大招（破空斬月，D-121）：施放時面向「目前目標」，先把目標換成 Boss 再放（第 26 輪；圓形大招不受影響）
      const boss = ultNear.find((e) => e.maxHp >= 2000);
      if (boss && boss.id !== p.targetId && ult.hits[0]?.shape.type === 'line') out.push({ type: 'target', id: boss.id });
      out.push({ type: 'skill', id: 'blade_storm' });
    }
    else if (near.length >= 2 && ready('whirlwind')) out.push({ type: 'skill', id: 'whirlwind' });
    else if (d <= (skillDef(s, 'heavy_slash', p)!.useRange ?? 0) + tgt.r && ready('heavy_slash')) out.push({ type: 'skill', id: 'heavy_slash' });
    else if (ready('charge') && (backLeap(s, p) || !skillDef(s, 'charge', p)!.dash ? d <= (skillDef(s, 'charge', p)!.useRange ?? 0) + tgt.r : d > 250 && d <= (skillDef(s, 'charge', p)!.useRange ?? 0))) out.push({ type: 'skill', id: 'charge' }); // D-346：第 3 欄不位移了＝射程內就放
    else if (near.length >= 1 && ready('whirlwind') && es.length === 1) out.push({ type: 'skill', id: 'whirlwind' });
    // 第 161 輪：第 4 欄（護盾＋打一下，D-345）沒別招可放時也當輸出技用（PvE；真人開自動就是這樣）——遠程站在射程邊緣時只有它和穿雲箭打得到
    else if (!s.pvp && this.prof.parries && ready('parry') && d <= (skillDef(s, 'parry', p)!.useRange ?? 0) + tgt.r) out.push({ type: 'skill', id: 'parry' });
    // 3. PvP 遠程拉開距離（第 144 輪，邊退邊射）：沒放技能、普攻還在冷卻、對手太近 → 往遠離對手的方向走；
    //    普攻好了就站住讓自動普攻出手（手動移動在出手前會蓋掉普攻，命中後才可以取消後搖）。PvE 不走這段。
    // D-346：第 3 欄不再往後跳——遠程在 PvE 也改用走的拉開（真人就是這樣玩）；只有會看預告的 Bot 才走
    if ((s.pvp || (this.prof.reactTicks !== undefined && !skillDef(s, 'charge', p)!.dash)) && !out.some((c) => c.type === 'skill')) {
      const kd = kiteDir(s, p, tgt);
      if (kd) out.push({ type: 'move', dx: kd[0], dy: kd[1] });
    }
    return out;
  }
}

/** 八個方向（整數，避免三角函式；長度約 1000） */
const DIRS8: readonly (readonly [number, number])[] = [
  [1000, 0], [707, 707], [0, 1000], [-707, 707], [-1000, 0], [-707, -707], [0, -1000], [707, -707],
];

/**
 * 遠程在 PvP 的走位：對手在「射程的一半」以內且普攻還沒好 → 回傳要走的方向（undefined＝不用走）。
 * 從八個方向挑：走 1.5 格後離對手最遠、不撞石頭、不貼牆（牆邊 1 格內扣分，避免被逼進角落）。
 */
function kiteDir(s: BattleState, p: U, t: U): readonly [number, number] | undefined {
  const pd = playerDef(s, p);
  if (pd.attackRange < 3 * UNIT) return undefined; // 近戰不拉
  const reach = pd.attackRange + p.r + t.r;
  const d = dist(p.x, p.y, t.x, t.y);
  if (d > reach * 0.6) return undefined;
  const a = p.action;
  const attacking = a && a.kind === 'attack' && s.tick - a.start <= pd.attackWindupTicks;
  if (attacking) return undefined; // 箭還沒射出去
  if (p.nextAttackTick <= s.tick + 1 && d <= reach) return undefined; // 普攻好了：站住射
  const look = Math.round(1.5 * UNIT);
  const { w, h, solid } = s.arena;
  let best: readonly [number, number] | undefined;
  let bestScore = -Infinity;
  for (const v of DIRS8) {
    const nx = p.x + Math.round((v[0] * look) / 1000);
    const ny = p.y + Math.round((v[1] * look) / 1000);
    if (nx < p.r || ny < p.r || nx > w - p.r || ny > h - p.r) continue;
    if (solid && isSolidAt(solid, nx, ny)) continue;
    const wall = Math.min(nx, ny, w - nx, h - ny);
    const score = dist(nx, ny, t.x, t.y) - (wall < UNIT ? (UNIT - wall) * 3 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = v;
    }
  }
  return best;
}

export interface BattleResult {
  victory: boolean;
  outcome: BattleState['outcome'];
  durationTicks: number;
  totalDamage: number;
  damageTaken: number;
  deaths: number;
  kills: number;
  dodges: number;
  dodgedHits: number;
  blocks: number;
  casts: Record<string, number>;
  /** 玩家造成傷害的來源（普攻／技能／反擊／持續傷害），design/20 C3 目標：普攻 35～45%、技能 45～55% */
  damageBy: { normal: number; skill: number; counter: number; dot: number };
  potionsUsed: number;
  hpLeftPct: number;
  stateHash: string;
}

/** 從事件流算出結果（MetricsCollector 的單場版本） */
/** 長弓的「後躍射擊」（D-147）是往後跳：敵人貼近時才用，跟劍士的衝鋒相反 */
function backLeap(s: BattleState, p?: U): boolean {
  return (skillDef(s, 'charge', p)?.dash?.distance ?? 0) < 0;
}

export function summarize(s: BattleState): BattleResult {
  const p = playerOf(s);
  let totalDamage = 0;
  let damageTaken = 0;
  let kills = 0;
  let dodges = 0;
  let dodgedHits = 0;
  let blocks = 0;
  const casts: Record<string, number> = {};
  const damageBy = { normal: 0, skill: 0, counter: 0, dot: 0 };
  let potionsUsed = 0;
  for (const e of s.events) {
    if (e.type === 'damage') {
      if (e.src === p.id) {
        totalDamage += e.amount;
        if (e.origin !== 'enemy') damageBy[e.origin] += e.amount;
      }
      if (e.dst === p.id) damageTaken += e.amount;
    } else if (e.type === 'death' && e.id !== p.id) kills++;
    else if (e.type === 'dodge') dodges++;
    else if (e.type === 'dodged') dodgedHits++;
    else if (e.type === 'block') blocks++;
    else if (e.type === 'potion') potionsUsed++;
    else if (e.type === 'cast') casts[e.skill] = (casts[e.skill] ?? 0) + 1;
  }
  return {
    victory: s.outcome === 'victory', outcome: s.outcome, durationTicks: s.tick, totalDamage, damageTaken,
    deaths: p.dead ? 1 : 0, kills, dodges, dodgedHits, blocks, casts, damageBy, potionsUsed, hpLeftPct: Math.round((p.hp / p.maxHp) * 100), stateHash: stateHash(s),
  };
}

/** 跑完一場（無畫面） */
export function simulateBattle(setup: BattleSetup, controller: BattleController): BattleResult {
  const s = createBattle(setup);
  while (s.outcome === 'running') step(s, controller.decide(s));
  return summarize(s);
}

export interface BatchStats {
  runs: number;
  winRate: number;
  durationSec: { p50: number; p90: number; p99: number };
  avgDps: number;
  avgDamageTaken: number;
  avgHpLeftPct: number;
  avgDodges: number;
  avgBlocks: number;
  avgPotions: number;
  /** 傷害來源占比（%，所有場次加總後計算） */
  damageShare: { normal: number; skill: number; counter: number; dot: number };
}

const pct = (sorted: number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;

function share(rs: BattleResult[]): BatchStats['damageShare'] {
  const t = { normal: 0, skill: 0, counter: 0, dot: 0 };
  for (const r of rs) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += r.damageBy[k];
  const sum = t.normal + t.skill + t.counter + t.dot || 1;
  const q = (n: number) => Math.round((n / sum) * 1000) / 10;
  return { normal: q(t.normal), skill: q(t.skill), counter: q(t.counter), dot: q(t.dot) };
}

/** 批量模擬（MetricsCollector）：種子 seed0..seed0+runs-1 */
export function batch(stageId: string, makeController: () => BattleController, runs: number, seed0 = 1, bonus?: BattleSetup['bonus']): BatchStats {
  const rs: BattleResult[] = [];
  for (let i = 0; i < runs; i++) rs.push(simulateBattle({ stageId, seed: seed0 + i, bonus }, makeController()));
  const dur = rs.map((r) => r.durationTicks / 30).sort((a, b) => a - b);
  const avg = (f: (r: BattleResult) => number) => Math.round((rs.reduce((n, r) => n + f(r), 0) / rs.length) * 10) / 10;
  return {
    runs,
    winRate: Math.round((rs.filter((r) => r.victory).length / runs) * 1000) / 10,
    durationSec: { p50: Math.round(pct(dur, 0.5) * 10) / 10, p90: Math.round(pct(dur, 0.9) * 10) / 10, p99: Math.round(pct(dur, 0.99) * 10) / 10 },
    avgDps: avg((r) => r.totalDamage / (r.durationTicks / 30)),
    avgDamageTaken: avg((r) => r.damageTaken),
    avgHpLeftPct: avg((r) => r.hpLeftPct),
    avgDodges: avg((r) => r.dodges),
    avgBlocks: avg((r) => r.blocks),
    avgPotions: avg((r) => r.potionsUsed),
    damageShare: share(rs),
  };
}
