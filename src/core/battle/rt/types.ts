// 即時戰鬥核心的型別（design/19 §2、D-063 P1）。純 TS、不依賴 Phaser。
// 座標一律是整數：1 遊戲單位 = 100（design/19 §2.1）；時間一律是 tick（30 ticks/秒）。

import type { Rarity } from './gear';
export const TICKS_PER_SEC = 30;
export const UNIT = 100;
/** 秒 → tick（四捨五入） */
export const sec = (s: number): number => Math.round(s * TICKS_PER_SEC);
/** 遊戲單位 → 整數座標 */
export const u = (n: number): number => Math.round(n * UNIT);

/** 判定形狀（以施放者位置為原點、施放方向為前方；尺寸是整數座標） */
export type Shape =
  | { type: 'circle'; r: number }
  | { type: 'sector'; r: number; deg: number }
  | { type: 'line'; len: number; width: number }
  | { type: 'ring'; rIn: number; rOut: number };

/**
 * 裝備帶來的技能修正（D-094、D-098）。引擎會夾上限：冷卻 −40%、範圍 +50%、格擋窗口 +6 ticks、衝刺距離 +50%。
 * areaPct：命中範圍（圓／扇形半徑、直線長度、環外徑）；blockTicks：格擋有效窗口；distPct：位移技能距離。
 */
export interface SkillMod {
  cdPct?: number;
  dmgPct?: number;
  areaPct?: number;
  blockTicks?: number;
  distPct?: number;
}

/** 精英詞綴（D-113）：迅捷＝移動 +35%、堅韌＝HP +70%、狂暴＝招式冷卻 −30%；帶詞綴的精英掉落物品等級 +1 */
export type EliteAffix = 'swift' | 'tough' | 'frenzy';
export const ELITE_AFFIXES: Record<EliteAffix, { name: string; speedPct?: number; hpPct?: number; cdPct?: number }> = {
  swift: { name: '迅捷', speedPct: 35 },
  tough: { name: '堅韌', hpPct: 70 },
  frenzy: { name: '狂暴', cdPct: 30 },
};
export const ELITE_AFFIX_IDS: readonly EliteAffix[] = ['swift', 'tough', 'frenzy'];

/** 攻守一體招（D-345）：技能修正的 blockTicks 每點＝護盾量 +5% */
export const GUARD_PCT_PER_POINT = 5;
export const SKILL_MOD_CAPS = { cdPct: 40, areaPct: 50, blockTicks: 6, distPct: 50 } as const;

/**
 * 遠征的刷怪節奏（R2，D-421；Jacky 12/3「怪自己出現在身邊、一場 5～7 分鐘、快結束出 Boss、Boss 最多打 2 分鐘」）。
 * 每 waveTicks 在主角四周 ringUnits 外冒一群（數量隨分鐘變多）；每 eliteTicks 一隻精英；一般怪每分鐘 +hpPctPerMin% HP；
 * bossAtTicks 叫出關卡的固定 Boss（enemies[bossIdx]），bossLimitTicks 內沒打倒就逃走（這一趟結束、戰利品照拿）。
 * roster[i]＝第 i 分鐘起會出現的怪（用最後一列補）。
 */
export interface SurvivorRule {
  waveTicks: number;
  /** 第 0 分鐘一群幾隻、每分鐘多幾隻 */
  waveCount: [number, number];
  maxAlive: number;
  ringUnits: number;
  roster: readonly (readonly string[])[];
  eliteTicks: number;
  eliteId: string;
  hpPctPerMin: number;
  bossAtTicks: number;
  bossLimitTicks: number;
  bossIdx: number;
  /** 普通怪每幾隻才掉一次戰利品與永久經驗（一趟會打倒兩三百隻；精英、Boss 每隻都掉） */
  dropEvery: number;
  /** 怪群收攏（R4，D-434）：first 起每 every 一次，在主角四周 ringUnits 外圍一整圈 count 隻、一起往內衝（Boss 登場後不再來） */
  horde?: { firstTicks: number; everyTicks: number; count: number; ringUnits: number };
}
export interface RunState {
  level: number;
  xp: number;
  /** 打倒的普通怪數（dropEvery 用） */
  dropN?: number;
  pending: number;
  nextWave: number;
  nextElite: number;
  bossId?: number;
  bossUntil?: number;
  result?: 'clear' | 'escaped';
  /** 局內金幣（R4，D-433；只用來開寶箱，不帶出關卡） */
  coins?: number;
  /** 打開過幾個寶箱（下一個的價錢 chestCost(opened)） */
  opened?: number;
  /** 地上還沒打開的寶箱（精英掉的） */
  chests?: { id: number; x: number; y: number }[];
  /** 寶箱流水號 */
  chestN?: number;
  /** 還沒選的寶箱三選一數；giftOffer＝現在檯面上那一手是寶箱的 */
  gift?: number;
  giftOffer?: true;
  /** 下一次怪群收攏的 tick（survivor.horde） */
  nextHorde?: number;
  /** 出發前選的難度（R4；全 0 就不放） */
  diff?: { count: number; hp: number; dmg: number };
}

export type StatusId = 'break' | 'slow' | 'stun' | 'atkUp' | 'burn' | 'poison' | 'freeze' | 'weak' | 'shield';

