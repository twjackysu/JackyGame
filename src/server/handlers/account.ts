// account.get／export／import（設定裡的「匯出／匯入存檔」）
import { ApiError } from '../../net/protocol';
import type { CharacterView, ExportBlob, WeaponView } from '../../net/views';
import type { HandlerTable } from '../router';
import { accountView, characterView } from '../views';
import { createCharacter, deleteCharacter } from './build';
import { ensureAccount } from './common';
import { WAREHOUSE_MAX, warehouseOwner } from '../../core/meta/roster';
import { cleanCards } from '../../core/battle/rt/cards';

export const EXPORT_VERSION = 1;
const MAX_CHARACTERS = 3;
const whRows = async (ctx: Parameters<HandlerTable['account.get']>[0]) => (await ctx.r.items.listByOwner(warehouseOwner(ctx.accountId))).filter((i) => i.location === 'warehouse');
const MAX_ITEMS = 200;

export const accountHandlers: Pick<HandlerTable, 'account.get' | 'account.export' | 'account.import'> = {
  'account.get': async (ctx) => accountView(await ensureAccount(ctx)),

  'account.export': async (ctx) => {
    const acc = await ensureAccount(ctx);
    const chars: (CharacterView & { story: Record<string, string>; pvpRating?: number })[] = [];
    for (const c of await ctx.r.characters.listByAccount(ctx.accountId)) chars.push({ ...(await characterView(ctx.r, c)), story: c.story, ...(c.pvpRating === undefined ? {} : { pvpRating: c.pvpRating }) });
    const blob: ExportBlob = { format: 'jackygame-save', version: EXPORT_VERSION, exportedAt: ctx.clock.now(), data: { account: [accountView(acc)], characters: chars, warehouse: (await whRows(ctx)).map((i) => ({ pos: i.pos, bound: i.bound, gear: i.gear })) } };
    return blob;
  },

  'account.import': async (ctx, p) => {
    if (!ctx.local) throw new ApiError('rejected', 'import is local only');
    const b = p?.blob;
    if (!b || b.format !== 'jackygame-save' || b.version !== EXPORT_VERSION || !b.data || !Array.isArray(b.data.characters)) throw new ApiError('bad_request', 'not a save file');
    const chars = b.data.characters as Partial<CharacterView & { story: Record<string, string>; pvpRating: number }>[];
    if (chars.length > MAX_CHARACTERS) throw new ApiError('bad_request', 'too many characters');
    const acc = await ensureAccount(ctx);
    for (const c of await ctx.r.characters.listByAccount(ctx.accountId)) await deleteCharacter(ctx, c.id);
    for (const it of await whRows(ctx)) await ctx.r.items.delete(it.id);
    const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
    const rec = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    let first: string | undefined;
    for (const [i, c] of chars.entries()) {
      const items = (Array.isArray(c.items) ? c.items : []).slice(0, MAX_ITEMS).filter((it) => it && typeof it.location === 'string' && it.gear && typeof it.gear === 'object');
      const w = rec(c.wallet) as Record<string, unknown>;
      const made = await createCharacter(
        ctx,
        {
          slot: i,
          name: typeof c.name === 'string' ? c.name.slice(0, 16) : '旅人',
          weapon: (['sword', 'bow', 'staff'] as WeaponView[]).includes(c.weapon as WeaponView) ? (c.weapon as WeaponView) : 'sword',
          level: Math.max(1, num(c.level, 1)),
          xp: num(c.xp),
          stats: rec(c.stats) as Record<string, number>,
          skills: c.skills ?? null,
          variants: c.variants ?? null,
          bounty: c.bounty ?? null,
          shop: c.shop ?? null,
          maps: rec(c.maps) as CharacterView['maps'],
          story: rec(c.story) as Record<string, string>,
          cards: cleanCards(c.cards),
          // 拍賣所／交易中的物品匯入後回到行囊（掛單不跟著匯出）
          items: items.map((it) => ({ location: it.location === 'bag' || it.location.startsWith('equip:') ? it.location : 'bag', pos: num(it.pos), bound: !!it.bound, gear: it.gear })),
          wallet: { coin: num(w.coin), dust: num(w.dust), crystal: num(w.crystal) },
          // 段位分（第 146 輪起匯出）；只有本機能匯入，夾在合理範圍
          ...(typeof c.pvpRating === 'number' && Number.isFinite(c.pvpRating) ? { pvpRating: Math.min(5000, Math.max(1, Math.floor(c.pvpRating))) } : {}),
        },
        'import',
      );
      first ??= made.id;
    }
    // 倉庫（D-302）：舊版匯出檔沒有這一欄
    const wh = (Array.isArray(b.data.warehouse) ? b.data.warehouse : []) as { pos?: unknown; bound?: unknown; gear?: unknown }[];
    for (const [i, it] of wh.slice(0, WAREHOUSE_MAX).entries())
      if (it && it.gear && typeof it.gear === 'object' && !Array.isArray(it.gear))
        await ctx.r.items.save({ id: ctx.ids.next('itm'), ownerId: warehouseOwner(ctx.accountId), location: 'warehouse', pos: num(it.pos, i), bound: !!it.bound, gear: it.gear as Record<string, unknown>, createdAt: ctx.clock.now(), version: 0 });
    const next = { ...acc, activeCharacterId: first };
    if (!first) delete next.activeCharacterId;
    await ctx.r.accounts.put(next);
    await ctx.r.audit.add({ accountId: ctx.accountId, action: 'account.import', detail: JSON.stringify({ characters: chars.length, exportedAt: b.exportedAt }), at: ctx.clock.now() });
    return accountView(next);
  },
};
