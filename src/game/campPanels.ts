// 營火與據點共用的面板接線（第四期 R1）：行商、行囊・強化、拍賣所、交易、倉庫、技能點。
// 以前這些伺服器呼叫寫在 RtBattleScene 裡，據點也要開同一批面板 → 抽出來兩邊共用。
// 規則與擲骰都在伺服器（D-285）；這裡只送意圖、結果寫回舊 key 後叫呼叫端 reload() 重讀。
import { captureLegacy, legacyOp } from '../client/legacyOps';
import type { RtGear } from '../core/battle/rt/gear';
import { cleanCards } from '../core/battle/rt/cards';
import { cleanBag, loadRecord, saveRecord, spend, walletOf } from './rtRecord';
import type { BagState } from './rtBag';
import { shopOps } from './shopOps';
import { marketOps, type MarketOps, type MarketPage } from './marketOps';
import { tradeOps, type TradeOps, type TradePage } from './tradeOps';
import { warehouseOps, type WarehouseOps, type WarehousePage } from './warehouseOps';
import type { BagCtx } from './ui/rtBagPanel';
import type { ShopCtx } from './ui/rtShopPanel';
import type { SkillIntent } from './ui/rtSkillPanel';
import type { SkillRanks } from './rtSkills';

export interface CampHost {
  /** 紀錄寫在哪張地圖（共用地圖會自動合併到霧語森林） */
  stage: string;
  /** 把場上剛撿的東西先寫進紀錄（據點沒有戰鬥：空函式） */
  persist: () => void;
  /** 伺服器做完、舊 key 已寫回 → 呼叫端重讀行囊與錢包 */
  reload: () => void;
  /** 場景還在（面板關了、場景換了就不要重讀） */
  alive: () => boolean;
}

/** 行囊改變（換裝、丟棄）：寫回紀錄 */
export function saveBag(stage: string, st: BagState): void {
  saveRecord(stage, { ...loadRecord(stage), bag: st.bag, equip: st.equip });
}

/** 行商面板的 ctx（營火與據點共用）；nav＝拍賣所／交易／倉庫分頁 */
export function shopCtxFor(h: CampHost, level: number, region: string, nav: Pick<ShopCtx, 'onMarket' | 'onTrade' | 'onWarehouse'>): ShopCtx {
  return {
    rec: () => loadRecord(h.stage),
    save: (r) => {
      saveRecord(h.stage, r);
      h.reload();
    },
    bag: () => cleanBag(loadRecord(h.stage)),
    setBag: (st) => {
      saveBag(h.stage, st);
      h.reload();
    },
    level,
    region,
    ...nav,
    server: shopServer(h),
  };
}

/** 行商的買賣交給伺服器（價格、庫存、扣款都伺服器算） */
export function shopServer(h: CampHost): NonNullable<ShopCtx['server']> {
  return async (intent) => {
    h.persist();
    const res = await shopOps.deal(intent, h.stage);
    if (!res || !h.alive()) return null;
    h.reload();
    return true;
  };
}

const wrapPage = <A extends unknown[], P>(h: CampHost, f: (...a: A) => Promise<P | null>) => async (...a: A): Promise<P | null> => {
  const r = await f(...a);
  if (r && h.alive()) h.reload();
  return r;
};

export function marketFor(h: CampHost): MarketOps {
  return { view: wrapPage<Parameters<MarketOps['view']>, MarketPage>(h, marketOps.view), list: wrapPage<Parameters<MarketOps['list']>, MarketPage>(h, marketOps.list), cancel: wrapPage<Parameters<MarketOps['cancel']>, MarketPage>(h, marketOps.cancel), buy: wrapPage<Parameters<MarketOps['buy']>, MarketPage>(h, marketOps.buy), history: marketOps.history };
}

export function tradeFor(h: CampHost): TradeOps {
  return Object.fromEntries(Object.entries(tradeOps).map(([k, f]) => [k, wrapPage(h, f as (...x: unknown[]) => Promise<TradePage | null>)])) as TradeOps;
}