/** 狀態規則（design/19 §2.10）：疊層上限；持續傷害每 30 ticks 結算一次 */
export const STATUS_RULES: Record<StatusId, { maxStacks: number; dot?: boolean }> = {
  break: { maxStacks: 1 }, slow: { maxStacks: 1 }, stun: { maxStacks: 1 }, atkUp: { maxStacks: 1 },
  burn: { maxStacks: 3, dot: true }, poison: { maxStacks: 5, dot: true },
  freeze: { maxStacks: 1 }, weak: { maxStacks: 1 }, shield: { maxStacks: 1 },
};

export interface StatusApply {
  id: StatusId;
  ticks: number;
  /** 持續傷害：每秒每層的傷害（施放者攻擊力 %）；護盾：吸收量（施放者攻擊力 %） */
  powerPct?: number;
}

/** 技能的一次命中（相對施放開始的 tick） */
export interface SkillHit {
  atTick: number;
  shape: Shape;
  /** 倍率（%） */
  mult: number;
  status?: StatusApply;
  /** 同一次施放中，同一個敵人最多被這一段打一次（衝鋒用） */
  oncePerTarget?: boolean;
  /** 判定中心往施放方向前移（整數座標；法杖隕星術，D-155）。沒有＝以施放者為中心 */
  ahead?: number;
}

/**
 * 技能定義（資料驅動；引擎不寫 switch(skillId)）。
 * 冷卻從施放開始計（design/20 A1）；同時只能一個主動技能；閃避可取消（不退冷卻）。
 */
export interface SkillDefinition {
  id: string;
  name: string;
  cooldownTicks: number;
  castTicks: number;
  /** 施放期間可移動的速度比例（0 ＝ 定在原地；旋風斬 0.7） */
  moveFactor: number;
  hits: SkillHit[];
  /** 位移：在 [fromTick, fromTick+ticks) 之間沿施放方向前進 distance（不穿牆） */
  dash?: { fromTick: number; ticks: number; distance: number };
  /** 蓄力瞄準（第 26 輪）：施放後前 aimTicks 內每 tick 轉向目前目標（之後鎖定方向）；直線大招用 */
  aimTicks?: number;
  /** 格擋：施放後 [0, windowTicks] 內被「可格擋」攻擊命中 → 傷害 −reducePct% 並立即打出 counter */
  block?: { windowTicks: number; reducePct: number; counter: SkillHit };
  /**
   * 攻守一體（D-345）：施放的瞬間給自己一層護盾（最大 HP 的 hpPct%，持續 ticks）。沒有時機窗口——放了就有。
   * 技能修正的 blockTicks（技能點、舊裝備上的「格擋窗口」）在這種招上改成「護盾量 +5%／點」。
   */
  guard?: { hpPct: number; ticks: number };
  /** 大招才耗 MP（D-063） */
  mp?: number;
  /** 自動施放（AUTO）時的用途提示 */
  role: 'single' | 'aoe' | 'gap' | 'block' | 'guard' | 'ult';
  /** 施放前要多近（整數座標；沒有＝不限） */
  useRange?: number;
}

/** 敵人的範圍攻擊（預告出現時位置與方向即固定；design/19 §2.6） */
export interface AreaAttack {
  id: string;
  shape: Shape;
  warningTicks: number;
  /** 命中後收招的 tick 數 */
  recoverTicks: number;
  /** 倍率（%） */
  damageMultiplier: number;
  cooldownTicks: number;
  /** 目標在這個距離內才會出這招 */
  triggerRange: number;
  /** 可被格擋反擊擋下（地面火焰、環形震波不行） */
  blockable: boolean;
  /** 衝鋒：預告後沿直線衝 len，期間碰到就算命中；撞牆暈眩 */
  charge?: { ticks: number; wallStunTicks: number };
  status?: StatusApply;
  /** 只有第二階段才用 */
  phase2Only?: boolean;
  /** 權重（同時可用時挑選）；0 ＝ 只當 followUp 接招用 */
  weight: number;
  /** 只有暴怒版 Boss 會用（D-105） */
  furyOnly?: boolean;
  /** 暴怒版：這招結束（沒撞牆）後立刻接這招，重新朝玩家瞄準（D-105） */
  followUp?: string;
  /** followUp 不限暴怒版（精英詞綴招式「狂亂連咬」用，D-118） */
  followAlways?: boolean;
  /** 招式名（出招時畫面飄字；精英詞綴招式用，D-118） */
  label?: string;
  /** 霧中瞬移：預告開始前先閃到玩家背後 behind 距離處，再朝玩家出招（D-105） */
  blink?: { behind: number };
  /** 召喚墜星（第 31 輪，星骸守望者）：預告畫在玩家腳下（出招當下的位置），不是怪自己身上 */
  atTarget?: boolean;
  /** 命中時也打到範圍內追著你的一般怪（扣最大 HP 的這個 %，不打 Boss）——把召喚來的狼引到落點底下 */
  hitsEnemiesPct?: number;
}

export interface EnemyDefinition {
  id: string;
  name: string;
  hp: number;
  atk: number;
  def: number;
  /** 移動速度（遊戲單位/秒） */
  speed: number;
  radius: number;
  attacks: AreaAttack[];
  /** 掉落（只在開 loot 的關卡生效）：金幣範圍＋各種東西的機率（%）與數量 */
  drops?: { gold: [number, number]; items?: { id: LootId; chance: number; count?: [number, number] }[] };
  boss?: {
    /** HP 比例 ≤ 此值進入第二階段（%） */
    phase2AtPct: number;
    /** 第二階段攻擊冷卻倍率（攻速 +15% → 0.87） */
    phase2CooldownPct: number;
    summon?: { enemyId: string; count: number; everyTicks: number };
  };
  /** 受擊硬直（小怪 0.1～0.2s；Boss 0） */
  hitstunTicks: number;
}

