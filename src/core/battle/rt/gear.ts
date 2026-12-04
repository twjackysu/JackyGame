// 即時戰鬥的裝備（P4-2，D-091）：純資料與純函式，不依賴 Phaser。
// 掉落「有沒有、什麼稀有度、物品等級」由核心決定（獨立掉落亂數，不影響戰鬥）；撿到後用 (種子) 產生實際裝備。
import type { SkillMod } from './types';
import { GUARD_PCT_PER_POINT, SKILL_MOD_CAPS } from './types';
import { EFFECTS } from './effects';
import { CARDS, cardName, cardText, equippedCards, isCardId } from './cards';

export type GearSlot = 'weapon' | 'head' | 'body' | 'hands' | 'ring' | 'amulet';
export const GEAR_SLOTS: GearSlot[] = ['weapon', 'head', 'body', 'hands', 'ring', 'amulet'];
export const SLOT_NAME: Record<GearSlot, string> = { weapon: '武器', head: '頭盔', body: '鎧甲', hands: '護手', ring: '戒指', amulet: '項鍊' };

/**
 * 五階品質（R3，D-429）：普通白／優良綠／稀有藍／史詩紫／傳說橘（＝帶獨特效果）。
 * 存檔裡的 rarity 是產生時的品質；舊存檔（第三期）只有 1～3，顯示與計算一律走 gearTier()：
 * 帶獨特效果 → 傳說、深夜稀有（三條詞綴）→ 史詩，存檔內容不改（舊裝備數值一點都不變）。
 */
export type Rarity = 1 | 2 | 3 | 4 | 5;
export const RARITIES: readonly Rarity[] = [1, 2, 3, 4, 5];
export const RARITY_NAME: Record<Rarity, string> = { 1: '普通', 2: '優良', 3: '稀有', 4: '史詩', 5: '傳說' };
export const RARITY_COLOR: Record<Rarity, number> = { 1: 0xd8d8d8, 2: 0x5fd068, 3: 0x4f9dff, 4: 0xb46cff, 5: 0xff8a2a };
/**
 * 每一階的倍率表（R3）：底數值倍率、詞綴條數、技能特效（機率 %、數值倍率）、卡片孔。
 * 1～3 和第三期的普通／精良／稀有一樣（舊的掉落、行商的貨數值不變）；史詩、傳說是新的上兩階。
 */
export const TIER: Record<Rarity, { mult: number; affixes: number; specialPct: number; specialMul: number; cardSlots: number }> = {
  1: { mult: 1, affixes: 0, specialPct: 0, specialMul: 0, cardSlots: 1 },
  2: { mult: 1.25, affixes: 1, specialPct: 35, specialMul: 0.5, cardSlots: 1 },
  3: { mult: 1.5, affixes: 2, specialPct: 100, specialMul: 1, cardSlots: 1 },
  4: { mult: 1.7, affixes: 3, specialPct: 100, specialMul: 1.25, cardSlots: 1 },
  5: { mult: 1.9, affixes: 3, specialPct: 100, specialMul: 1.25, cardSlots: 2 },
};
export const isRarity = (n: unknown): n is Rarity => n === 1 || n === 2 || n === 3 || n === 4 || n === 5;
/** 這件的品質（舊存檔：獨特 → 傳說、深夜稀有 → 史詩） */
export function gearTier(g: Pick<RtGear, 'rarity' | 'unique' | 'night'>): Rarity {
  if (g.unique) return 5;
  if (g.night && g.rarity === 3) return 4;
  return g.rarity;
}

export type AffixStat = 'atk' | 'hp' | 'def' | 'atkPct' | 'hpPct';
export const AFFIX_NAME: Record<AffixStat, string> = { atk: '攻擊', hp: 'HP', def: '防禦', atkPct: '攻擊', hpPct: 'HP' };
const AFFIX_PREFIX: Record<AffixStat, string> = { atk: '鋒利的', hp: '厚實的', def: '堅固的', atkPct: '嗜血的', hpPct: '強韌的' };

