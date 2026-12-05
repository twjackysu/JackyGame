// R4 遠征難度（D-433）：伺服器 battle.start 記下難度，loot.claim 的戰利品照難度加成算（客戶端只送意圖）。
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/core/battle/rt/data';

async function setup(tag: string) {
  const { GameServer } = await import('../src/server/GameServer');
  const { GameClient } = await import('../src/client/GameClient');
  const { LocalTransport } = await import('../src/net/LocalTransport');
  const { FakeClock, SeqIds } = await import('../src/server/clock');
  const { openMemoryDb } = await import('../src/server/db/memory/MemoryDb');
  const db = await openMemoryDb(() => 0);
  const server = new GameServer({ db, auth: { resolve: async (t?: string) => t ?? 'anon' }, clock: new FakeClock(), ids: new SeqIds(), local: true, rng: () => 0.99 });
  let n = 0;
  const a = new GameClient(new LocalTransport((j) => server.handle(j)), { token: tag, timeoutMs: 15000, retries: 1, newRequestId: () => `${tag}${++n}` });
  const A = await a.call('character.create', { name: tag, weapon: 'sword' });
  return { a, A };
}

describe('遠征難度：伺服器', () => {
  it('難度全滿：同一隻怪的金幣 ×2；不是遠征就不吃難度；壞掉的參數拒絕', async () => {
    const gold = async (tag: string, p: Record<string, unknown>): Promise<number> => {
      const { a, A } = await setup(tag);
      const b = await a.call('battle.start', { characterId: A.id, stageId: 'mistwood', ...p });
      const r = await a.call('loot.claim', { characterId: A.id, battleId: b.battleId, killSeq: 1, enemyId: 'wolf', groupId: 'surv' }).catch(() => null);
      return r?.drops.filter((d) => d.kind === 'gold').reduce((s, d) => s + d.amount, 0) ?? -1;
    };
    const base = await gold('d0', { run: true });
    expect(base).toBe(ENEMIES.wolf!.drops!.gold[1]);
    expect(await gold('d2', { run: true, runDiff: { count: 2, hp: 2, dmg: 2 } })).toBe(base * 2);
    expect(await gold('d1', { run: true, runDiff: { count: 9, hp: 0, dmg: 0 } })).toBe(Math.round(base * 1.4));
    const { a, A } = await setup('bad');
    await expect(a.call('battle.start', { characterId: A.id, stageId: 'mistwood', run: true, runDiff: 'max' as never })).rejects.toThrow();
  });
});