export interface PlayerDefinition {
  id: string;
  hp: number;
  atk: number;
  def: number;
  speed: number;
  radius: number;
  attackIntervalTicks: number;
  attackRange: number;
  attackWindupTicks: number;
  attackRecoverTicks: number;
  critRate: number;
  critDmg: number;
  /** MP 上限（D-065 ②：100） */
  mp: number;
  /** 開場 MP（之後接地圖時改成延續上一場） */
  mpStart: number;
  /** MP 回復（D-065 ②）：每次造成直接傷害／受到傷害／格擋成功 */
  mpGain: { deal: number; hurt: number; block: number; /** 閃過敵人的攻擊（D-365；每次翻滾一次、競技場不給） */ dodge: number };
  /** HP 藥水（design/20 B：30% 最大 HP、冷卻 15 秒、攜帶 20、獨立按鍵；瞬間生效、不打斷動作） */
  potion: { healPct: number; cooldownTicks: number; carry: number };
  skills: string[];
  dodge: { distance: number; ticks: number; invulnFrom: number; invulnTo: number; cooldownTicks: number };
}

export interface Status {
  id: StatusId;
  until: number;
  stacks: number;
  /** 持續傷害：每層每秒的傷害；護盾：剩餘吸收量 */
  value: number;
  srcId: number;
  /** 下一次持續傷害結算的 tick */
  next: number;
}

export type ActionKind = 'attack' | 'skill' | 'dodge' | 'enemyAttack' | 'charge';

export interface Action {
  kind: ActionKind;
  id: string;
  start: number;
  end: number;
  /** 施放方向（單位向量 ×1000 的整數） */
  dirX: number;
  dirY: number;
  /** 預告固定的原點 */
  ox: number;
  oy: number;
  /** 衝鋒／技能內已命中過的對象 */
  hitIds?: number[];
  /** 這次翻滾已經給過「閃過攻擊」的回報（D-365） */
  paid?: boolean;
  /** 格擋已觸發 */
  blocked?: boolean;
  targetId?: number;
}

export interface Unit {
  /** 疊放中的技能（D-348）：已經有一招在放時再放的招排在這裡，各自照自己的時間打完，互不打斷（只有玩家用） */
  casts?: Action[];
  id: number;
  side: 'player' | 'enemy';
  /** 隊伍（Q6）：同隊不互打。沒有＝照 side（玩家 0、敵人 1）；PvP 時兩個玩家不同隊 */
  team?: number;
  /** 玩家編號（Q6）：沒有＝0（單人的主角）；其他玩家的控制狀態在 BattleState.others[pid − 1] */
  pid?: number;
  /** PvP 控制遞減的紀錄（pvp.ts 的 CcMemo） */
  ccMemo?: { n: number; last: number };
  defId: string;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  speedPerTick: number;
  dead: boolean;
  facingX: number;
  facingY: number;
  action: Action | null;
  statuses: Status[];
  /** 技能 id → 可再施放的 tick */
  ready: Record<string, number>;
  nextAttackTick: number;
  invulnUntil: number;
  hitstunUntil: number;
  hitstunImmuneUntil: number;
  targetId: number | null;
  phase: 1 | 2;
  nextSummonTick: number;
  mp: number;
  /** 地圖怪（D-072）；undefined＝一般戰鬥行為 */
  /** dormant＝離玩家太遠的待機怪，整個不跑 AI、不參與分離（design/20 B1） */
  mode?: 'dormant' | 'idle' | 'combat' | 'returning';
  /** Boss 召喚出來的（召喚者 id）；Boss 重置時一起消失 */
  /** 遠征中沒有戰利品的那一隻（每 dropEvery 隻普通怪才掉一次；畫面層不送 loot.claim） */
  noLoot?: true;
  summonedBy?: number;
  /** 由哪個重生點生出來的（SpawnGroup，design/20 B1） */
  groupId?: string;
  /** 固定敵人在 StageDefinition.enemies 的索引（Boss 再挑戰重生用） */
  fixedIdx?: number;
  /** 暴怒版 Boss（bossZone.fury，D-099） */
  fury?: boolean;
  /** 精英詞綴（D-113） */
  affix?: EliteAffix;
  /** 進入戰鬥的 tick（同時追擊上限的排隊順序：先醒的先打） */
  aggroTick?: number;
  tier?: AggroTier;
  /** 仇恨半徑（單位）另外指定，蓋過 AGGRO_RULES[tier].aggro（例：不會動的荊棘母樹縮小，避免路過就被拉住） */
  aggroUnits?: number;
  /** 巡邏路徑（D-117）：待機時沿著這些點來回走（家跟著移動）；undefined＝原地待機 */
  patrol?: readonly { x: number; y: number }[];
  patrolIdx?: number;
  homeX?: number;
  homeY?: number;
  /** 最後一次「在仇恨範圍內或有交手」的 tick */
  engagedTick?: number;
  /** Boss：玩家踏出巢穴圈的那個 tick（回到圈內就清掉）；超過 LAIR_GRACE_TICKS 才脫戰 */
  lairOutTick?: number;
}