export interface RtGear {
  uid: string;
  slot: GearSlot;
  rarity: Rarity;
  /** 物品等級：越深的地區、越強的怪越高 */
  ilvl: number;
  name: string;
  base: { atk?: number; hp?: number; def?: number };
  affixes: { stat: AffixStat; value: number }[];
  /** 強化等級（營火旁強化，D-092）；每級底數值 +10% */
  enh?: number;
  /** 稀有裝備的技能特效（D-094、D-098）：冷卻 −%、傷害 +%、範圍 +%、格擋窗口 +ticks、衝鋒距離 +% */
  special?: { skill: string; kind: SpecialKind; value: number };
  /** 深夜掉的稀有（D-108）：三條詞綴、名字「夜燼・…」 */
  night?: boolean;
  /** 獨特效果（P3，D-354）：效果池 effects.ts 的固定效果 id；穿上就有（同一個效果穿兩件不疊加） */
  unique?: string;
  /** 插的怪物卡片（R3，cards.ts）：卡片 id；孔數照品質（傳說 2、其他 1），同名卡不疊加 */
  cards?: string[];
}

/** 是不是能放在裝備上的獨特效果 id（只收效果池的固定效果；「試招」那種動態 id 不行） */
export const isUniqueId = (id: unknown): id is string => typeof id === 'string' && Object.prototype.hasOwnProperty.call(EFFECTS, id);

/** 身上裝備帶來的獨特效果（不重複，照部位順序） */
export function gearEffects(items: (RtGear | undefined | null)[]): string[] {
  const out: string[] = [];
  for (const g of items) if (g?.unique && isUniqueId(g.unique) && !out.includes(g.unique)) out.push(g.unique);
  return out;
}

/**
 * 會出現在裝備上的獨特效果與專屬名稱（P3-a2，D-355）：效果池裡「會改變打法」的 10 條；
 * 純數值的（疾雷、廣域）與續航的（霜觸、燼心）留給祝福。名字＝「召雷之鐵劍」。
 */
export const UNIQUE_TITLES: Record<string, string> = {
  ember_edge: '餘燼',
  ember_burst: '燼爆',
  shadow_step: '影步',
  heavy_echo: '回響',
  storm_caller: '召雷',
  crit_bloom: '綻光',
  after_image: '殘影',
  guard_pulse: '震盾',
  venom_skill: '蝕毒',
  executioner: '斬首',
};
export const UNIQUE_IDS: readonly string[] = Object.keys(UNIQUE_TITLES);
/** 獨特裝備（＝傳說）的代表色 */
export const UNIQUE_COLOR = RARITY_COLOR[5];

/** 顯示用：這件的代表色／品質名 */
export const gearColor = (g: Pick<RtGear, 'rarity' | 'unique' | 'night'>): number => RARITY_COLOR[gearTier(g)];
export const gearTierName = (g: Pick<RtGear, 'rarity' | 'unique' | 'night'>): string => RARITY_NAME[gearTier(g)];

export type SpecialKind = 'cd' | 'dmg' | 'area' | 'block' | 'dist';
/** 每個技能可以抽到的特效種類（第三種是「參數型」，D-098） */
export const SPECIAL_KINDS: Record<string, SpecialKind[]> = {
  heavy_slash: ['cd', 'dmg', 'area'],
  whirlwind: ['cd', 'dmg', 'area'],
  charge: ['cd', 'dmg', 'dist'],
  parry: ['cd', 'dmg', 'block'],
  blade_storm: ['cd', 'dmg', 'area'],
};

/** 優良裝備帶（減半）技能特效的機率（%，D-106） */
export const PRO_SPECIAL_PCT = TIER[2].specialPct;

/** 特效數值範圍（t∈[0,1)；精良減半） */
function specialValue(kind: SpecialKind, t: number): number {
  switch (kind) {
    case 'cd':
      return Math.round(8 + 7 * t);
    case 'dmg':
      return Math.round(12 + 13 * t);
    case 'area':
      return Math.round(15 + 15 * t);
    case 'block':
      return 2 + Math.floor(3 * t); // 2～4 ticks（約 0.07～0.13 秒）
    case 'dist':
      return Math.round(20 + 20 * t);
  }
}

/** 可以出現在特效上的技能（名稱只給顯示用） */
export const SPECIAL_SKILLS: Record<string, string> = { heavy_slash: '重斬', whirlwind: '旋風斬', charge: '破空劍氣', parry: '鐵壁斬', blade_storm: '劍刃風暴' };

export const ENH_MAX = 10;
/** 強化 +N → +N+1 的費用與成功率（+1～+5 必成；之後逐級下降；失敗只扣材料，不會掉級） */
export function enhanceCost(enh: number): { dust: number; crystal: number; rate: number } {
  const n = enh + 1;
  return { dust: 2 + 2 * n, crystal: n > 5 ? n - 5 : 0, rate: n <= 5 ? 100 : Math.max(30, 100 - (n - 5) * 14) };
}

