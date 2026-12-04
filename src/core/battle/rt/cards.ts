// 怪物卡片（R3，D-430）：每種怪一張；插在裝備的卡片孔上給一條數值（同名卡不疊加）。
// 純資料與純函式：掉落擲骰（引擎與伺服器 loot.claim 共用 rollCard）、插卡規則、加成。客戶端只送「插哪張到哪件」。
import { ENEMIES } from './data';
import { AFFIX_NAME, TIER, gearTier, type AffixStat, type RtGear } from './gear';

export type CardRole = 'minion' | 'elite' | 'boss';
/** 卡框顏色（小怪銀、精英青、首領金） */
export const CARD_ROLE_COLOR: Record<CardRole, number> = { minion: 0xc8d0d8, elite: 0x5fd0ff, boss: 0xffc040 };
export const CARD_ROLE_NAME: Record<CardRole, string> = { minion: '小怪', elite: '精英', boss: '首領' };
/** 卡片的參考價（金幣；模擬冒險者面對面收購的底價） */
export const CARD_PRICE: Record<CardRole, number> = { minion: 80, elite: 240, boss: 700 };
export interface CardDef {
  /** 怪物 id（卡片 id＝怪物 id） */
  id: string;
  role: CardRole;
  stat: AffixStat;
  value: number;
}

/**
 * 卡片表：一條數值，越後面的圖、越強的怪越多。小怪給平的、首領給百分比。
 * 順序就是卡片圖鑑的順序（照地圖）。掉落時用 CARD_IDS 的索引當地上物品的 amount。
 */
const TABLE: [string, CardRole, AffixStat, number][] = [
  ['wolf_pup', 'minion', 'hp', 30],
  ['wolf', 'minion', 'atk', 2],
  ['thorn_shooter', 'minion', 'atkPct', 2],
  ['alpha_wolf', 'elite', 'atkPct', 4],
  ['mist_warden', 'elite', 'def', 5],
  ['shade_wolf', 'elite', 'atk', 5],
  ['thorn_mother', 'boss', 'hpPct', 6],
  ['wolf_king', 'boss', 'atkPct', 6],
  ['thorn_wolf', 'minion', 'atk', 3],
  ['thorn_stalker', 'minion', 'def', 3],
  ['night_thorn_alpha', 'elite', 'atkPct', 5],
  ['thorn_queen', 'boss', 'hpPct', 8],
  ['slag_slime', 'minion', 'hp', 60],
  ['ember_wolf', 'minion', 'atk', 4],
  ['ember_shroom', 'minion', 'hpPct', 3],
  ['obsidian_alpha', 'elite', 'def', 8],
  ['magma_stalker', 'elite', 'atkPct', 6],
  ['ember_colossus', 'boss', 'hpPct', 10],
  ['star_wolf', 'minion', 'atk', 5],
  ['star_shroom', 'minion', 'hpPct', 4],
  ['crystal_golem', 'minion', 'def', 6],
  ['astral_alpha', 'elite', 'atkPct', 7],
  ['comet_stalker', 'elite', 'atk', 9],
  ['eclipse_wolf', 'elite', 'hp', 160],
  ['star_sentinel', 'boss', 'atkPct', 10],
];
export const CARDS: Record<string, CardDef> = Object.fromEntries(TABLE.filter(([id]) => ENEMIES[id]).map(([id, role, stat, value]) => [id, { id, role, stat, value }]));
export const CARD_IDS: readonly string[] = Object.keys(CARDS);
export const isCardId = (x: unknown): x is string => typeof x === 'string' && Object.prototype.hasOwnProperty.call(CARDS, x);
export const cardName = (id: string): string => `${ENEMIES[id]?.name ?? id}卡`;
export const cardText = (id: string): string => {
  const c = CARDS[id];
  return c ? `${AFFIX_NAME[c.stat]} +${c.value}${c.stat.endsWith('Pct') ? '%' : ''}` : '';
};

/**
 * 掉落機率（%）：小怪 1、精英 4、Boss 10；帶詞綴的精英、深夜再 ×1.5。
 * Bot 量（D-431）：遠征的小怪每 4 隻才擲一次戰利品，起步值（0.2／1／2）一趟只掉 0.15 張、四十分鐘才一張；
 * 調成一趟約一張（重複的卡也有用：每件裝備都能插）。
 */
export const CARD_DROP_PCT: Record<CardRole, number> = { minion: 1, elite: 4, boss: 10 };
export function cardDropPct(defId: string, o: { night?: boolean; affix?: boolean; hidden?: boolean } = {}): number {
  const c = CARDS[defId];
  if (!c) return 0;
  const base = o.hidden ? CARD_DROP_PCT.boss : CARD_DROP_PCT[c.role];
  return base * (o.affix ? 1.5 : 1) * (o.night ? 1.5 : 1);
}
/** 擲一次卡片（引擎與伺服器共用）：每次都抽一次亂數；掉了回卡片 id */
export function rollCard(defId: string, o: { night?: boolean; affix?: boolean; hidden?: boolean }, rand: () => number): string | null {
  const r = rand() * 100;
  return CARDS[defId] && r < cardDropPct(defId, o) ? defId : null;
}

/** 卡片孔數：傳說 2、其他 1 */
export const cardSlots = (g: Pick<RtGear, 'rarity' | 'unique' | 'night'>): number => TIER[gearTier(g)].cardSlots;

/** 收藏（沒插的卡）：卡片 id → 張數。讀檔時檢查形狀 */
export type CardBook = Record<string, number>;
export function cleanCards(x: unknown): CardBook {
  const out: CardBook = {};
  if (!x || typeof x !== 'object' || Array.isArray(x)) return out;
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) if (isCardId(k) && typeof v === 'number' && Number.isInteger(v) && v > 0) out[k] = Math.min(999, v);
  return out;
}
export const addCard = (book: CardBook, id: string, n = 1): CardBook => ({ ...book, [id]: (book[id] ?? 0) + n });

/** 插卡：這件還有空孔、這張還沒插在這件上（同名不疊加）、收藏裡有 → 新的裝備與收藏；不行 → 原因 */
export function socketCard(g: RtGear, book: CardBook, id: string): { gear: RtGear; book: CardBook } | { err: 'no_card' | 'full' | 'dup' } {
  if (!isCardId(id) || !(book[id] ?? 0)) return { err: 'no_card' };
  const cur = g.cards ?? [];
  if (cur.includes(id)) return { err: 'dup' };
  if (cur.length >= cardSlots(g)) return { err: 'full' };
  const left = (book[id] ?? 0) - 1;
  const nb: CardBook = { ...book };
  if (left > 0) nb[id] = left;
  else delete nb[id];
  return { gear: { ...g, cards: [...cur, id] }, book: nb };
}

/** 身上裝備插的卡（同名只算一次，照部位順序） */
export function equippedCards(items: (RtGear | undefined | null)[]): string[] {
  const out: string[] = [];
  for (const g of items) for (const c of g?.cards ?? []) if (isCardId(c) && !out.includes(c)) out.push(c);
  return out;
}