export type AggroTier = 'normal' | 'elite' | 'boss';
/** design/20 B1：仇恨半徑、最大追擊（距原位，單位）、脫戰等待（秒） */
export const AGGRO_RULES: Record<AggroTier, { aggro: number; chase: number; waitSec: number }> = {
  normal: { aggro: 5, chase: 12, waitSec: 3 },
  elite: { aggro: 7, chase: 16, waitSec: 5 },
  boss: { aggro: 10, chase: 40, waitSec: 8 },
};
/** 這隻怪的仇恨半徑（單位）：aggroUnits 優先，否則看 tier */
export const aggroUnitsOf = (u: { tier?: AggroTier; aggroUnits?: number }): number => u.aggroUnits ?? AGGRO_RULES[u.tier ?? 'normal'].aggro;

/**
 * 地圖怪的效能與公平上限（design/20 B1）：
 * - 同時追擊玩家最多 8 隻，多出來的在外圈等（先醒的先打），有空位才補上。
 * - 離玩家超過 24 單位（約可視範圍高度 12 單位的 2 倍）的待機怪進入沉睡，完全不跑 AI。
 */
export const MAP_AI_LIMITS = { maxChasers: 8, dormantUnits: 24, queueHoldUnits: 6, dormantCheckEvery: 10 } as const;

export interface StageHazard {
  x: number;
  y: number;
  r: number;
  pct: number;
  nightR?: number;
  nightOnly?: boolean;
}

/** 噴發口（第三張地圖，D-125）：每 everyTicks 噴發一次、噴發前 warnTicks 地上預告；圈內的玩家受 maxHp × pct% 傷害（閃避無敵可躲），
 *  追著你的一般怪也會被燒（maxHp × pct%，算玩家擊殺）、Boss 與待機的怪不受影響。時間只看 tick，不存狀態。 */
export interface StageVent {
  x: number;
  y: number;
  r: number;
  everyTicks: number;
  warnTicks: number;
  offsetTicks?: number;
  pct: number;
  /** 深夜時的週期（更頻繁） */
  nightEveryTicks?: number;
  /** 星光碎片（D-141，星隕高原）：落地後留在落點 ticks 這麼久，玩家走上去撿到回 mp、回 healPct% HP */
  shard?: { ticks: number; mp: number; healPct: number };
}

export interface Telegraph {
  ownerId: number;
  attackId: string;
  shape: Shape;
  ox: number;
  oy: number;
  dirX: number;
  dirY: number;
  /** 命中的 tick */
  hitTick: number;
  startTick: number;
  blockable: boolean;
}

export type BattleEvent =
  | { tick: number; type: 'damage'; src: number; dst: number; amount: number; crit: boolean; origin: 'normal' | 'skill' | 'counter' | 'enemy' | 'dot'; skill: string; absorbed?: number }
  | { tick: number; type: 'death'; id: number }
  | { tick: number; type: 'respawn'; id: number; group: string }
  /** 暴怒版開關讓待機的 Boss 換成新單位（old＝被移除的舊單位） */
  | { tick: number; type: 'fury'; id: number; old: number; on: boolean }
  | { tick: number; type: 'hiddenElite'; id: number }
  | { tick: number; type: 'riot'; count: number; elite: boolean; x: number; y: number }
  /** 本局等級（R2，D-421）：升級（一次可能連升，pending＝還沒選的三選一數）／Boss 登場（倒數 until 之前沒打倒就逃走）／這一趟結束 */
  | { tick: number; type: 'runLevel'; level: number; pending: number }
  | { tick: number; type: 'runBoss'; id: number; until: number }
  | { tick: number; type: 'runEnd'; result: 'clear' | 'escaped' }
  | { tick: number; type: 'runChest'; id: number; x: number; y: number }
  | { tick: number; type: 'runChestOpen'; id: number; cost: number; x: number; y: number }
  | { tick: number; type: 'runHorde'; count: number }
  | { tick: number; type: 'chest'; chest: string; loot: Partial<Record<LootId, number>> }
  | { tick: number; type: 'rest'; id: number; campfire: string }
  | { tick: number; type: 'drop'; item: number; kind: LootId; amount: number; rarity?: Rarity; uq?: number }
  | { tick: number; type: 'pickup'; item: number; kind: LootId; amount: number; rarity?: Rarity; uq?: number }
  | { tick: number; type: 'enhance'; level: number; atk: number }
  | { tick: number; type: 'levelUp'; level: number; maxHp: number; atk: number }
  | { tick: number; type: 'ramp'; minute: number; pct: number }
  /** 單位直接移除（Boss 重置時召喚物消失） */
  | { tick: number; type: 'despawn'; id: number }
  | { tick: number; type: 'revive'; id: number; campfire: string }
  | { tick: number; type: 'telegraph'; owner: number; attack: string }
  | { tick: number; type: 'dodge'; id: number }
  | { tick: number; type: 'dodged'; id: number; attack: string; /** 這一下有給「閃過攻擊」的回報（D-365）：回了多少 MP */ mp?: number }
  | { tick: number; type: 'block'; id: number; attack: string }
  | { tick: number; type: 'guard'; id: number; skill: string; amount: number; ticks: number }
  | { tick: number; type: 'cast'; id: number; skill: string; auto?: boolean }
  | { tick: number; type: 'phase2'; id: number }
  | { tick: number; type: 'summon'; id: number; count: number }
  | { tick: number; type: 'hazard'; id: number }
  | { tick: number; type: 'vent'; idx: number; x: number; y: number; r: number }
  | { tick: number; type: 'shard'; idx: number; x: number; y: number; mp: number; heal: number }
  | { tick: number; type: 'wallStun'; id: number }
  | { tick: number; type: 'blink'; id: number; fromX: number; fromY: number }
  | { tick: number; type: 'potion'; id: number; heal: number; left: number }
  /** 地圖怪（D-072）：發現玩家進入戰鬥／脫戰返回／回到原位回滿 */
  | { tick: number; type: 'aggro'; id: number }
  | { tick: number; type: 'leash'; id: number }
  /** Boss 交戰中玩家踏出巢穴圈：開始倒數（until 之前回到圈內就沒事，否則 Boss 回家回滿） */
  | { tick: number; type: 'lairWarn'; id: number; until: number }
  | { tick: number; type: 'reset'; id: number }
  /** 蓄力中的怪被暈／凍住，這一招作廢（第 167 輪）；畫面演出用 */
  | { tick: number; type: 'interrupt'; id: number; attack: string }
  /** 自然恢復（D-073）：脫戰 5 秒後每秒回 2% */
  | { tick: number; type: 'regen'; id: number; heal: number }
  // 燼火祝福（P2，D-343）：出現三選一／選了／清空（rest＝回營火休息、down＝倒下）／效果觸發（畫面演出用）
  | { tick: number; type: 'blessOffer'; ids: string[]; dark?: true }
  /** 翻開蓋著的牌（D-383）：結果、拿到的祝福（各自另有一個 blessPick）、翻完後身上的燼痕層數 */
  | { tick: number; type: 'blessGamble'; result: 'double' | 'single' | 'cursed'; ids: string[]; curse: number }
  | { tick: number; type: 'blessPick'; id: string }
  | { tick: number; type: 'blessClear'; reason: 'rest' | 'down'; count: number }
  | { tick: number; type: 'blessProc'; id: string; x: number; y: number; r?: number };