/** 分解得到的粉塵（稀有度、物品等級、強化越高越多） */
export function salvageDust(g: RtGear): number {
  return gearTier(g) * 2 + Math.floor(g.ilvl / 2) + (g.enh ?? 0);
}

/** 顯示名稱（含強化 +N） */
export function gearTitle(g: RtGear): string {
  return g.enh ? `+${g.enh} ${g.name}` : g.name;
}

const enhMul = (g: RtGear): number => 1 + 0.1 * (g.enh ?? 0);

export interface GearStats {
  atk: number;
  hp: number;
  def: number;
  atkPct: number;
  hpPct: number;
}

/** 各部位不同等級段的名稱（ilvl 1–2、3–4、5–6、7+） */
const NAMES: Record<GearSlot, string[]> = {
  weapon: ['鐵劍', '狼牙劍', '霧鋼劍', '王牙大劍'],
  head: ['皮帽', '狼皮兜帽', '霧鋼頭盔', '王冠盔'],
  body: ['皮甲', '狼皮甲', '霧鋼鎧', '王鬃重鎧'],
  hands: ['皮手套', '狼爪護手', '霧鋼護手', '王爪臂鎧'],
  ring: ['銅戒', '狼牙戒', '霧晶戒', '王眼戒'],
  amulet: ['木項鍊', '狼牙項鍊', '霧晶項鍊', '王心項鍊'],
};

/** xorshift32（與核心同款；只在這裡用，不碰戰鬥亂數） */
function rng(seed: number): () => number {
  let x = seed >>> 0 || 0x9e3779b9;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
}

const MULT = (r: Rarity): number => TIER[r].mult;

/** 成品的物品等級上限（D-340：刻意的終點，「神裝」＝ 12；掉落設定算出來超過的一律當 12） */
export const GEAR_ILVL_MAX = 12;

/** 某部位、物品等級、稀有度的底數值（PvP 的 ilvl 壓縮用，pvp.ts） */
export const gearBase = (slot: GearSlot, ilvl: number, rarity: Rarity): RtGear['base'] => baseOf(slot, Math.max(1, Math.min(GEAR_ILVL_MAX, Math.floor(ilvl))), MULT(rarity));

/** 底數值：部位決定吃哪些屬性 */
function baseOf(slot: GearSlot, L: number, m: number): RtGear['base'] {
  const r = (n: number) => Math.max(1, Math.round(n * m));
  switch (slot) {
    case 'weapon':
      return { atk: r(1 + 0.8 * L) };
    case 'body':
      return { hp: r(20 + 10 * L), def: r(1 + 0.5 * L) };
    case 'head':
      return { hp: r(12 + 7 * L), def: r(1 + 0.3 * L) };
    case 'hands':
      return { atk: r(0.5 + 0.3 * L), def: r(1 + 0.3 * L) };
    case 'ring':
      return { atk: r(0.5 + 0.3 * L) };
    case 'amulet':
      return { hp: r(10 + 6 * L) };
  }
}

function affixValue(stat: AffixStat, L: number, t: number): number {
  switch (stat) {
    case 'atk':
      return Math.round(1 + L * (0.2 + 0.3 * t));
    case 'hp':
      return Math.round(6 + L * (3 + 3 * t));
    case 'def':
      return Math.round(1 + L * (0.2 + 0.3 * t));
    case 'atkPct':
      return Math.round(1 + 2 * t + L * 0.2);
    case 'hpPct':
      return Math.round(2 + 2 * t + L * 0.2);
  }
}

/** 由種子產生一件裝備（同種子同結果） */
/** 地區名稱標記（D-114）：荊棘谷掉的精良／稀有名字改成「荊芒／荊冠」，數值與亂數完全一樣 */
const REGION_TAG: Record<string, [string, string]> = { mistwood: ['薄霧', '霧語'], thornvale: ['荊芒', '荊冠'], emberrift: ['燼紋', '燼心'], starfall: ['星紋', '星骸'] };

/**
 * 由種子產生一件裝備（同種子同結果）。rarity＝掉落擲出來的品質（1～5）；
 * 稀有以上可能再往上升：深夜稀有 → 史詩（D-108）、uniquePct → 傳說（帶獨特效果，D-355）。
 * 升階時多一條詞綴（最多三條）、底數值照最後的品質算。亂數順序：1～3 和第三期一樣，升階的抽在最後。
 */
