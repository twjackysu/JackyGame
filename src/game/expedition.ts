// 遠征隊長的選關卡片（第四期 R1，design/28 §4）：每張地圖一張，寫適合等級、Boss、預估時間、最佳紀錄、解鎖條件。
// 純函式 expeditionCards() 有測試；讀存檔的 loadExpedition() 包一層。
import { WORLD_MAPS, prevMap, type WorldMap } from './worldMaps';
import { fmtSec, loadRecord, mapOpen, nightUnlocked, type RtRecord } from './rtRecord';
import { chapterSeen } from './chapters';

export interface MapProgress {
  open: boolean;
  /** 這張圖自己的紀錄（Boss 討伐、最快、暴怒、深夜） */
  rec: RtRecord;
  /** 選關畫面看過這張開放的圖了沒（看過就不再掛「!」） */
  seen: boolean;
}

export interface ExpeditionCard {
  id: string;
  name: string;
  boss: string;
  /** 適合等級（例：「Lv 6–9」） */
  levels: string;
  /** 預估時間（例：「5–10 分鐘」） */
  time: string;
  /** 最佳紀錄一行；還沒打倒過 Boss＝空字串 */
  best: string;
  open: boolean;
  /** 沒開放：差什麼（「在霧語森林打倒霧角狼王後開放」）；開放了＝空字串 */
  lock: string;
  /** 新開放、還沒去過：卡片和隊長頭上掛「!」 */
  fresh: boolean;
  /** 等級低於建議等級（卡片上寫「建議先升級」） */
  under: boolean;
  /** 只寫「？？？」（再往後、還沒輪到的圖不劇透名字） */
  hidden: boolean;
}

export function levelRange(m: WorldMap): string {
  const lo = m.recLevel ?? 1;
  const nx = m.next ? WORLD_MAPS.find((x) => x.id === m.next) : undefined;
  return nx?.recLevel ? `Lv ${lo}–${nx.recLevel - 1}` : `Lv ${lo}+`;
}

export function expeditionCards(prog: Readonly<Record<string, MapProgress>>, level: number): ExpeditionCard[] {
  let lockedShown = false;
  return WORLD_MAPS.map((m, i) => {
    const p = prog[m.id] ?? { open: i === 0, rec: {}, seen: false };
    const kills = p.rec.bossKills ?? 0;
    const pv = prevMap(m.id);
    // 第 101 輪（D-249）的規則照舊：只有「下一張」要開放的圖寫名字，更後面的寫「？？？」
    const hidden = !p.open && lockedShown;
    if (!p.open) lockedShown = true;
    const rr = p.rec.runRec?.[m.id];
    const run = rr ? [rr.best ? `遠征最快 ${fmtSec(rr.best)}` : '', `本局最高 Lv${rr.lv}`].filter(Boolean).join('・') : '';
    const best = !kills
      ? run
      : [run, `討伐 ${kills} 次`, p.rec.bestBossSec && !rr ? `最快 ${fmtSec(p.rec.bestBossSec)}` : '', p.rec.furyKills ? `暴怒 ${p.rec.furyKills} 次` : '', nightUnlocked(p.rec) ? '深夜已開' : ''].filter(Boolean).join('・');
    return {
      id: m.id,
      name: hidden ? '？？？' : m.name,
      boss: hidden ? '？？？' : m.boss,
      levels: levelRange(m),
      time: `${m.estMin[0]}–${m.estMin[1]} 分鐘`,
      best,
      open: p.open,
      lock: p.open ? '' : hidden ? (m.postGame ? '通關之後開放' : '先開放前一張地圖') : pv ? `在${pv.name}打倒${pv.boss}後開放` : '尚未開放',
      fresh: p.open && i > 0 && !p.seen && !kills,
      under: p.open && !kills && level < (m.recLevel ?? 1),
      hidden,
    };
  });
}

const seenKey = (id: string) => `jg_map_seen_${id}`;
function storageGet(k: string): string | null {
  try {
    return globalThis.localStorage?.getItem(k) ?? null;
  } catch {
    return null;
  }
}

/** 讀存檔 → 卡片（第一張圖永遠算看過） */
export function loadExpedition(level: number): ExpeditionCard[] {
  const prog: Record<string, MapProgress> = {};
  WORLD_MAPS.forEach((m, i) => {
    prog[m.id] = { open: mapOpen(m.id), rec: loadRecord(m.id), seen: i === 0 || storageGet(seenKey(m.id)) === '1' || chapterSeen(m.id) };
  });
  return expeditionCards(prog, level);
}

/** 選關畫面打開過 → 開放的圖都算看過（「!」只亮到第一次打開選關為止） */
export function markExpeditionSeen(): void {
  for (const m of WORLD_MAPS) {
    if (!mapOpen(m.id)) continue;
    try {
      globalThis.localStorage?.setItem(seenKey(m.id), '1');
    } catch {
      /* 無痕模式：略過 */
    }
  }
}

/** 上次玩的大地圖（第 63 輪，RtBattleScene 寫）；選關卡片亮金框 */
export function lastMap(): string | null {
  return storageGet('jg_last_map');
}