/** 玩家（或 Bot）的輸入：一個 tick 可以送多個 */
/** 指令（pid＝哪個玩家下的；沒有＝0，單人的舊呼叫不用改） */
export type BattleCommand = BattleCommandBody & { pid?: number };
export type BattleCommandBody =
  | { type: 'move'; dx: number; dy: number }
  | { type: 'stop' }
  | { type: 'skill'; id: string }
  | { type: 'dodge'; dx: number; dy: number }
  | { type: 'target'; id: number }
  | { type: 'potion' }
  /** 點地移動（D-071）：A* 走到該點；搖桿一動或點敵人就取消 */
  | { type: 'moveTo'; x: number; y: number }
  /** 在營火旁休息（design/20 B4）：HP 全滿、補藥水、設復活點；附近有戰鬥中的怪時無效 */
  | { type: 'rest' }
  /** 燼火祝福（P2）：選第 pick 個；reroll＝重抽（有次數）；gamble＝翻蓋著的牌（D-383，這一手有才有效） */
  | { type: 'bless'; pick?: number; reroll?: boolean; gamble?: boolean };

export interface Arena {
  /** 可走範圍（整數座標，0..w、0..h），邊界即牆 */
  w: number;
  h: number;
  /**
   * 障礙物格（design/21 §3 第 1 步，可選）：每格邊長 `cell`（整數座標），`rows[y][x] === '#'` 不可通行。
   * 單位會被推出障礙物並沿邊滑動；衝鋒撞到障礙物也算撞牆。
   */
  solid?: { cell: number; rows: readonly string[] };
}

/**
 * 重生點（design/20 B1、design/21 §2）：在 (cx, cy) 半徑 spawnRadius 內維持 maxAlive 隻 enemyId；
 * 死掉後 respawnTicks 才補一隻（玩家太近時延後，不會在眼前憑空冒出來）。respawnTicks 為 0＝不重生（Boss）。
 */
export interface SpawnGroup {
  id: string;
  enemyId: string;
  cx: number;
  cy: number;
  spawnRadius: number;
  maxAlive: number;
  respawnTicks: number;
  tier?: AggroTier;
  /** 仇恨半徑（單位）另外指定，蓋過 AGGRO_RULES[tier].aggro（例：不會動的荊棘母樹縮小，避免路過就被拉住） */
  aggroUnits?: number;
  /** 區域難度：這組怪 HP／攻擊 +這麼多 %（深處比入口強；可與 rampPctPerMin 相加）。沒設＝0 */
  hpPct?: number;
  atkPct?: number;
  /** 區域獎勵：這組怪掉的金幣與粉塵數量 +這麼多 %（不多抽亂數，掉不掉照舊）。沒設＝0 */
  lootPct?: number;
  /** 只在深夜出現（StageDefinition.night，D-104） */
  nightOnly?: boolean;
  /** 巡邏路徑（D-117，像素座標）：生出來的怪待機時依序走到每個點、走完從頭開始；發現玩家照常追擊，脫戰回到離開路徑的地方再繼續 */
  patrol?: readonly { x: number; y: number }[];
}
/** 營火（design/20 B4）：怪不追進安全範圍（追進來就脫戰回家）、休息回滿、死亡在最後休息的營火復活 */
export interface Campfire {
  id: string;
  x: number;
  y: number;
}
export const CAMPFIRE_RULES = { safeUnits: 4, restUnits: 1.8, reviveInvulnTicks: 3 * 30 } as const;