export function genGear(seed: number, rarity: Rarity, ilvl: number, opts?: { night?: boolean; region?: string; slot?: GearSlot; uniquePct?: number; uniquePool?: readonly string[] }): RtGear {
  const R = rng(seed);
  for (let i = 0; i < 3; i++) R();
  const L = Math.max(1, Math.min(GEAR_ILVL_MAX, Math.floor(ilvl)));
  // opts.slot：指定部位（第 25 輪行商「為你挑選」）；照樣抽一次亂數，其他結果與沒指定時相同
  const drawn = GEAR_SLOTS[Math.floor(R() * GEAR_SLOTS.length)]!;
  const slot = opts?.slot ?? drawn;
  const pool: AffixStat[] = ['atk', 'hp', 'def', 'atkPct', 'hpPct'];
  const affixes: RtGear['affixes'] = [];
  const addAffix = (): void => {
    const k = Math.floor(R() * pool.length);
    const stat = pool.splice(k, 1)[0]!;
    affixes.push({ stat, value: affixValue(stat, L, R()) });
  };
  for (let i = 0; i < TIER[rarity].affixes; i++) addAffix();
  // 技能特效：稀有以上必有；優良 PRO_SPECIAL_PCT% 有、數值減半（D-106）
  let special: RtGear['special'];
  if (rarity >= 3 || (rarity === 2 && R() * 100 < PRO_SPECIAL_PCT)) {
    const ids = Object.keys(SPECIAL_SKILLS);
    const skill = ids[Math.floor(R() * ids.length)]!;
    const kinds = SPECIAL_KINDS[skill] ?? ['cd', 'dmg'];
    const kind = kinds[Math.floor(R() * kinds.length)]!;
    special = { skill, kind, value: specialValue(kind, R()) };
  }
  const names = NAMES[slot];
  const baseName = names[Math.min(names.length - 1, Math.floor((L - 1) / 2))]!;
  const tag = REGION_TAG[opts?.region ?? 'mistwood'] ?? REGION_TAG.mistwood!;
  let tier: Rarity = rarity;
  let name = tier === 1 ? baseName : tier === 2 ? `${AFFIX_PREFIX[affixes[0]!.stat]}${baseName}${special ? `・${tag[0]}` : ''}` : `${AFFIX_PREFIX[affixes[0]!.stat]}${baseName}・${tag[1]}`;
  let night = false;
  // 深夜的稀有（D-108）→ 史詩：多一條詞綴、名字改「夜燼」
  if (opts?.night && tier === 3) {
    addAffix();
    name = `夜燼・${AFFIX_PREFIX[affixes[0]!.stat]}${baseName}`;
    night = true;
    tier = 4;
  }
  // 傳說（獨特效果，P3-a2）：稀有以上、來源給了機率才抽；直接要傳說（rarity 5）一定有
  let unique: string | undefined;
  if (rarity === 5 || (opts?.uniquePct && tier >= 3 && R() * 100 < opts.uniquePct)) {
    // uniquePool：這張圖會掉的那幾條（loot.ts UNIQUE_POOLS）；沒給＝十條都可能
    const pool2 = opts?.uniquePool?.filter((x) => UNIQUE_TITLES[x]) ?? [];
    const ids = pool2.length ? pool2 : UNIQUE_IDS;
    unique = ids[Math.floor(R() * ids.length)]!;
    while (affixes.length < TIER[5].affixes) addAffix();
    name = `${night ? '夜燼・' : ''}${UNIQUE_TITLES[unique]}之${baseName}`;
    tier = 5;
  }
  if (special) special.value = special.kind === 'block' ? Math.max(1, Math.round(special.value * Math.min(1, TIER[tier].specialMul))) : Math.max(1, Math.round(special.value * TIER[tier].specialMul));
  const g: RtGear = { uid: (seed >>> 0).toString(36) + L.toString(36) + rarity, slot, rarity: tier, ilvl: L, name, base: baseOf(slot, L, MULT(tier)), affixes };
  if (special) g.special = special;
  if (night) g.night = true;
  if (unique) g.unique = unique;
  return g;
}

export function gearStats(items: (RtGear | undefined | null)[]): GearStats {
  const s: GearStats = { atk: 0, hp: 0, def: 0, atkPct: 0, hpPct: 0 };
  for (const g of items) {
    if (!g) continue;
    const m = enhMul(g);
    s.atk += Math.round((g.base.atk ?? 0) * m);
    s.hp += Math.round((g.base.hp ?? 0) * m);
    s.def += Math.round((g.base.def ?? 0) * m);
    for (const a of g.affixes) s[a.stat] += a.value;
  }
  // 卡片（R3）：身上同名的卡只算一次
  for (const id of equippedCards(items)) {
    const c = CARDS[id]!;
    s[c.stat] += c.value;
  }
  return s;
}

