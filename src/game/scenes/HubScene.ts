// 據點「燼火營地」（第四期 R1，design/28 §4）：標題 → 出發 → 這裡。每個 NPC 管一件事，面板沿用營火的（campPanels.ts）；
// 遠征隊長＝選關。圖還沒到（ART_REQUESTS R-030～），先用程式畫的攤位卡片：一個圓章字＋名字＋一行說明＋狀態。
import Phaser from 'phaser';
import { SFX } from '../../audio/sfx';
import { playMusic } from '../../audio/music';
import { characterCache } from '../../client/characterCache';
import { loadRoster } from '../../client/roster';
import { UNIQUE_IDS } from '../../core/battle/rt/gear';
import { t } from '../../i18n';
import { clickBackButton, setBackHandler } from '../backButton';
import { bagCtxFor, marketFor, saveBag, saveSkills, shopCtxFor, tradeFor, warehouseFor, type CampHost } from '../campPanels';
import { GAME_HEIGHT, GAME_WIDTH, TALL } from '../config';
import { lastMap, loadExpedition, markExpeditionSeen, type ExpeditionCard } from '../expedition';
import { fadeOutThen, TITLE_FONT, UI_FONT } from '../fx/feel';
import { loadMemories, MEMORIES } from '../memories';
import { forgetRank } from '../rankCache';
import { bonusOf, isUpgrade } from '../rtBag';
import { cleanBag, loadRecord, mapOpen, walletOf } from '../rtRecord';
import { coinOf } from '../rtShop';
import { cleanRanks, cleanVariants, skillPoints, usedPoints } from '../rtSkills';
import { getSettings, updateSettings } from '../settings';
import { loadWeapon, nextWeapon, saveWeapon, WEAPON_NAME } from '../weapon';
import { WORLD_MAPS, worldMap } from '../worldMaps';
import { playPrologue, prologueSeen } from '../ui/finale';
import { buildMemoryBook } from '../ui/memoryBook';
import { openCodexPanel } from '../ui/codexPanel';
import { openMarketPanel } from '../ui/marketPanel';
import { openRoster } from '../ui/rosterPanel';
import { openRtBagPanel } from '../ui/rtBagPanel';
import { openRtShopPanel } from '../ui/rtShopPanel';
import { openRtSkillPanel } from '../ui/rtSkillPanel';
import { openSettings } from '../ui/settingsPanel';
import { openTradePanel } from '../ui/tradePanel';
import { openWarehousePanel } from '../ui/warehousePanel';
import { openWeaponPick, weaponChosen } from '../ui/weaponPick';

/** 等級、行囊、技能點、錢包都存在第一張圖的紀錄裡（D-114 共用） */
const HOME = WORLD_MAPS[0]!.id;
const CW = 330;
const CH_MAX = 150;

interface Npc {
  id: string;
  seal: string;
  color: number;
  name: string;
  desc: string;
  badge?: string;
  open: () => void;
}

export class HubScene extends Phaser.Scene {
  private menu: Phaser.GameObjects.Container | null = null;
  private board: Phaser.GameObjects.Container | null = null;
  private busy = false;

  constructor() {
    super('Hub');
  }

  create(): void {
    this.menu = null;
    this.board = null;
    this.busy = false;
    playMusic('title');
    this.drawYard();
    setBackHandler(this, () => {
      if (this.menu) {
        clickBackButton(this.children.list);
        return 'handled';
      }
      this.go(() => this.scene.start('Title'));
      return 'handled';
    });
    this.cameras.main.fadeIn(400, 0, 0, 0);
    // 新存檔（D-134／D-150）：據點先播序章、選武器，再看到營地
    if (!prologueSeen()) {
      this.menu = playPrologue(this, () => {
        this.menu = null;
        if (weaponChosen()) return this.paint();
        this.menu = openWeaponPick(this, (w) => {
          saveWeapon(w);
          this.menu = null;
          this.paint();
        });
      });
    } else this.paint();
  }