/** 隱藏寶箱（design/20 C2「遊戲記憶」1）：走近 CHEST_RULES.openUnits 自動打開，內容直接入帳（需要 loot） */
export interface Chest {
  id: string;
  x: number;
  y: number;
  loot: Partial<Record<LootId, number>>;
  /** 夜光寶箱（D-108）：只在深夜打得開；畫面不存「開過」，每次進深夜都是滿的 */
  nightOnly?: boolean;
}
/** openUnits：打開距離；hintUnits：畫面開始淡淡顯示、提示「有點熟悉」的距離（核心不讀） */
export const CHEST_RULES = { openUnits: 1.3, hintUnits: 6 } as const;

/** 地面掉落（design/20 B5 的最小版本）：金幣、強化粉塵、強化結晶、HP 藥水 */
export type LootId = 'gold' | 'dust' | 'crystal' | 'potion' | 'gear' | 'card';
export interface GroundItem {
  id: number;
  kind: LootId;
  amount: number;
  x: number;
  y: number;
  /** 掉下來的 tick（0.3 秒後才能撿，看得到掉落） */
  tick: number;
  /** 裝備（kind 'gear'）：稀有度；amount＝物品等級 */
  rarity?: Rarity;
  /** 裝備：帶獨特效果的機率 %（P3-a2；來源有開才有，見 loot.ts uniqueDropPct） */
  uq?: number;
}
/** 自動撿取半徑 2.5 單位（design/20 B5）；地上放 120 秒消失 */
export const LOOT_RULES = { pickupUnits: 2.5, pickupDelayTicks: 9, expireTicks: 120 * 30 } as const;

/** 重生時玩家離重生點至少這麼遠（單位）；不夠遠就每秒再檢查一次 */
export const RESPAWN_MIN_PLAYER_UNITS = 9;