export function warehouseFor(h: CampHost): WarehouseOps {
  return { view: wrapPage<[], WarehousePage>(h, warehouseOps.view), put: wrapPage<[string], WarehousePage>(h, warehouseOps.put), take: wrapPage<[string], WarehousePage>(h, warehouseOps.take) };
}

/** 行囊・強化面板需要的外部資訊（花材料、穿脫分解、強化擲骰都走伺服器） */
export function bagCtxFor(h: CampHost, atFire: () => boolean, bw?: string): BagCtx {
  return {
    bw,
    wallet: () => walletOf(loadRecord(h.stage)),
    atFire,
    spend: (d, c) => {
      const r = spend(loadRecord(h.stage), d, c);
      if (!r) return false;
      saveRecord(h.stage, r);
      h.reload();
      return true;
    },
    // V2（D-285）：穿脫、分解送給伺服器（畫面先照舊存檔；伺服器結果不同就以伺服器為準寫回）
    shadow: (intent, apply) => {
      h.persist();
      const before = captureLegacy();
      apply();
      void legacyOp(
        before,
        ['items', 'wallet'],
        async (c, me) => {
          const itemOf = (uid: string) => {
            const it = me.items.find((i) => i.gear.uid === uid);
            if (!it) throw new Error('item not synced');
            return it.id;
          };
          if (intent.kind === 'unequip') return c.call('inventory.unequip', { characterId: me.id, slot: intent.slot });
          if (intent.kind === 'salvage') return (await c.call('inventory.salvage', { characterId: me.id, itemId: itemOf(intent.uid) })).character;
          let v = me;
          for (const uid of intent.uids) v = await c.call('inventory.equip', { characterId: me.id, itemId: itemOf(uid) });
          return v;
        },
        (v) => v,
      ).then((v) => {
        if (v && h.alive()) h.reload();
      });
    },
    // V2（D-285）：強化的擲骰與扣材料只在伺服器
    roll: async (g) => {
      h.persist();
      const res = await legacyOp(
        captureLegacy(),
        ['items', 'wallet'],
        async (c, me) => {
          const it = me.items.find((i) => i.gear.uid === g.uid);
          if (!it) throw new Error('item not synced');
          return c.call('enhance.do', { characterId: me.id, itemId: it.id });
        },
        (r) => r.character,
        true,
      );
      if (!res || !h.alive()) return null;
      h.reload();
      const it = res.character.items.find((i) => i.gear.uid === g.uid);
      return { ok: res.ok, gear: (it?.gear as unknown as RtGear | undefined) ?? g };
    },
    // R3 插卡：規則與扣卡只在伺服器（離線版是本機的伺服器）
    cards: () => cleanCards(loadRecord(h.stage).cards),
    socket: async (g, cardId) => {
      h.persist();
      const v = await legacyOp(
        captureLegacy(),
        ['items'],
        async (c, me) => {
          const it = me.items.find((i) => i.gear.uid === g.uid);
          if (!it) throw new Error('item not synced');
          return c.call('card.socket', { characterId: me.id, itemId: it.id, cardId });
        },
        (x) => x,
        true,
      );
      if (!v || !h.alive()) return null;
      h.reload();
      return (v.items.find((i) => i.gear.uid === g.uid)?.gear as unknown as RtGear | undefined) ?? null;
    },
  };
}

/** 技能點面板的改動：先寫舊 key，再把意圖送給伺服器（同一份規則） */
export function saveSkills(stage: string, r: SkillRanks, v: string[], intent: SkillIntent): void {
  const before = captureLegacy();
  saveRecord(stage, { ...loadRecord(stage), skills: r, variants: v });
  void legacyOp(
    before,
    ['skills'],
    (c, me) =>
      intent.kind === 'add' ? c.call('skills.add', { characterId: me.id, skill: intent.skill }) : intent.kind === 'variant' ? c.call('skills.variant', { characterId: me.id, skill: intent.skill, idx: intent.idx }) : c.call('skills.reset', { characterId: me.id }),
    (x) => x,
  );
}
