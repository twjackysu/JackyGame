// 怪物圖鑑（D-423，Jacky 12/3「圖書館應該要分類」）：每張地圖會出現哪些怪、Boss 是誰。還沒開放的地圖寫「？？？」。
// 只有顯示：怪的名字、出現在哪都讀關卡資料（core）；R3 的怪物卡片會接在這一頁（已收集／未收集）。
import Phaser from 'phaser';
import { SFX } from '../../audio/sfx';
import { ENEMIES } from '../../core/battle/rt/data';
import type { StageDefinition } from '../../core/battle/rt/types';
import { t } from '../../i18n';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TITLE_FONT, UI_FONT } from '../fx/feel';
import { mapOpen } from '../rtRecord';
import { WORLD_MAPS } from '../worldMaps';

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

export function openBestiaryPanel(scene: Phaser.Scene, onClose: () => void, pad = 0): Phaser.GameObjects.Container {
  const cx = GAME_WIDTH / 2;
  const root = scene.add.container(0, 0).setDepth(1850);
  const shade = scene.add.rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x06040a, 0.94).setInteractive();
  root.add(shade);
  const top = 90 + pad;
  root.add(scene.add.text(cx, top, t('lib.beastTitle'), { fontFamily: TITLE_FONT, fontSize: '42px', color: '#ffd27a', stroke: '#2a1404', strokeThickness: 6 }).setOrigin(0.5));
  root.add(scene.add.text(cx, top + 48, t('lib.beastSub'), { fontFamily: UI_FONT, fontSize: '20px', color: '#c8b890' }).setOrigin(0.5));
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
    const lines = [
      t('lib.beastBoss', { names: b.boss.map(name).join('、') }),
      t('lib.beastNormal', { names: b.normal.map(name).join('、') }),
      ...(b.night.length ? [t('lib.beastNight', { names: b.night.map(name).join('、') })] : []),
    ];
    root.add(scene.add.text(cx - 306, y + 60, lines.join('\n'), { fontFamily: UI_FONT, fontSize: '21px', color: '#e8dcc0', lineSpacing: 6, wordWrap: { width: 610, useAdvancedWrap: true } }).setOrigin(0, 0));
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