export interface StageDefinition {
  /** PvP 競技場（Q6／24 §6.1）：玩家 HP ×3、玩家互打傷害 ×0.5、控制減半＋遞減；勝負＝最後還站著的隊伍 */
  pvp?: boolean;
  /** 這張圖可以開燼火祝福（第 163 輪起四張大地圖都開；BattleSetup.bless 也要給才會開） */
  bless?: boolean;
  id: string;
  name: string;
  arena: Arena;
  player: { x: number; y: number };
  /** 固定敵人；hpPct／atkPct＝這隻 HP／攻擊 +%（地圖上的 Boss 想比試玩關耐打時用，不必改 ENEMIES） */
  enemies: { enemyId: string; x: number; y: number; tier?: AggroTier; hpPct?: number; atkPct?: number }[];
  /**
   * 地圖怪行為（D-072，design/20 B1）：敵人一開始待機，玩家進入仇恨半徑（且看得到）才進戰鬥，
   * 追太遠或太久沒交手就返回原位回滿。沒設＝舊行為（一開場全部衝過來）。
   */
  mapAi?: boolean;
  /**
   * Boss 區域（需要 mapAi，design/21 §2）：玩家離開這個圓（世界座標）Boss 就脫戰回家，
   * 回到原位時整場重置（回滿、回第一階段、召喚物消失）。倒下在營火醒來也會重置。
   * respawnTicks：Boss 被打倒後至少過這麼久、而且玩家在區域外，Boss 就回到巢穴（離開再進來可再挑戰；design/20 B2）。沒設＝不重生。
   */
  /** 深夜（D-103）：玩家選了才套用（BattleSetup.night）；重生點的怪 HP／攻擊 +%、掉落 +%、裝備物品等級 +ilvlPlus */
  night?: { hpPct: number; atkPct: number; ilvlPlus: number; lootPct: number };
  bossZone?: {
    x: number; y: number; r: number; respawnTicks?: number;
    /**
     * 暴怒版（P5 高難度，D-099）：玩家用 setBossFury 開啟後，下一次出現的 Boss 變成暴怒版。
     * HP／攻擊再 +%、招式冷卻 −cdPct%；掉落物品等級 +ilvlPlus、稀有度權重與件數換成這組。
     */
    fury?: { hpPct: number; atkPct: number; cdPct: number; ilvlPlus: number; rarity: [number, number, number]; count: number };
  };
  /** 開啟地面掉落與自動撿取（用獨立亂數，不影響戰鬥結果） */
  loot?: boolean;
  /**
   * 試玩用的「撿材料就變強」（需要 loot）：每撿 dustPerLevel 粉塵（結晶算 5 個）武器自動強化 +1，
   * 每級攻擊 +atkPctPerLevel%，最多 maxLevel。只在這一場有效，不碰主線存檔。
   */
  lootEnhance?: { dustPerLevel: number; maxLevel: number; atkPctPerLevel: number };
  /**
   * 經驗值與等級（P4，D-090）：打倒怪物得經驗（`xp[enemyId]`，重生點的 hpPct 加成也加在經驗上；召喚物不給），
   * 升級立刻生效：最大 HP、攻擊各 +每級 %（HP 同時補上增加的量）。等級與經驗由 BattleSetup 帶入、畫面層存檔。
   */
  progression?: { xp: Record<string, number>; maxLevel: number; hpPctPerLevel: number; atkPctPerLevel: number };
  /**
   * 裝備掉落（P4-2，D-091；需要 loot）：怪物 id → 機率 %（乘上掉落加成）、物品等級（重生點每 +25% HP 再 +1）、
   * 稀有度權重 [普通, 精良, 稀有]、掉幾次。撿到記在 `BattleState.gearGot`，實際數值由 `gear.ts` 用種子產生。
   */
  gearDrops?: Record<string, { chance: number; ilvl: number; rarity: [number, number, number]; count?: number; /** 這場第一次打倒時第一件保底稀有（Boss 用） */ firstRare?: boolean }>;
  /** 刷怪關的壓力曲線：每過 1 分鐘，之後重生的怪 HP 與攻擊 +這麼多 %（每分鐘發一次 ramp 事件） */
  rampPctPerMin?: number;
  /**
   * 狼群暴動（design/20 B2 地圖事件，需要 mapAi）：每隔 everyTicks（範圍內隨機）在玩家周圍約 10 單位外冒出一群醒著的怪，
   * eliteChance% 機率混一隻精英；掉落 +lootPct%；追丟了就散去（不留在地圖上）。玩家在營火或 Boss 區域內時延後。
   */
  riot?: { everyTicks: [number, number]; count: [number, number]; enemyId: string; eliteId?: string; eliteChance?: number; hpPct?: number; lootPct?: number };
  /**
   * 隱藏精英（design/20 C2-3「知道出現條件就能主動觸發」）：不倒下連續打倒 streak 隻普通怪 → 附近冒出一隻醒著的精英
   * （hpPct 加成、掉落 +lootPct%）；打倒或倒下後重新計數。玩家在營火或 Boss 區域內時等出來再生。
   */
  /** 精英詞綴（D-113）：tier elite、會移動的地圖精英出生時有 chancePct% 機率帶一個詞綴（用掉落亂數抽） */
  eliteAffixes?: { chancePct: number };
  hiddenElite?: { streak: number; enemyId: string; hpPct?: number; atkPct?: number; lootPct?: number };
  /** 遠征（R2 本局等級＋倖存者節奏，D-421）：BattleSetup.run 才開；規則見 SurvivorRule */
  survivor?: SurvivorRule;
  /** 隱藏寶箱（需要 loot） */
  chests?: Chest[];
  /** 營火（需要 mapAi） */
  campfires?: Campfire[];
  /** 倒下時在營火復活（不掉裝、不扣經驗；design/20 B4），不算失敗；沒設＝倒下就失敗 */
  reviveAtCampfire?: boolean;
  /** 重生點（需要 mapAi）；有可重生的重生點時不會因清空而勝利（刷怪地圖），由時間或出口結束 */
  spawnGroups?: SpawnGroup[];
  /** 自然恢復（D-073，D-065：脫戰 5 秒後每秒 2%）；預設跟 mapAi 一樣 */
  regen?: boolean;
  /** 超過這麼多 tick 算失敗（防無限戰鬥） */
  timeLimitTicks: number;
  /** 畫面設定（核心不讀）：畫面橫向看得到幾個世界單位；沒設＝1050（約 10.5 格，D-067） */
  viewUnits?: number;
  /** 畫面設定（核心不讀）：開場大字說明；沒設＝刷怪關用預設的「怪物會重生…」 */
  intro?: string;
  /** 畫面設定（核心不讀）：地區（世界座標矩形）；玩家走進新地區時畫面顯示地區名稱 */
  zones?: StageZone[];
  /** 地形危害（荊棘谷毒沼，D-114）：玩家站在圓內每秒疊一層中毒（每層每秒 maxHp × pct%、持續 3 秒）；怪物不受影響。
   *  深夜（D-115）：`nightR` 取代半徑（毒沼擴散）、`nightOnly` 只在深夜出現 */
  hazards?: StageHazard[];
  /** 噴發口（D-125） */
  vents?: StageVent[];
}

