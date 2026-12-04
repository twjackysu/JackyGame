// R3 怪物卡片（D-430）：每種怪一張、插卡規則、同名不疊加、掉落、存檔來回。
import { describe, expect, it } from 'vitest';
import { CARDS, CARD_IDS, addCard, cardDropPct, cardSlots, cleanCards, equippedCards, rollCard, socketCard } from '../src/core/battle/rt/cards';
import { ENEMIES } from '../src/core/battle/rt/data';
import { gearLines, gearStats, genGear, isGear } from '../src/core/battle/rt/gear';
import { cardOfDrop, rollEnemyLoot } from '../src/core/battle/rt/loot';
import { stageDef } from '../src/core/battle/rt/maps/world';
import { fromLegacy, toLegacy } from '../src/server/legacy';
import { mirrorRecord } from '../src/client/legacyMirror';

describe('怪物卡片：資料', () => {
  it('四張大地圖會出現、會掉東西的怪都有一張卡', () => {
    for (const id of ['mistwood', 'thornvale', 'emberrift', 'starfall']) {
      const st = stageDef(id)!;
      const ids = new Set([...st.enemies.map((e) => e.enemyId), ...(st.spawnGroups ?? []).map((g) => g.enemyId)]);
      for (const e of ids) if (ENEMIES[e]?.drops) expect(CARDS[e], `${id}:${e}`).toBeDefined();
    }
    expect(CARD_IDS.length).toBeGreaterThanOrEqual(20);
  });
  it('掉落機率：小怪 < 精英 < 首領；深夜、詞綴更高', () => {
    expect(cardDropPct('wolf')).toBeLessThan(cardDropPct('alpha_wolf'));
    expect(cardDropPct('alpha_wolf')).toBeLessThan(cardDropPct('wolf_king'));
    expect(cardDropPct('wolf', { night: true })).toBeGreaterThan(cardDropPct('wolf'));
    expect(cardDropPct('not_a_monster')).toBe(0);
  });
});

describe('怪物卡片：插卡', () => {
  const rare = genGear(11, 3, 6);
  const leg = genGear(11, 5, 6);
  it('孔數：傳說 2、其他 1；收藏裡要有；同名不能插兩張在同一件', () => {
    expect(cardSlots(rare)).toBe(1);
    expect(cardSlots(leg)).toBe(2);
    const book = addCard(addCard({}, 'wolf', 2), 'wolf_pup');
    expect(socketCard(rare, {}, 'wolf')).toEqual({ err: 'no_card' });
    const a = socketCard(rare, book, 'wolf');
    if (!('gear' in a)) throw new Error('should socket');
    expect(a.gear.cards).toEqual(['wolf']);
    expect(a.book.wolf).toBe(1);
    expect(socketCard(a.gear, a.book, 'wolf_pup')).toEqual({ err: 'full' });
    const l1 = socketCard(leg, a.book, 'wolf');
    if (!('gear' in l1)) throw new Error('should socket');
    expect(l1.book.wolf).toBeUndefined();
    expect(socketCard(l1.gear, addCard(l1.book, 'wolf'), 'wolf')).toEqual({ err: 'dup' });
    const l2 = socketCard(l1.gear, l1.book, 'wolf_pup');
    if (!('gear' in l2)) throw new Error('should socket');
    expect(l2.gear.cards).toEqual(['wolf', 'wolf_pup']);
    expect(isGear(l2.gear)).toBe(true);
    expect(gearLines(l2.gear).filter((x) => x.startsWith('◆')).length).toBe(2);
  });
  it('數值：身上同名卡只算一次', () => {
    const w = { ...genGear(3, 2, 4, { slot: 'weapon' }), cards: ['wolf'] };
    const r = { ...genGear(3, 2, 4, { slot: 'ring' }), cards: ['wolf'] };
    const base = gearStats([{ ...w, cards: undefined }, { ...r, cards: undefined }]);
    expect(gearStats([w, r]).atk).toBe(base.atk + CARDS.wolf!.value);
    expect(equippedCards([w, r])).toEqual(['wolf']);
  });
  it('讀檔檢查：不認識的卡、孔數超過、重複都擋掉；收藏只收認識的正整數', () => {
    const g = genGear(5, 3, 4);
    expect(isGear({ ...g, cards: ['nope'] })).toBe(false);
    expect(isGear({ ...g, cards: ['wolf', 'wolf_pup'] })).toBe(false);
    expect(isGear({ ...genGear(5, 5, 4), cards: ['wolf', 'wolf'] })).toBe(false);
    expect(cleanCards({ wolf: 2, nope: 3, wolf_pup: -1, alpha_wolf: 1.5 })).toEqual({ wolf: 2 });
    expect(cleanCards('x')).toEqual({});
  });
});

