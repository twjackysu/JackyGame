// 怪物圖鑑（D-423，Jacky 12/3「圖書館應該要分類」）：每張地圖會出現哪些怪、Boss 是誰。還沒開放的地圖寫「？？？」。
// 只有顯示：怪的名字、出現在哪都讀關卡資料（core）。R3：每隻怪是一張卡（收過＝卡框色＋數值；沒收過＝灰色、寫掉落機率）。
import Phaser from 'phaser';
import { SFX } from '../../audio/sfx';
import { ENEMIES } from '../../core/battle/rt/data';
import { CARDS, CARD_IDS, CARD_ROLE_COLOR, cardDropPct, cardText } from '../../core/battle/rt/cards';
import type { StageDefinition } from '../../core/battle/rt/types';
import { t } from '../../i18n';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TITLE_FONT, UI_FONT } from '../fx/feel';
import { mapOpen } from '../rtRecord';
import { WORLD_MAPS } from '../worldMaps';

const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
const fmtPct = (p: number): string => (p >= 1 ? `${Math.round(p * 10) / 10}%` : `${p}%`);

/** 一張圖的怪：Boss、平常的、深夜才有的（照出現順序、不重複） */
export function bestiaryOf(st: StageDefinition): { boss: string[]; normal: string[]; night: string[] } {
  const boss = st.enemies.map((e) => e.enemyId).filter((id) => ENEMIES[id]?.boss);
  const normal: string[] = [];
  const night: string[] = [];
  const add = (id: string | undefined, nightOnly?: boolean): void => {
    if (!id || !ENEMIES[id] || ENEMIES[id]!.boss || normal.includes(id) || night.includes(id)) return;
    (nightOnly ? night : normal).push(id);
  };
  for (const g of st.spawnGroups ?? []) add(g.enemyId, g.nightOnly);
  for (const row of st.survivor?.roster ?? []) for (const id of row) add(id);
  add(st.survivor?.eliteId);
  add(st.riot?.enemyId);
  add(st.riot?.eliteId);
  add(st.hiddenElite?.enemyId);
  return { boss, normal, night };
}

/** owned：收過的卡（收藏裡的＋插在身上、行囊裡裝備上的） */
export function openBestiaryPanel(scene: Phaser.Scene, onClose: () => void, pad = 0, owned: ReadonlySet<string> = new Set()): Phaser.GameObjects.Container {
  const cx = GAME_WIDTH / 2;
  const root = scene.add.container(0, 0).setDepth(1850);
  const shade = scene.add.rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x06040a, 0.94).setInteractive();
  root.add(shade);
  const top = 90 + pad;
  root.add(scene.add.text(cx, top, t('lib.beastTitle'), { fontFamily: TITLE_FONT, fontSize: '42px', color: '#ffd27a', stroke: '#2a1404', strokeThickness: 6 }).setOrigin(0.5));
  root.add(scene.add.text(cx, top + 48, t('lib.beastSub', { n: CARD_IDS.filter((id) => owned.has(id)).length, max: CARD_IDS.length }), { fontFamily: UI_FONT, fontSize: '20px', color: '#c8b890' }).setOrigin(0.5));
  const name = (id: string): string => ENEMIES[id]?.name ?? id;
  const blockH = Math.min(230, Math.floor((GAME_HEIGHT - top - 190) / WORLD_MAPS.length));
  WORLD_MAPS.forEach((wm, i) => {
    const y = top + 90 + i * blockH;
    const open = mapOpen(wm.id);
    const g = scene.add.graphics();
    g.fillStyle(open ? 0x1e140a : 0x101014, 0.95).fillRoundedRect(cx - 330, y, 660, blockH - 14, 14);
    g.lineStyle(2, open ? 0xffd27a : 0x4a4a5a, open ? 0.7 : 0.5).strokeRoundedRect(cx - 330, y, 660, blockH - 14, 14);
    root.add(g);
    root.add(scene.add.text(cx - 306, y + 16, open ? wm.name : '？？？', { fontFamily: TITLE_FONT, fontSize: '30px', color: open ? wm.color : '#6a6a7a' }).setOrigin(0, 0));
    if (!open) return;
    const b = bestiaryOf(wm.make());
    // 一隻怪一張小卡（4 欄）：Boss 在前、深夜的標「夜」
    const ids = [...b.boss, ...b.normal, ...b.night];
    const cw = 156;
    const ch = Math.min(64, Math.floor((blockH - 74) / Math.ceil(ids.length / 4)) - 6);
    ids.forEach((id, k) => {
      const x = cx - 318 + (k % 4) * (cw + 4);
      const yy = y + 58 + Math.floor(k / 4) * (ch + 6);
      const cd = CARDS[id];
      const has = owned.has(id);
      const col = cd ? CARD_ROLE_COLOR[cd.role] : 0x555566;
      const cg = scene.add.graphics();
      cg.fillStyle(has ? 0x1a1420 : 0x121216, 1).fillRoundedRect(x, yy, cw, ch, 8);
      cg.lineStyle(has ? 3 : 2, has ? col : 0x3a3a48, 1).strokeRoundedRect(x, yy, cw, ch, 8);
      root.add(cg);
      const night = b.night.includes(id) ? '・夜' : '';
      const sub = !cd ? '' : has ? cardText(id) : t('lib.cardDrop', { p: fmtPct(cardDropPct(id)) });
      root.add(scene.add.text(x + 10, yy + ch / 2, `${name(id)}${night}\n${sub}`, { fontFamily: UI_FONT, fontSize: ch < 56 ? '16px' : '18px', color: has ? hex(col) : '#8a8a9a', lineSpacing: 2, fixedWidth: cw - 14 }).setOrigin(0, 0.5));
    });
  });
  root.add(scene.add.text(cx, GAME_HEIGHT - 44, t('bless.listClose'), { fontFamily: UI_FONT, fontSize: '20px', color: '#8a8270' }).setOrigin(0.5));
  const openedAt = Date.now();
  shade.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
    ev.stopPropagation();
    if (Date.now() - openedAt < 250) return;
    SFX.uiTap();
    onClose();
  });
  return root;
}