export interface StageZone {
  name: string;
  /** 畫面設定：地區名稱下方的小字提示（例如「危險：狼群首領出沒」）；danger＝用紅色 */
  hint?: string;
  danger?: boolean;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * 每個玩家自己的控制狀態（Q6）。單人（pid 0）就是 BattleState 本身的同名欄位——舊程式、存檔、雜湊都不用改；
 * 其他玩家的放在 BattleState.others[pid − 1]。引擎一律透過 ctlOf(s, 玩家) 讀寫。
 */
export interface PlayerCtl {
  manualMove: { dx: number; dy: number } | null;
  moveGoal?: { x: number; y: number; until: number } | null;
  lastCombatTick?: number;
  potions: number;
  campfireId?: string;
  /** 武器、技能變化、裝備的技能修正（各玩家不同；pid 0 就是 BattleState 的同名欄位） */
  weapon?: 'bow' | 'staff';
  skillVariants?: string[];
  skillMods?: Record<string, SkillMod>;
  /** 自動施放的技能欄（P1，D-342；規則在 auto.ts）。沒有＝全部手動 */
  autoSkills?: string[];
}

export interface BattleState extends PlayerCtl {
  tick: number;
  rngState: number;
  units: Unit[];
  telegraphs: Telegraph[];
  events: BattleEvent[];
  nextId: number;
  arena: Arena;
  stageId: string;
  /** 'running' | 勝 | 敗 | 超時 */
  outcome: 'running' | 'victory' | 'defeat' | 'timeout';
  timeLimitTicks: number;
  /** 玩家這個 tick 有沒有手動移動（有就暫停自動追擊；design/19 方案 A） */
  manualMove: { dx: number; dy: number } | null;
  /** 點地移動的目的地（D-071）；null＝沒有 */
  moveGoal?: { x: number; y: number; until: number } | null;
  /** 玩家最後一次受傷或出手的 tick（自然恢復用，D-073） */
  lastCombatTick?: number;
  /** 剩餘 HP 藥水 */
  potions: number;
  /** 最後休息的營火（復活點）；沒有＝第一個營火 */
  campfireId?: string;
  /** 掉落用的獨立亂數狀態（不動 rngState，開不開掉落戰鬥結果都一樣） */
  lootRng?: number;
  /** 地上的掉落物 */
  ground?: GroundItem[];
  /** 掉落物流水號 */
  lootSeq?: number;
  /** 裝備帶來的技能修正（D-094）：技能 id → 冷卻 −%、傷害 +%；沒有＝不變 */
  skillMods?: Record<string, SkillMod>;
  /** 技能變化（D-112）：技能 id 列在這裡就改用 SKILL_VARIANTS 的版本（id 不變，冷卻／按鈕共用） */
  skillVariants?: string[];
  /** 施放中改的打法／技能修正（RF-01，D-339）：這一招打完後的下一個 tick 才套用；沒有＝沒有待套用的 */
  pendingSkill?: { variants?: string[]; mods?: Record<string, SkillMod> };
  /** 武器（D-147）：沒有＝劍士；'bow'＝長弓（普攻遠距、技能整組換成弓的招式） */
  weapon?: 'bow' | 'staff';
  /** 自動施放的技能欄（P1，D-342）；沒有＝全部手動 */
  autoSkills?: string[];
  /** 等級與經驗（progression）；base＝等級與強化加成前的數值 */
  prog?: { level: number; xp: number; baseHp: number; baseAtk: number };
  /** 這場的武器強化等級（lootEnhance）與強化前的攻擊力 */
  enhance?: { level: number; baseAtk: number };
  /** 這場撿到的裝備（掉落物 id、稀有度、物品等級）；畫面層用種子產生實際數值 */
  gearGot?: { id: number; rarity: Rarity; ilvl: number }[];
  /** 這場撿到的怪物卡片（R3；卡片 id，照撿到的順序） */
  cardsGot?: string[];
  /** 這場撿到的東西 */
  loot?: Partial<Record<LootId, number>>;
  /** 這場打倒過的 Boss（defId，首殺劇情旗標用） */
  bossKills?: string[];
  /** 隱藏精英的連殺計數（hiddenElite） */
  streak?: number;
  /** 下一次狼群暴動的 tick（riot；第一個 tick 排定） */
  riotAt?: number;
  /**
   * 這一趟遠征（R2，D-421；只有 BattleSetup.run 且關卡有 survivor 才有）：本局等級、經驗、還沒選的三選一數；
   * 刷怪節奏（下一波、下一隻精英）、Boss（id、逃走的 tick）、結果。不寫進永久存檔。
   */
  run?: RunState;
  /** 打開過的寶箱 id */
  chestsOpened?: string[];
  /** 在營火復活的次數 */
  revives?: number;
  /** Boss 再挑戰（bossZone.respawnTicks）：倒下的固定 Boss 索引與最早可重生的 tick；玩家在巢穴外才生 */
  bossRespawn?: { idx: number; at: number };
  /** 深夜模式（StageDefinition.night，D-103） */
  night?: boolean;
  /** 玩家選了暴怒版 Boss（bossZone.fury）；下一次出現的 Boss 生效 */
  bossFury?: boolean;
  /** 打倒暴怒版的次數（這場） */
  furyKills?: number;
  /** 重生排程：重生點 id → 到期 tick（遞增排序） */
  respawnAt?: Record<string, number[]>;
  /** 星光碎片（D-141）：還留在地上的落點 idx 與消失的 tick（只有 vents 帶 shard 的關卡才會有） */
  shards?: { idx: number; until: number }[];
  /** PvP 競技場（StageDefinition.pvp） */
  pvp?: boolean;
  /**
   * 燼火祝福（P2，D-343；只有 BattleSetup.bless 且關卡允許才有）：這趟暫時擁有的效果。
   * rng＝獨立亂數（不動戰鬥亂數）；meter＝累積的擊殺點數；taken＝已選的效果 id；offer＝等玩家選的三張；
   * fresh＝有剛選的還沒套到技能上（施放中要等這一招打完，同 RF-01）；mods／vars＝套用後的技能修正與變化打法；
   * critUntil＝「下一擊必暴」的期限；hits＝召雷的普攻計數
   * perm＝裝備上的獨特效果（P3，D-354；永久：休息／倒下不會清掉、不佔一趟 8 個的名額、三選一不會再出現同一個）；
   * dark＝這一手多一張蓋著的牌（D-383）；curse＝燼痕層數（翻牌的代價：被敵人打到的傷害變高；和祝福一起消散）
   * off＝這場沒開祝福（關卡不允許或沒給 BattleSetup.bless），只是為了讓 perm 生效才有這個物件：不累積計量、不出三選一
   */
  bless?: { rng: number; meter: number; taken: string[]; perm?: string[]; off?: true; offer?: string[]; dark?: true; curse?: number; rerolls: number; fresh?: boolean; mods?: Record<string, SkillMod>; vars?: Record<string, 1 | 2>; critUntil?: number; hits?: number };
  /** pid 1 以後的玩家的控制狀態（Q6；單人沒有） */
  others?: PlayerCtl[];
}