/** 裝備換算成核心的平加成（百分比以角色基礎數值換算） */
export function gearBonus(items: (RtGear | undefined | null)[], baseHp: number, baseAtk: number): { hp: number; atk: number; def: number } {
  const s = gearStats(items);
  return {
    hp: s.hp + Math.round(((baseHp + s.hp) * s.hpPct) / 100),
    atk: s.atk + Math.round(((baseAtk + s.atk) * s.atkPct) / 100),
    def: s.def,
  };
}

/** 比較用的分數（攻擊最重要；給 Bot 自動換裝與「推薦」標記） */
export function gearScore(g: RtGear | undefined | null, baseHp: number, baseAtk: number): number {
  if (!g) return 0;
  const b = gearBonus([g], baseHp, baseAtk);
  return b.atk * 4 + b.hp * 0.25 + b.def * 3 + (g.special ? (g.rarity >= 3 ? 25 : 12) : 0) + (g.unique ? 30 : 0);
}

/** 一行數值說明（「攻擊 +12・HP +80」） */
/** names：特效顯示的技能名（長弓用弓的招式名，D-147）；沒給＝劍 */
export function gearLines(g: RtGear, names: Record<string, string> = SPECIAL_SKILLS): string[] {
  const out: string[] = [];
  const m = enhMul(g);
  if (g.base.atk) out.push(`攻擊 +${Math.round(g.base.atk * m)}`);
  if (g.base.hp) out.push(`HP +${Math.round(g.base.hp * m)}`);
  if (g.base.def) out.push(`防禦 +${Math.round(g.base.def * m)}`);
  for (const a of g.affixes) out.push(`✦ ${AFFIX_NAME[a.stat]} +${a.value}${a.stat.endsWith('Pct') ? '%' : ''}`);
  if (g.special) out.push(specialText(specialOf(g)!, names) + ((g.enh ?? 0) >= 7 ? '（強化加成）' : ''));
  // 獨特效果（P3-a2）：兩行——名字一行、說明一行（說明裡的 {技能欄} 換成這把武器的招式名）
  const fx = g.unique ? EFFECTS[g.unique] : undefined;
  if (fx) out.push(`★ 獨特效果「${fx.name}」`, fx.desc.replace(/\{(\w+)\}/g, (m0, k: string) => names[k] ?? m0));
  for (const id of g.cards ?? []) if (CARDS[id]) out.push(`◆ ${cardName(id)}：${cardText(id)}`);
  return out;
}

/** 強化 +N → +N+1 成功後會變的數值（Jacky 11/5：「強化後哪些屬性增加多少要寫出來」）。
 *  底數值每級 +10%（詞綴不吃強化）；+7、+10 時技能特效再變強。delta：>0 變強、<0 變弱、0 不變。 */
export interface EnhanceRow {
  label: string;
  from: string;
  to: string;
  delta: number;
}
export function enhanceDiff(g: RtGear, names: Record<string, string> = SPECIAL_SKILLS): EnhanceRow[] {
  const e = g.enh ?? 0;
  if (e >= ENH_MAX) return [];
  const up: RtGear = { ...g, enh: e + 1 };
  const out: EnhanceRow[] = [];
  const m0 = enhMul(g);
  const m1 = enhMul(up);
  for (const [k, n] of [['atk', '攻擊'], ['hp', 'HP'], ['def', '防禦']] as const) {
    const b = g.base[k];
    if (!b) continue;
    const a0 = Math.round(b * m0);
    const a1 = Math.round(b * m1);
    out.push({ label: n, from: String(a0), to: String(a1), delta: a1 - a0 });
  }
  const s0 = specialOf(g);
  const s1 = specialOf(up);
  if (s0 && s1 && s0.value !== s1.value) {
    const t0 = specialText(s0, names);
    const t1 = specialText(s1, names);
    const cut = (t: string) => t.replace(/^★ \S*?(冷卻|傷害|範圍|判定|距離) /, '');
    out.push({ label: t1.slice(0, t1.length - cut(t1).length - 1), from: cut(t0), to: cut(t1), delta: 1 });
  }
  return out;
}