  private get level(): number {
    return (import.meta.env.VITE_SERVER_URL ? characterCache.get()?.level : undefined) ?? loadRecord(HOME).level ?? 1;
  }

  private host(): CampHost {
    return { stage: HOME, persist: () => {}, alive: () => this.scene.isActive(), reload: () => {} };
  }

  /** 營地背景（程式畫：夜空、石地、營火光；正式圖見 ART_REQUESTS） */
  private drawYard(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(0x070912, 0x070912, 0x1a1020, 0x1a1020, 1).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    g.fillStyle(0x2a1a12, 0.55).fillEllipse(GAME_WIDTH / 2, 330, 760, 260);
    // R-030 營地背景圖到了就鋪滿（壓暗，卡片的字才清楚）
    if (this.textures.exists('bg_hub_camp')) {
      const bg = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_hub_camp');
      bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height)).setAlpha(0.55);
    }
    const glow = this.add.image(GAME_WIDTH / 2, 300, 'glow').setScale(4).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a4a);
    this.tweens.add({ targets: glow, alpha: 0.5, scale: 4.3, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.particles(GAME_WIDTH / 2, 330, 'ember', { x: { min: -40, max: 40 }, lifespan: { min: 1200, max: 2600 }, speedY: { min: -90, max: -40 }, speedX: { min: -15, max: 15 }, scale: { start: 0.7, end: 0 }, alpha: { start: 1, end: 0 }, frequency: 120, blendMode: Phaser.BlendModes.ADD, advance: 2000 });
  }

  /** 整個營地（面板關掉、換武器後重畫：狀態字要更新） */
  private paint(): void {
    this.board?.destroy();
    const cx = GAME_WIDTH / 2;
    const root = (this.board = this.add.container(0, 0));
    const rec = loadRecord(HOME);
    const lv = this.level;
    const w = loadWeapon();
    const coin = (import.meta.env.VITE_SERVER_URL ? characterCache.wallet('coin') : null) ?? coinOf(rec);
    const wal = walletOf(rec);
    root.add(this.add.text(cx, 64, t('hub.title'), { fontFamily: TITLE_FONT, fontSize: '52px', fontStyle: 'bold', color: '#ffe0a0', stroke: '#3a1a06', strokeThickness: 6 }).setOrigin(0.5));
    const who = this.add.text(cx, 124, t('hub.status', { lv, weapon: WEAPON_NAME[w] }), { fontFamily: UI_FONT, fontSize: '24px', color: '#e8dcc0' }).setOrigin(0.5);
    root.add(who);
    void loadRoster().then((r) => {
      const me = r?.characters.find((c) => c.id === r.activeId);
      if (me && who.active) who.setText(`${me.name}・${who.text}`);
    });
    root.add(this.add.text(cx, 160, t('hub.wallet', { coin, dust: wal.dust, crystal: wal.crystal }), { fontFamily: UI_FONT, fontSize: '21px', color: '#c8b890' }).setOrigin(0.5));

    // 遠征隊長（選關）：最大的一張，在營火前面
    const cards = loadExpedition(lv);
    const fresh = cards.some((c) => c.fresh);
    const first = !rec.runs && !(rec.bossKills ?? 0);
    const nextUp = cards.filter((c) => c.open).find((c) => !c.best) ?? cards.filter((c) => c.open).pop();
    const capY = 300 + Math.round(TALL * 0.15);
    const cap = this.add.container(cx, capY);
    const cg = this.add.graphics();
    cg.fillStyle(0x2a1606, 0.92).fillRoundedRect(-320, -78, 640, 156, 22);
    cg.lineStyle(4, 0xffd27a, 1).strokeRoundedRect(-320, -78, 640, 156, 22);
    cap.add(cg);
    cap.add(this.seal(-252, 0, '征', 0xffb35a, 50, 'captain'));
    cap.add(this.add.text(-180, -40, t('hub.captain'), { fontFamily: UI_FONT, fontSize: '22px', color: '#ffd27a' }).setOrigin(0, 0.5));
    cap.add(this.add.text(-180, 2, t('hub.depart'), { fontFamily: TITLE_FONT, fontSize: '40px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5));
    if (nextUp) cap.add(this.add.text(-180, 46, t(first ? 'hub.firstTrip' : 'hub.nextUp', { map: nextUp.name, lv: nextUp.levels }), { fontFamily: UI_FONT, fontSize: '22px', color: '#e8dcc0' }).setOrigin(0, 0.5));
    if (fresh || first) cap.add(this.bang(290, -64));
    cap.setSize(640, 156).setInteractive({ useHandCursor: true });
    cap.on('pointerdown', () => this.tap(() => this.openExpedition()));
    this.tweens.add({ targets: cap, scale: { from: 1, to: 1.025 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    root.add(cap);

    // 其他 NPC：兩欄
    const bag = cleanBag(rec);
    const up = bag.bag.filter((g) => isUpgrade(bag, g)).length;
    const pts = skillPoints(lv) - usedPoints(cleanRanks(rec.skills, lv));
    const owned = this.uniqueOwned();
    const npcs: Npc[] = [
      { id: 'shop', seal: '商', color: 0xffc85a, name: t('hub.npc.shop'), desc: t('hub.npc.shopDesc'), open: () => this.openShop() },
      { id: 'smith', seal: '鐵', color: 0x9ad0ff, name: t('hub.npc.smith'), desc: t('hub.npc.smithDesc'), badge: up ? `▲${up}` : undefined, open: () => this.openBag() },
      { id: 'skill', seal: '技', color: 0xc8a0ff, name: t('hub.npc.skill'), desc: t('hub.npc.skillDesc'), badge: pts > 0 ? `+${pts}` : undefined, open: () => this.openSkills() },
      { id: 'weapon', seal: '武', color: 0xffa07a, name: t('hub.npc.weapon'), desc: t('hub.npc.weaponDesc', { weapon: WEAPON_NAME[w] }), open: () => this.swapWeapon() },
      { id: 'market', seal: '拍', color: 0xffe08a, name: t('hub.npc.market'), desc: t('hub.npc.marketDesc'), open: () => this.openMarket() },
      { id: 'trade', seal: '交', color: 0x8ae0c0, name: t('hub.npc.trade'), desc: t('hub.npc.tradeDesc'), open: () => this.openTrade() },
      { id: 'vault', seal: '倉', color: 0xb8c0d0, name: t('hub.npc.vault'), desc: t('hub.npc.vaultDesc'), open: () => this.openVault() },
      { id: 'arena', seal: '鬥', color: 0xff7a6a, name: t('hub.npc.arena'), desc: t('hub.npc.arenaDesc'), open: () => this.go(() => this.scene.start('Pvp')) },
      { id: 'codex', seal: '鑑', color: 0xffb35a, name: t('hub.npc.codex'), desc: t('codex.menu', { n: owned.length, max: UNIQUE_IDS.length }), open: () => this.openCodex() },
      { id: 'memory', seal: '憶', color: 0xd8ccff, name: t('hub.npc.memory'), desc: `${loadMemories().length}/${MEMORIES.length}`, open: () => this.openMemory() },
    ];
    const top = capY + 78 + 36;
    // 長螢幕：卡片跟著變高（最多 CH_MAX），不要下面空一大塊
    const step = Math.min(CH_MAX + 16, Math.floor((GAME_HEIGHT - 130 - top) / Math.ceil(npcs.length / 2)));
    const ch = Math.min(CH_MAX, step - 14);
    npcs.forEach((n, i) => root.add(this.npcCard(cx + (i % 2 ? 1 : -1) * (CW / 2 + 8), top + Math.floor(i / 2) * step + ch / 2, n, ch)));

    // 最下面一排：角色、設定、回標題
    const by = GAME_HEIGHT - 60;
    const small = (x: number, label: string, fn: () => void): void => {
      const b = this.add.text(x, by, label, { fontFamily: UI_FONT, fontSize: '24px', color: '#ffffff', backgroundColor: '#2a2014' }).setOrigin(0.5).setPadding(22, 12, 22, 12).setInteractive({ useHandCursor: true });
      b.on('pointerdown', () => this.tap(fn));
      root.add(b);
    };
    small(cx - 220, t('hub.roster'), () => this.openRosterPanel());
    small(cx, t('hub.settings'), () => {
      this.busy = true;
      void openSettings(this).then(() => {
        this.busy = false;
      });
    });
    small(cx + 220, t('hub.toTitle'), () => this.go(() => this.scene.start('Title')));
  }

  /** NPC 的圓章：有立繪（R-031～，`npc_hub_<id>`）就放立繪頭像，沒有就寫一個字 */
  private seal(x: number, y: number, ch: string, color: number, r: number, id: string): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x0a0608, 0.9).fillCircle(0, 0, r);
    g.lineStyle(3, color, 1).strokeCircle(0, 0, r).lineStyle(1, color, 0.5).strokeCircle(0, 0, r - 6);
    c.add(g);
    const key = `npc_hub_${id}`;
    if (this.textures.exists(key)) {
      const im = this.add.image(0, 0, key);
      im.setScale(((r - 4) * 2) / Math.max(im.width, im.height));
      c.add(im);
      return c;
    }
    c.add(this.add.text(0, 0, ch, { fontFamily: TITLE_FONT, fontSize: `${Math.round(r * 1.05)}px`, fontStyle: 'bold', color: `#${color.toString(16).padStart(6, '0')}` }).setOrigin(0.5));
    return c;
  }

  private bang(x: number, y: number): Phaser.GameObjects.Text {
    const b = this.add.text(x, y, '!', { fontFamily: UI_FONT, fontSize: '36px', fontStyle: '900', color: '#1a0f08', backgroundColor: '#ffd27a' }).setOrigin(0.5).setPadding(16, 2, 16, 2);
    this.tweens.add({ targets: b, y: y - 8, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return b;
  }

  private npcCard(x: number, y: number, n: Npc, h: number): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x12101a, 0.9).fillRoundedRect(-CW / 2, -h / 2, CW, h, 16);
    g.lineStyle(2, n.color, 0.55).strokeRoundedRect(-CW / 2, -h / 2, CW, h, 16);
    c.add(g);
    const r = Math.min(34, h / 2 - 12);
    c.add(this.seal(-CW / 2 + r + 14, 0, n.seal, n.color, r, n.id));
    const tx = -CW / 2 + r * 2 + 28;
    c.add(this.add.text(tx, -16, n.name, { fontFamily: UI_FONT, fontSize: '27px', fontStyle: '700', color: '#ffffff' }).setOrigin(0, 0.5));
    c.add(this.add.text(tx, 20, n.desc, { fontFamily: UI_FONT, fontSize: '19px', color: '#b8b0a0', wordWrap: { width: CW / 2 - tx - 12, useAdvancedWrap: true } }).setOrigin(0, 0.5));
    if (n.badge) c.add(this.add.text(CW / 2 - 14, -h / 2 + 14, n.badge, { fontFamily: UI_FONT, fontSize: '20px', fontStyle: '700', color: '#0a1a0e', backgroundColor: '#8affb0' }).setOrigin(1, 0).setPadding(8, 2, 8, 2));
    c.setSize(CW, h).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => this.tap(n.open));
    return c;
  }

  private tap(fn: () => void): void {
    if (this.busy || this.menu) return;
    SFX.confirm();
    fn();
    // 面板開著時把營地藏起來（面板是半透明的，底下的卡片會透出來）；關掉時 paint() 重畫
    if (this.menu) this.board?.setVisible(false);
  }

  private go(fn: () => void): void {
    if (this.busy) return;
    this.busy = true;
    fadeOutThen(this, 400, fn);
  }

  /** 面板關掉：回到營地（重畫狀態） */
  private closed = (): void => {
    this.menu?.destroy();
    this.menu = null;
    this.paint();
  };

  private uniqueOwned(): string[] {
    const st = cleanBag(loadRecord(HOME));
    const have = [...st.bag, ...Object.values(st.equip)].map((g) => g?.unique);
    return UNIQUE_IDS.filter((id) => have.includes(id));
  }

  /** 行商的貨：上次去的地圖那一區（開放的才算；沒有就第一張） */
  private region(): string {
    const l = lastMap();
    return l && mapOpen(l) ? l : HOME;
  }

  private openShop(): void {
    this.menu = openRtShopPanel(this, shopCtxFor(this.host(), this.level, this.region(), { onMarket: () => this.openMarket(), onTrade: () => this.openTrade(), onWarehouse: () => this.openVault() }), this.closed);
  }
  private openMarket(): void {
    this.menu?.destroy();
    const coin = () => coinOf(loadRecord(HOME));
    this.menu = openMarketPanel(this, { ops: marketFor(this.host()), bag: () => cleanBag(loadRecord(HOME)), coin, coinBefore: coin() }, this.closed);
  }
  private openTrade(): void {
    this.menu?.destroy();
    this.menu = openTradePanel(this, tradeFor(this.host()), this.closed);
  }
  private openVault(): void {
    this.menu?.destroy();
    this.menu = openWarehousePanel(this, warehouseFor(this.host()), this.closed);
  }
  private openBag(): void {
    const st = cleanBag(loadRecord(HOME));
    this.menu = openRtBagPanel(
      this,
      st,
      () => {
        const b = bonusOf(cleanBag(loadRecord(HOME)));
        return t('hub.bagStats', { lv: this.level, atk: b.atk, hp: b.hp, def: b.def });
      },
      (s) => saveBag(HOME, s),
      this.closed,
      bagCtxFor(this.host(), () => true),
    );
  }
  private openSkills(): void {
    const lv = this.level;
    const rec = loadRecord(HOME);
    const ranks = cleanRanks(rec.skills, lv);
    this.menu = openRtSkillPanel(this, ranks, cleanVariants(rec.variants, ranks), lv, (r, v, intent) => saveSkills(HOME, r, v, intent), this.closed, loadWeapon(), {
      ids: getSettings().autoSkills,
      change: (ids) => {
        updateSettings({ autoSkills: ids });
      },
    });
  }
  private openCodex(): void {
    this.menu = openCodexPanel(this, loadWeapon(), this.uniqueOwned(), this.region(), this.closed);
  }
  private openMemory(): void {
    this.menu = buildMemoryBook(this, this.closed);
  }
  private openRosterPanel(): void {
    this.busy = true;
    void openRoster(this).then((switched) => {
      this.busy = false;
      if (switched) {
        forgetRank();
        this.go(() => this.scene.restart());
      }
    });
  }

  /** 武器架：長劍 → 長弓 → 法杖（下次出發生效） */
  private swapWeapon(): void {
    saveWeapon(nextWeapon(loadWeapon()));
    this.paint();
    const msg = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, t(`hub.weaponTip.${loadWeapon()}`), { fontFamily: UI_FONT, fontSize: '26px', color: '#ffffff', stroke: '#000', strokeThickness: 6, align: 'center' }).setOrigin(0.5).setDepth(60);
    this.tweens.add({ targets: msg, y: msg.y - 30, alpha: 0, delay: 1300, duration: 500, onComplete: () => msg.destroy() });
  }

  /** 遠征隊長：每張地圖一張卡片，點開放的就出發 */
  private openExpedition(): void {
    const cards = loadExpedition(this.level);
    markExpeditionSeen();
    const last = lastMap();
    const cx = GAME_WIDTH / 2;
    const root = this.add.container(0, 0).setDepth(900);
    root.add(this.add.rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x04030a, 0.985).setInteractive());
    root.add(this.add.text(cx, 80, t('hub.expedition'), { fontFamily: TITLE_FONT, fontSize: '44px', fontStyle: 'bold', color: '#ffd27a' }).setOrigin(0.5));
    root.add(this.add.text(cx, 132, t('hub.expeditionHint'), { fontFamily: UI_FONT, fontSize: '21px', color: '#c8b890' }).setOrigin(0.5));
    const top = 180;
    const h = Math.min(230, Math.floor((GAME_HEIGHT - top - 150) / cards.length) - 14);
    cards.forEach((c, i) => root.add(this.mapCard(cx, top + i * (h + 14) + h / 2, c, h, c.id === last)));
    const back = this.add.text(cx, GAME_HEIGHT - 80, t('hub.back'), { fontFamily: UI_FONT, fontSize: '28px', fontStyle: '700', color: '#ffffff', backgroundColor: '#3a2a14' }).setOrigin(0.5).setPadding(36, 14, 36, 14).setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => {
      SFX.confirm();
      this.closed();
    });
    root.add(back);
    this.menu = root;
  }

  private mapCard(x: number, y: number, c: ExpeditionCard, h: number, last: boolean): Phaser.GameObjects.Container {
    const W = 660;
    const box = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(c.open ? 0x1e140a : 0x101014, 0.95).fillRoundedRect(-W / 2, -h / 2, W, h, 18);
    g.lineStyle(last ? 4 : 2, c.open ? 0xffd27a : 0x5a5a6a, last ? 1 : 0.6).strokeRoundedRect(-W / 2, -h / 2, W, h, 18);
    box.add(g);
    const L = -W / 2 + 26;
    const dim = c.open ? '#e8dcc0' : '#7a7f90';
    const nm = this.add.text(L, -h / 2 + 30, c.name, { fontFamily: TITLE_FONT, fontSize: '36px', fontStyle: 'bold', color: c.open ? '#ffffff' : '#8a8fa0' }).setOrigin(0, 0.5);
    box.add(nm);
    box.add(this.add.text(W / 2 - 24, -h / 2 + 30, c.levels, { fontFamily: UI_FONT, fontSize: '24px', fontStyle: '700', color: c.under ? '#ff9a7a' : '#ffd27a' }).setOrigin(1, 0.5));
    // 遠征（R2 小樣本，D-421）：有 survivor 的圖點卡片＝遠征，右下角留「自由探索」
    const run = c.open && !!worldMap(c.id)?.make().survivor;
    const lines = [run ? t('hub.card.run') : t('hub.card.boss', { boss: c.boss, time: c.time })];
    if (!c.open) lines.push(t('hub.card.lock', { lock: c.lock }));
    else if (c.best) lines.push(t('hub.card.best', { best: c.best }));
    else lines.push(t('hub.card.none'));
    if (c.under) lines.push(t('hub.card.under'));
    box.add(this.add.text(L, -h / 2 + 64, lines.join('\n'), { fontFamily: UI_FONT, fontSize: '22px', color: dim, lineSpacing: 8, wordWrap: { width: W - 60, useAdvancedWrap: true } }).setOrigin(0, 0));
    if (c.fresh) box.add(this.bang(L + nm.width + 30, -h / 2 + 30));
    if (run) {
      const ex = this.add.text(W / 2 - 20, h / 2 - 26, t('hub.card.explore'), { fontFamily: UI_FONT, fontSize: '22px', fontStyle: '700', color: '#ffffff', backgroundColor: '#2a3a24' }).setOrigin(1, 0.5).setPadding(16, 8, 16, 8).setInteractive({ useHandCursor: true });
      ex.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        SFX.confirm();
        this.go(() => this.scene.start('RtBattle', { stage: c.id, bot: '' }));
      });
      box.add(ex);
    } else if (last && c.open) box.add(this.add.text(W / 2 - 24, h / 2 - 24, t('hub.card.last'), { fontFamily: UI_FONT, fontSize: '19px', color: '#ffd27a' }).setOrigin(1, 0.5));
    box.setSize(W, h).setInteractive({ useHandCursor: true });
    box.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      SFX.confirm();
      if (!c.open) {
        this.tweens.add({ targets: box, x: x + 8, duration: 50, yoyo: true, repeat: 2, onComplete: () => box.setX(x) });
        return;
      }
      this.go(() => this.scene.start('RtBattle', { stage: c.id, bot: '', run }));
    });
    return box;
  }
}