describe('怪物卡片：掉落與存檔', () => {
  it('擲骰抽一次亂數；掉了以 CARD_IDS 索引 + 1 放在地上', () => {
    expect(rollCard('wolf', {}, () => 0)).toBe('wolf');
    expect(rollCard('wolf', {}, () => 0.5)).toBeNull();
    const got: string[] = [];
    rollEnemyLoot({ stageId: 'mistwood', defId: 'wolf', groupId: stageDef('mistwood')!.spawnGroups!.find((g) => g.enemyId === 'wolf')!.id, night: false, fury: false, affix: false, firstKill: false }, () => 0, (k, a) => {
      if (k === 'card') got.push(cardOfDrop(a)!);
    });
    expect(got).toEqual(['wolf']);
  });
  it('舊 key ↔ 角色 ↔ 鏡像：收藏帶得過去', () => {
    const snap = { jg_rt_mistwood: JSON.stringify({ level: 3, cards: { wolf: 2, junk: 1 } }) };
    const L = fromLegacy(snap);
    expect(L.cards).toEqual({ wolf: 2 });
    const back = toLegacy({ ...L, cards: L.cards });
    expect(JSON.parse(back.jg_rt_mistwood!).cards).toEqual({ wolf: 2 });
    expect(fromLegacy({ jg_rt_mistwood: '{}' }).cards).toEqual({});
    const m = mirrorRecord({ level: 3 }, { id: 'c', slot: 0, name: 'x', weapon: 'sword', level: 3, xp: 0, wallet: { coin: 0, dust: 0, crystal: 0 }, stats: {}, skills: null, variants: null, bounty: null, shop: null, maps: {}, items: [], cards: { wolf_pup: 1 } });
    expect(m.cards).toEqual({ wolf_pup: 1 });
  });
});

describe('怪物卡片：伺服器 loot.claim', () => {
  it('伺服器擲到卡片 → 進角色的收藏、回給客戶端卡片 id；角色畫面看得到', async () => {
    const { GameServer } = await import('../src/server/GameServer');
    const { GameClient } = await import('../src/client/GameClient');
    const { LocalTransport } = await import('../src/net/LocalTransport');
    const { FakeClock, SeqIds } = await import('../src/server/clock');
    const { openMemoryDb } = await import('../src/server/db/memory/MemoryDb');
    const db = await openMemoryDb(() => 0);
    const server = new GameServer({ db, auth: { resolve: async (t?: string) => t ?? 'anon' }, clock: new FakeClock(), ids: new SeqIds(), local: true, rng: () => 0 });
    let n = 0;
    const a = new GameClient(new LocalTransport((j) => server.handle(j)), { token: 'card', timeoutMs: 15000, retries: 1, newRequestId: () => `c${++n}` });
    const A = await a.call('character.create', { name: '卡片', weapon: 'sword' });
    const b = await a.call('battle.start', { characterId: A.id, stageId: 'mistwood' });
    const g = stageDef('mistwood')!.spawnGroups!.find((x) => x.enemyId === 'wolf' && !x.nightOnly)!;
    const r = await a.call('loot.claim', { characterId: A.id, battleId: b.battleId, killSeq: 1, enemyId: 'wolf', groupId: g.id });
    const c = r.drops.find((d) => d.kind === 'card');
    expect(c?.card).toBe('wolf');
    expect(r.character.cards).toEqual({ wolf: 1 });
  });
});

describe('怪物卡片：伺服器 card.socket', () => {
  it('收藏扣一張、裝備多一張；沒有的卡、同名、孔滿都拒絕', async () => {
    const { GameServer } = await import('../src/server/GameServer');
    const { GameClient } = await import('../src/client/GameClient');
    const { LocalTransport } = await import('../src/net/LocalTransport');
    const { FakeClock, SeqIds } = await import('../src/server/clock');
    const { openMemoryDb } = await import('../src/server/db/memory/MemoryDb');
    const db = await openMemoryDb(() => 0);
    const server = new GameServer({ db, auth: { resolve: async (t?: string) => t ?? 'anon' }, clock: new FakeClock(), ids: new SeqIds(), local: true, rng: () => 0 });
    let n = 0;
    const a = new GameClient(new LocalTransport((j) => server.handle(j)), { token: 'sock', timeoutMs: 15000, retries: 1, newRequestId: () => `s${++n}` });
    const leg = genGear(9, 5, 6, { slot: 'body' });
    const snap = { jg_rt_mistwood: JSON.stringify({ level: 3, bag: [leg], cards: { wolf: 2, wolf_pup: 1 } }) };
    await a.call('migrate.legacy', { snapshot: snap });
    const me = (await a.call('character.list', {}))[0]!;
    const item = me.items.find((i) => (i.gear as { uid: string }).uid === leg.uid)!;
    const v = await a.call('card.socket', { characterId: me.id, itemId: item.id, cardId: 'wolf' });
    expect((v.items.find((i) => i.id === item.id)!.gear as { cards: string[] }).cards).toEqual(['wolf']);
    expect(v.cards).toEqual({ wolf: 1, wolf_pup: 1 });
    await expect(a.call('card.socket', { characterId: me.id, itemId: item.id, cardId: 'wolf' })).rejects.toThrow();
    await expect(a.call('card.socket', { characterId: me.id, itemId: item.id, cardId: 'alpha_wolf' })).rejects.toThrow();
    const v2 = await a.call('card.socket', { characterId: me.id, itemId: item.id, cardId: 'wolf_pup' });
    expect(v2.cards).toEqual({ wolf: 1 });
  });
});