/** 一行版的強化預覽（「攻擊 14→15（+1）」） */
export function enhanceGain(g: RtGear, names: Record<string, string> = SPECIAL_SKILLS): string[] {
  return enhanceDiff(g, names).map((r) => (r.label.startsWith('★') ? `${r.label} ${r.to}（原 ${r.from}）` : `${r.label} ${r.from}→${r.to}${r.delta > 0 ? `（+${r.delta}）` : ''}`));
}

/** 強化讓特效變強（D-102）：+7 起 ×1.25、+10 ×1.5（第 4 欄的護盾特效 +1／+2 點＝+5%／+10%） */
export function specialOf(g: RtGear): RtGear['special'] {
  const sp = g.special;
  if (!sp) return undefined;
  const e = g.enh ?? 0;
  if (e < 7) return sp;
  if (sp.kind === 'block') return { ...sp, value: sp.value + (e >= 10 ? 2 : 1) };
  return { ...sp, value: Math.round(sp.value * (e >= 10 ? 1.5 : 1.25)) };
}

export function specialText(sp: NonNullable<RtGear['special']>, names: Record<string, string> = SPECIAL_SKILLS): string {
  const n = names[sp.skill] ?? sp.skill;
  switch (sp.kind) {
    case 'cd':
      return `★ ${n}冷卻 −${sp.value}%`;
    case 'dmg':
      return `★ ${n}傷害 +${sp.value}%`;
    case 'area':
      return `★ ${n}範圍 +${sp.value}%`;
    case 'block':
      return `★ ${n}護盾 +${Math.min(SKILL_MOD_CAPS.blockTicks, sp.value) * GUARD_PCT_PER_POINT}%`; // D-345：以前是格擋判定秒數，舊裝備照樣有用
    case 'dist':
      return `★ ${n}範圍 +${sp.value}%`; // D-346：以前是位移距離，舊裝備照樣有用
  }
}

/** 身上裝備的技能修正合計（上限 SKILL_MOD_CAPS，引擎也會夾） */
export function gearSkillMods(items: (RtGear | undefined | null)[]): Record<string, SkillMod> {
  const out: Record<string, SkillMod> = {};
  for (const g of items) {
    const sp = g ? specialOf(g) : undefined;
    if (!sp) continue;
    const m = (out[sp.skill] ??= {});
    if (sp.kind === 'cd') m.cdPct = Math.min(SKILL_MOD_CAPS.cdPct, (m.cdPct ?? 0) + sp.value);
    else if (sp.kind === 'dmg') m.dmgPct = (m.dmgPct ?? 0) + sp.value;
    else if (sp.kind === 'area') m.areaPct = Math.min(SKILL_MOD_CAPS.areaPct, (m.areaPct ?? 0) + sp.value);
    else if (sp.kind === 'block') m.blockTicks = Math.min(SKILL_MOD_CAPS.blockTicks, (m.blockTicks ?? 0) + sp.value);
    else if (sp.kind === 'dist') m.distPct = Math.min(SKILL_MOD_CAPS.distPct, (m.distPct ?? 0) + sp.value);
  }
  return out;
}

/** 讀檔時檢查一件裝備的形狀（壞資料丟掉） */
export function isGear(x: unknown): x is RtGear {
  const g = x as RtGear;
  if (!(!!g && typeof g.uid === 'string' && (g.enh === undefined || (Number.isInteger(g.enh) && g.enh >= 0 && g.enh <= ENH_MAX)) && GEAR_SLOTS.includes(g.slot) && isRarity(g.rarity) && typeof g.name === 'string' && !!g.base && Array.isArray(g.affixes))) return false;
  // 第 112 輪（D-260）：數值也要是有限數字，壞掉的裝備會讓攻擊／HP 變 NaN
  const fin = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
  if (typeof g.base !== 'object' || !Object.values(g.base).every((v) => v === undefined || fin(v))) return false;
  if (!g.affixes.every((a) => !!a && typeof a === 'object' && typeof a.stat === 'string' && a.stat in AFFIX_NAME && fin(a.value))) return false;
  if (g.special !== undefined && !(g.special && typeof g.special.skill === 'string' && typeof g.special.kind === 'string' && fin(g.special.value))) return false;
  if (g.unique !== undefined && !isUniqueId(g.unique)) return false;
  if (g.cards !== undefined && !(Array.isArray(g.cards) && g.cards.length <= TIER[gearTier(g)].cardSlots && g.cards.every(isCardId) && new Set(g.cards).size === g.cards.length)) return false;
  return true;
}
