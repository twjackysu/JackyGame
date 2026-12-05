// 據點「燼火營地」（第四期 R1，design/28 §4）：標題 → 出發 → 這裡。每個 NPC 管一件事，面板沿用營火的（campPanels.ts）；
// 遠征隊長＝選關。12/3 Jacky：「太像選單」→ 改成走得動的營地（D-422）：點地面／WASD 走過去，靠近 NPC 下面出現「對話」鈕
// （兩個都在附近＝離主角近的優先），點 NPC 本人＝走過去並打開。NPC 有立繪（npc_hub_<id>）就放立繪圓章，沒有就寫一個字。
import Phaser from 'phaser';
import { SFX } from '../../audio/sfx';
import { playMusic } from '../../audio/music';
import { characterCache } from '../../client/characterCache';
import { loadRoster } from '../../client/roster';
import { UNIQUE_IDS } from '../../core/battle/rt/gear';
import { cleanCards } from '../../core/battle/rt/cards';
import { RUN_DIFF, runDiffLootPct, type RunDiff } from '../../core/battle/rt/effects';
import { t } from '../../i18n';
import { clickBackButton, setBackHandler } from '../backButton';
import { bagCtxFor, marketFor, saveBag, saveSkills, shopCtxFor, tradeFor, warehouseFor, type CampHost } from '../campPanels';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { lastMap, loadExpedition, markExpeditionSeen, type ExpeditionCard } from '../expedition';
import { fadeOutThen, TITLE_FONT, UI_FONT } from '../fx/feel';
import { loadMemories, MEMORIES } from '../memories';
import { forgetRank } from '../rankCache';
import { bonusOf, isUpgrade } from '../rtBag';
import { cleanBag, loadRecord, mapOpen, walletOf } from '../rtRecord';
import { coinOf } from '../rtShop';
import { cleanRanks, cleanVariants, skillPoints, usedPoints } from '../rtSkills';
import { getSettings, updateSettings } from '../settings';
import { heroKey, loadWeapon, nextWeapon, saveWeapon, WEAPON_NAME } from '../weapon';
import { WORLD_MAPS, worldMap } from '../worldMaps';
import { playPrologue, prologueSeen } from '../ui/finale';
import { buildMemoryBook } from '../ui/memoryBook';
import { openCodexPanel } from '../ui/codexPanel';
import { openBestiaryPanel } from '../ui/bestiaryPanel';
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
/** 走路速度（像素／秒）、靠近多少算「在旁邊」 */
const WALK = { speed: 400, talkR: 150 } as const;
/**
 * 營地是一張比螢幕大的地圖（D-427，Jacky 12/3「不要全部擠在一個畫面、至少看起來像 2.5D」）：背景圖放到 1440 寬（兩個螢幕寬），
 * 鏡頭跟著主角捲；越上面（越遠）的人越小、越暗，靠近營火的被火光照暖。營火在背景圖的 48%／28% 處。
 */
const YARD = { w: 1440, fire: { u: 0.48, v: 0.28 }, y0: 640, pad: 70 } as const;
/** 遠近：y 越大（越靠近鏡頭）越大 */
const persp = (y: number, h: number): number => Phaser.Math.Clamp(0.74 + (0.42 * (y - YARD.y0)) / Math.max(1, h - YARD.y0), 0.7, 1.16);

interface Npc {
  id: string;
  seal: string;
  color: number;
  name: string;
  desc: string;
  badge?: string;
  open: () => void;
  /** 站的位置（paint 時算好） */
  x?: number;
  y?: number;
  tag?: Phaser.GameObjects.Text;
}

export class HubScene extends Phaser.Scene {
  private menu: Phaser.GameObjects.Container | null = null;
  private board: Phaser.GameObjects.Container | null = null;
  private busy = false;
  private npcs: Npc[] = [];
  private hero: Phaser.GameObjects.Image | null = null;
  private goal: { x: number; y: number; npc?: Npc } | null = null;
  private near: Npc | null = null;
  private talk: Phaser.GameObjects.Container | null = null;
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private heroAt = { x: GAME_WIDTH / 2, y: 0 };
  /** 整個營地（背景＋人）：自己移動當作鏡頭（面板都是畫在螢幕座標上的，不能動主鏡頭） */
  private world: Phaser.GameObjects.Container | null = null;
  private actors: Phaser.GameObjects.Container | null = null;
  private heroShadow: Phaser.GameObjects.Ellipse | null = null;
  private marks: { n: Npc; t: Phaser.GameObjects.Text }[] = [];
  private yardH = GAME_HEIGHT;
  private fire = { x: GAME_WIDTH / 2, y: 300 };
  private area = { x0: 70, x1: YARD.w - 70, y0: YARD.y0, y1: GAME_HEIGHT };

  constructor() {
    super('Hub');
  }

  create(): void {
    this.menu = null;
    this.board = null;
    this.busy = false;
    this.hero = null;
    this.goal = null;
    this.near = null;
    this.heroAt = { x: GAME_WIDTH / 2, y: 0 };
    this.actors = null;
    this.heroShadow = null;
    this.marks = [];
    playMusic('title');
    const kb = this.input.keyboard;
    if (kb) this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,ENTER') as Record<string, Phaser.Input.Keyboard.Key>;
    // 點地面（或按住拖）＝走過去；點到 NPC 由 NPC 自己處理
    const walkTo = (p: Phaser.Input.Pointer): void => {
      if (this.menu || this.busy || !this.hero) return;
      if (p.y < 190 || p.y > GAME_HEIGHT - 130) return; // 上面的狀態列、下面的按鈕列不算地面
      const w = this.world!;
      this.goal = { x: Phaser.Math.Clamp(p.x - w.x, this.area.x0, this.area.x1), y: Phaser.Math.Clamp(p.y - w.y, this.area.y0, this.area.y1) };
    };
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (!over.length) walkTo(p);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.isDown && this.goal && !this.goal.npc) walkTo(p);
    });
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

  /** 營地地面（D-427）：背景圖放大成一張比螢幕大的地圖；遠處罩一層夜霧、營火的光、到處飄的螢火蟲 */
  private drawYard(): void {
    const w = (this.world = this.add.container(0, 0));
    const g = this.add.graphics();
    w.add(g);
    if (this.textures.exists('bg_hub_camp')) {
      const bg = this.add.image(0, 0, 'bg_hub_camp').setOrigin(0, 0);
      const sc = YARD.w / bg.width;
      bg.setScale(sc);
      this.yardH = Math.max(GAME_HEIGHT, Math.round(bg.height * sc));
      w.add(bg);
      this.fire = { x: Math.round(YARD.w * YARD.fire.u), y: Math.round(bg.height * sc * YARD.fire.v) };
    } else {
      // 沒有圖：一大塊被火光照到的地面（只是讓人看得懂哪裡能走）
      this.yardH = Math.max(GAME_HEIGHT, 2100);
      g.fillGradientStyle(0x0c1410, 0x0c1410, 0x1a2418, 0x1a2418, 1).fillRect(0, 0, YARD.w, this.yardH);
      this.fire = { x: YARD.w / 2, y: 590 };
    }
    this.area = { x0: YARD.pad, x1: YARD.w - YARD.pad, y0: YARD.y0, y1: this.yardH - 260 }; // 下面留給按鈕列（鏡頭到底時人不會被擋住）
    // 遠處（上面）罩一層藍黑的夜霧：越遠越看不清楚＝有縱深
    const fog = this.add.graphics();
    fog.fillGradientStyle(0x060812, 0x060812, 0x060812, 0x060812, 0.7, 0.7, 0, 0).fillRect(0, 0, YARD.w, this.fire.y + 120);
    // 地圖四邊壓暗（走到邊上知道到底了）
    fog.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.75, 0.75).fillRect(0, this.yardH - 260, YARD.w, 260);
    fog.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.6, 0, 0.6, 0).fillRect(0, 0, 140, this.yardH);
    fog.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0.6, 0, 0.6).fillRect(YARD.w - 140, 0, 140, this.yardH);
    w.add(fog);
    const { x: fx, y: fy } = this.fire;
    const glow = this.add.image(fx, fy, 'glow').setScale(7).setAlpha(0.32).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a4a);
    this.tweens.add({ targets: glow, alpha: 0.46, scale: 7.4, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    w.add(glow);
    w.add(this.add.particles(fx, fy + 40, 'ember', { x: { min: -50, max: 50 }, lifespan: { min: 1400, max: 3000 }, speedY: { min: -110, max: -50 }, speedX: { min: -20, max: 20 }, scale: { start: 0.8, end: 0 }, alpha: { start: 1, end: 0 }, frequency: 90, blendMode: Phaser.BlendModes.ADD, advance: 2000 }));
    // 螢火蟲：整張地圖慢慢飄
    w.add(this.add.particles(0, 0, 'spark', { x: { min: 80, max: YARD.w - 80 }, y: { min: fy, max: this.yardH - 120 }, lifespan: { min: 3000, max: 6000 }, speedX: { min: -14, max: 14 }, speedY: { min: -18, max: 6 }, scale: { start: 0.5, end: 0.1 }, alpha: { start: 0, end: 0.9, ease: 'Sine.easeInOut' }, tint: 0xd8ff9a, frequency: 260, blendMode: Phaser.BlendModes.ADD, advance: 6000 }));
  }

  /** 火光：離營火越近越暖、越遠越冷（2.5D 的光源） */
  private lit(x: number, y: number): number {
    const d = Phaser.Math.Clamp(Math.hypot(x - this.fire.x, (y - this.fire.y) * 1.4) / 900, 0, 1);
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0xffe2c0), Phaser.Display.Color.ValueToColor(0x8a94b8), 100, Math.round(d * 100));
    return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
  }

  /** 整個營地（面板關掉、換武器後重畫：狀態字要更新） */
  private paint(): void {
    this.board?.destroy();
    this.actors?.destroy();
    const cx = GAME_WIDTH / 2;
    // 上面一條漸層壓暗（狀態字看得清楚）、下面一條（按鈕列）
    const root = (this.board = this.add.container(0, 0).setDepth(100));
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.75, 0.75, 0, 0).fillRect(0, 0, GAME_WIDTH, 230);
    shade.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.7, 0.7).fillRect(0, GAME_HEIGHT - 240, GAME_WIDTH, 240);
    root.add(shade);
    const actors = (this.actors = this.add.container(0, 0));
    this.world!.add(actors);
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

    // 遠征隊長（選關）：營火正前方
    const cards = loadExpedition(lv);
    const fresh = cards.some((c) => c.fresh);
    const first = !rec.runs && !(rec.bossKills ?? 0);
    const nextUp = cards.filter((c) => c.open).find((c) => !c.best) ?? cards.filter((c) => c.open).pop();
    const bag = cleanBag(rec);
    const up = bag.bag.filter((g) => isUpgrade(bag, g)).length;
    const pts = skillPoints(lv) - usedPoints(cleanRanks(rec.skills, lv));
    const owned = this.uniqueOwned();
    const capDesc = nextUp ? t(first ? 'hub.firstTrip' : 'hub.nextUp', { map: nextUp.name, lv: nextUp.levels }) : t('hub.depart');
    const npcs: Npc[] = [
      { id: 'shop', seal: '商', color: 0xffc85a, name: t('hub.npc.shop'), desc: t('hub.npc.shopDesc'), open: () => this.openShop() },
      { id: 'smith', seal: '鐵', color: 0x9ad0ff, name: t('hub.npc.smith'), desc: t('hub.npc.smithDesc'), badge: up ? `▲${up}` : undefined, open: () => this.openBag() },
      { id: 'captain', seal: '征', color: 0xffb35a, name: t('hub.captain'), desc: capDesc, badge: fresh || first ? '!' : undefined, open: () => this.openExpedition() },
      { id: 'skill', seal: '技', color: 0xc8a0ff, name: t('hub.npc.skill'), desc: t('hub.npc.skillDesc'), badge: pts > 0 ? `+${pts}` : undefined, open: () => this.openSkills() },
      { id: 'weapon', seal: '武', color: 0xffa07a, name: t('hub.npc.weapon'), desc: t('hub.npc.weaponDesc', { weapon: WEAPON_NAME[w] }), open: () => this.swapWeapon() },
      { id: 'market', seal: '拍', color: 0xffe08a, name: t('hub.npc.market'), desc: t('hub.npc.marketDesc'), open: () => this.openMarket() },
      { id: 'trade', seal: '交', color: 0x8ae0c0, name: t('hub.npc.trade'), desc: t('hub.npc.tradeDesc'), open: () => this.openTrade() },
      { id: 'vault', seal: '倉', color: 0xb8c0d0, name: t('hub.npc.vault'), desc: t('hub.npc.vaultDesc'), open: () => this.openVault() },
      { id: 'arena', seal: '鬥', color: 0xff7a6a, name: t('hub.npc.arena'), desc: t('hub.npc.arenaDesc'), open: () => this.go(() => this.scene.start('Pvp')) },
      { id: 'codex', seal: '鑑', color: 0xffb35a, name: t('hub.npc.codex'), desc: t('hub.npc.codexDesc', { n: owned.length, max: UNIQUE_IDS.length, mem: loadMemories().length, memMax: MEMORIES.length }), open: () => this.openLibrary('codex') },
    ];
    // 站位（地圖座標，D-427）：行商、鐵匠在營火兩側的帳篷前，隊長在火前；往下走才會看到其他人，最遠的兩個在地圖最下面
    const { y0, y1 } = this.area;
    const fx = this.fire.x;
    const at = (f: number): number => Math.round(y0 + (y1 - y0) * f);
    const spots: [number, number][] = [[fx - 300, at(0.05)], [fx + 320, at(0.07)], [fx, at(0.16)], [230, at(0.33)], [YARD.w - 230, at(0.33)], [330, at(0.62)], [fx, at(0.52)], [YARD.w - 330, at(0.62)], [260, at(0.93)], [YARD.w - 260, at(0.93)]];
    this.npcs = npcs;
    npcs.forEach((n, i) => {
      [n.x, n.y] = spots[i]!;
      actors.add(this.npcFigure(n));
    });
    // 主角：第一次站在隊長前面；面板關掉重畫時留在原地
    if (!this.heroAt.y) this.heroAt = { x: fx, y: at(0.27) };
    const hk = heroKey(w, (k) => this.textures.exists(k));
    this.heroShadow = this.add.ellipse(this.heroAt.x, this.heroAt.y, 90, 26, 0x000000, 0.45);
    actors.add(this.heroShadow);
    this.hero = this.add.image(this.heroAt.x, this.heroAt.y, hk).setOrigin(0.5, 0.92);
    actors.add(this.hero);
    this.placeHero();
    this.talk = null;
    this.near = null;
    // 畫面外的 NPC 有事（!、▲、+點數）：畫面邊上一個小箭頭指過去
    this.marks = npcs.filter((n) => n.badge).map((n) => {
      const m = this.add.text(0, 0, '', { fontFamily: UI_FONT, fontSize: '20px', fontStyle: '700', color: '#1a0f08', backgroundColor: '#ffd27a' }).setOrigin(0.5).setPadding(10, 4, 10, 4).setVisible(false);
      root.add(m);
      return { n, t: m };
    });
    this.follow(1);
    if (first) root.add(this.add.text(GAME_WIDTH / 2, 200, t('hub.walkHint'), { fontFamily: UI_FONT, fontSize: '21px', color: '#e8dcc0', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(5000));

    // 最下面一排：角色、設定、回標題
    const by = GAME_HEIGHT - 60;
    const small = (x: number, label: string, fn: () => void): void => {
      const b = this.add.text(x, by, label, { fontFamily: UI_FONT, fontSize: '24px', color: '#ffffff', backgroundColor: '#2a2014' }).setOrigin(0.5).setPadding(22, 12, 22, 12).setInteractive({ useHandCursor: true });
      b.on('pointerdown', () => this.tap(fn));
      b.setDepth(7000);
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
    root.sort('depth');
    actors.sort('depth');
  }

  /** 主角的大小、影子、火光跟著位置走 */
  private placeHero(): void {
    const h = this.hero!;
    const s = persp(h.y, this.yardH);
    h.setScale((150 * s) / h.height).setDepth(h.y).setTint(this.lit(h.x, h.y));
    this.heroShadow?.setPosition(h.x, h.y + 2).setScale(s).setDepth(h.y - 1);
  }

  /** 鏡頭跟著主角（移動整個營地容器）；k＝這一幀追上多少（1＝直接到位） */
  private follow(k: number): void {
    const w = this.world;
    const h = this.hero;
    if (!w || !h) return;
    const tx = -Phaser.Math.Clamp(h.x - GAME_WIDTH / 2, 0, YARD.w - GAME_WIDTH);
    const ty = -Phaser.Math.Clamp(h.y - GAME_HEIGHT * 0.56, 0, this.yardH - GAME_HEIGHT);
    w.x += (tx - w.x) * k;
    w.y += (ty - w.y) * k;
    // 畫面外有事的 NPC：邊上的箭頭
    const top = 230;
    const bot = GAME_HEIGHT - 250;
    for (const { n, t: m } of this.marks) {
      const sx = n.x! + w.x;
      const sy = n.y! - 60 + w.y;
      const off = sx < 20 || sx > GAME_WIDTH - 20 || sy < top || sy > bot;
      m.setVisible(off);
      if (!off) continue;
      const ax = Phaser.Math.Clamp(sx, 70, GAME_WIDTH - 70);
      const ay = Phaser.Math.Clamp(sy, top, bot);
      const arrow = sx < 20 ? '◀' : sx > GAME_WIDTH - 20 ? '▶' : sy < top ? '▲' : '▼';
      m.setText(arrow === '◀' || arrow === '▲' ? `${arrow} ${n.name} ${n.badge}` : `${n.name} ${n.badge} ${arrow}`).setPosition(ax, ay);
    }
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

  /** 站著的 NPC：腳下影子、立繪圓章（或一個字）、頭上名字牌；點本人＝走過去打開 */
  private npcFigure(n: Npc): Phaser.GameObjects.Container {
    const s = persp(n.y!, this.yardH);
    const c = this.add.container(n.x!, n.y!).setDepth(n.y!).setScale(s);
    const sh = this.add.graphics();
    sh.fillStyle(0x000000, 0.45).fillEllipse(0, 6, 120, 32);
    c.add(sh);
    // 全身立繪（`npc_body_<id>`，ART_REQUESTS R-034～）到了就站在地上；還沒到就先用頭像圓章（D-427）
    const body = `npc_body_${n.id}`;
    let head = -122;
    if (this.textures.exists(body)) {
      const im = this.add.image(0, 8, body).setOrigin(0.5, 1);
      im.setScale(230 / im.height).setTint(this.lit(n.x!, n.y!));
      if (n.x! > this.fire.x) im.setFlipX(true); // 面向營火
      // 呼吸：只拉高一點點（腳不動）
      this.tweens.add({ targets: im, scaleY: im.scaleY * 1.015, duration: 1400 + ((n.x! * 7) % 600), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      c.add(im);
      head = -250;
    } else {
      const seal = this.seal(0, -60, n.seal, n.color, 56, n.id);
      for (const o of seal.list) if (o instanceof Phaser.GameObjects.Image) o.setTint(this.lit(n.x!, n.y!));
      this.tweens.add({ targets: seal, y: -64, duration: 1300 + ((n.x! * 7) % 600), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      c.add(seal);
    }
    const tag = this.add.text(0, head, n.name, { fontFamily: UI_FONT, fontSize: '23px', fontStyle: '700', color: '#ffffff', backgroundColor: 'rgba(10,6,8,0.75)' }).setOrigin(0.5).setPadding(10, 3, 10, 3);
    n.tag = tag;
    c.add(tag);
    if (n.badge === '!') c.add(this.bang(0, head - 48));
    else if (n.badge) c.add(this.add.text(58, head + 26, n.badge, { fontFamily: UI_FONT, fontSize: '20px', fontStyle: '700', color: '#0a1a0e', backgroundColor: '#8affb0' }).setOrigin(0.5).setPadding(8, 2, 8, 2));
    c.setSize(140, -head + 20).setInteractive(new Phaser.Geom.Rectangle(-70, head, 140, -head + 20), Phaser.Geom.Rectangle.Contains);
    c.on('pointerdown', () => {
      if (this.menu || this.busy) return;
      this.goal = { x: n.x!, y: n.y! + 70 * s, npc: n };
    });
    return c;
  }

  /** 每一幀：走路、找最近的 NPC、更新「對話」鈕 */
  update(_t: number, dms: number): void {
    const h = this.hero;
    if (!h || !h.active || this.menu || this.busy) return;
    const k = this.keys;
    const kx = (k.D?.isDown || k.RIGHT?.isDown ? 1 : 0) - (k.A?.isDown || k.LEFT?.isDown ? 1 : 0);
    const ky = (k.S?.isDown || k.DOWN?.isDown ? 1 : 0) - (k.W?.isDown || k.UP?.isDown ? 1 : 0);
    let dx = 0;
    let dy = 0;
    if (kx || ky) {
      this.goal = null;
      [dx, dy] = [kx, ky];
    } else if (this.goal) {
      dx = this.goal.x - h.x;
      dy = this.goal.y - h.y;
    }
    const d = Math.hypot(dx, dy);
    const stepPx = (WALK.speed * Math.min(dms, 50)) / 1000;
    if (d > 0.5) {
      const m = this.goal && !(kx || ky) ? Math.min(stepPx, d) : stepPx;
      // 往上（遠）走得慢一點：看起來是在往畫面裡走
      const vy = (dy / d) * m * persp(h.y, this.yardH);
      let nx = Phaser.Math.Clamp(h.x + (dx / d) * m, this.area.x0, this.area.x1);
      let ny = Phaser.Math.Clamp(h.y + vy, this.area.y0, this.area.y1);
      // 營火不能踩進去：推到火堆外圈
      const fdx = nx - this.fire.x;
      const fdy = (ny - (this.fire.y + 60)) * 1.8;
      const fd = Math.hypot(fdx, fdy);
      if (fd < 130) [nx, ny] = [this.fire.x + (fdx / (fd || 1)) * 130, this.fire.y + 60 + ((fdy || 1) / (fd || 1)) * (130 / 1.8)];
      h.x = nx;
      h.y = ny;
      if (Math.abs(dx) > 2) h.setFlipX(dx > 0);
      this.placeHero();
      this.actors?.sort('depth'); // 走到 NPC 後面就被擋住（容器裡照 depth 排）
      h.setAngle(Math.sin(this.time.now / 70) * 4);
    } else h.setAngle(0);
    this.follow(Math.min(1, dms / 140));
    this.heroAt = { x: h.x, y: h.y };
    // 走到點過的 NPC 旁邊：直接打開
    if (this.goal?.npc && Math.hypot(this.goal.x - h.x, this.goal.y - h.y) < 6) {
      const n = this.goal.npc;
      this.goal = null;
      h.setAngle(0);
      this.tap(n.open);
      return;
    }
    if (this.goal && !this.goal.npc && d <= 0.5) this.goal = null;
    // 最近的 NPC（在 talkR 內）：名字牌亮起來、下面出現「對話」鈕
    let best: Npc | null = null;
    let bd: number = WALK.talkR;
    for (const n of this.npcs) {
      const dd = Math.hypot(n.x! - h.x, (n.y! + 50 * persp(n.y!, this.yardH) - h.y) * 1.3);
      if (dd < bd) [best, bd] = [n, dd];
    }
    if (best !== this.near) {
      this.near?.tag?.setColor('#ffffff').setScale(1);
      this.near = best;
      this.talk?.destroy();
      this.talk = null;
      if (best) {
        best.tag?.setColor('#ffd27a').setScale(1.12);
        this.talk = this.talkButton(best);
        this.board?.add(this.talk);
      }
    }
    if (this.near && ((k.SPACE && Phaser.Input.Keyboard.JustDown(k.SPACE)) || (k.ENTER && Phaser.Input.Keyboard.JustDown(k.ENTER)))) this.tap(this.near.open);
  }

  /** 下面的「對話」鈕：誰、做什麼 */
  private talkButton(n: Npc): Phaser.GameObjects.Container {
    const c = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT - 168).setDepth(6000);
    const bg = this.add.graphics();
    bg.fillStyle(0x2a1606, 0.95).fillRoundedRect(-300, -46, 600, 92, 20).lineStyle(3, 0xffd27a, 1).strokeRoundedRect(-300, -46, 600, 92, 20);
    c.add(bg);
    c.add(this.add.text(-270, -14, `▶ ${t('hub.talk', { name: n.name })}`, { fontFamily: UI_FONT, fontSize: '28px', fontStyle: '700', color: '#ffffff' }).setOrigin(0, 0.5));
    c.add(this.add.text(-270, 22, n.desc, { fontFamily: UI_FONT, fontSize: '20px', color: '#e8dcc0' }).setOrigin(0, 0.5));
    c.setSize(600, 92).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => this.tap(n.open));
    return c;
  }

  private tap(fn: () => void): void {
    if (this.busy || this.menu) return;
    SFX.confirm();
    fn();
    // 面板開著時把營地藏起來（面板是半透明的，底下的卡片會透出來）；關掉時 paint() 重畫
    if (this.menu) {
      this.board?.setVisible(false);
      this.actors?.setVisible(false);
    }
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

  /** 收過的卡（R3）：收藏裡的＋插在行囊與身上裝備的 */
  private cardsOwned(): Set<string> {
    const rec = loadRecord(HOME);
    const st = cleanBag(rec);
    return new Set([...Object.keys(cleanCards(rec.cards)), ...[...st.bag, ...Object.values(st.equip)].flatMap((g) => g?.cards ?? [])]);
  }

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
      { ...bagCtxFor(this.host(), () => true), tab: 'equip' },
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
  /**
   * 圖書館（D-423，Jacky 12/3「圖書館應該要分類」）：上面三個分頁——效果圖鑑／怪物／前世的記憶；
   * 每頁是原本的面板（往下讓出 LIB_PAD 給分頁列），換頁＝關掉重開那一頁。
   */
  private openLibrary(tab: 'codex' | 'beast' | 'memory'): void {
    const PAD = 64;
    const root = this.add.container(0, 0).setDepth(1850);
    const page = tab === 'codex' ? openCodexPanel(this, loadWeapon(), this.uniqueOwned(), this.region(), this.closed, PAD) : tab === 'beast' ? openBestiaryPanel(this, this.closed, PAD, this.cardsOwned()) : buildMemoryBook(this, this.closed, PAD);
    root.add(page);
    (['codex', 'beast', 'memory'] as const).forEach((k, i) => {
      const on = k === tab;
      const b = this.add.text(GAME_WIDTH / 2 + (i - 1) * 230, 40, t(`lib.tab.${k}`), { fontFamily: UI_FONT, fontSize: '26px', fontStyle: '700', color: on ? '#1a0f08' : '#e8dcc0', backgroundColor: on ? '#ffd27a' : '#2a2014' }).setOrigin(0.5).setPadding(20, 8, 20, 8).setInteractive({ useHandCursor: true });
      b.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        if (on) return;
        SFX.uiTap();
        root.destroy();
        this.menu = null;
        this.openLibrary(k);
      });
      root.add(b);
    });
    this.menu = root;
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
    root.add(this.diffBar(cx, 196));
    const top = 296;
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

  /**
   * 遠征難度（R4，D-433）：三顆按鈕（怪物數量／生命／攻擊），點一下 0→1→2→0；下面寫戰利品加成。
   * 選了記在設定（每台裝置一份），只影響遠征（自由探索不吃）。
   */
  private diffBar(cx: number, y: number): Phaser.GameObjects.Container {
    const box = this.add.container(0, 0);
    const keys: (keyof RunDiff)[] = ['count', 'hp', 'dmg'];
    const W = 206;
    const note = this.add.text(cx, y + 62, '', { fontFamily: UI_FONT, fontSize: '20px', color: '#c8b890' }).setOrigin(0.5);
    const paint = (): void => {
      const d = getSettings().runDiff;
      const pct = runDiffLootPct(d);
      note.setText(pct ? t('hub.diff.loot', { pct }) : t('hub.diff.none'));
      note.setColor(pct ? '#ffd27a' : '#c8b890');
    };
    keys.forEach((k, i) => {
      const x = cx + (i - 1) * (W + 16);
      const g = this.add.graphics();
      const label = this.add.text(x, y, '', { fontFamily: UI_FONT, fontSize: '22px', fontStyle: '700', color: '#ffffff', align: 'center', lineSpacing: 2 }).setOrigin(0.5);
      const draw = (): void => {
        const n = getSettings().runDiff[k];
        g.clear();
        g.fillStyle(n ? 0x3a1a10 : 0x1e140a, 0.95).fillRoundedRect(x - W / 2, y - 36, W, 72, 14);
        g.lineStyle(2, n ? 0xff9a6a : 0x6a5a40, 0.9).strokeRoundedRect(x - W / 2, y - 36, W, 72, 14);
        label.setText(`${t(`hub.diff.${k}`)}\n${'◆'.repeat(n)}${'◇'.repeat(RUN_DIFF.max - n)}`);
        label.setColor(n ? '#ffc8a0' : '#e8dcc0');
      };
      draw();
      const hit = this.add.zone(x, y, W, 72).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        SFX.uiTap();
        const d = getSettings().runDiff;
        updateSettings({ runDiff: { ...d, [k]: (d[k] + 1) % (RUN_DIFF.max + 1) } });
        draw();
        paint();
      });
      box.add([g, label, hit]);
    });
    paint();
    box.add(note);
    return box;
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
    const lines = [run ? t('hub.card.run', { boss: c.boss }) : t('hub.card.boss', { boss: c.boss, time: c.time })];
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
      this.go(() => this.scene.start('RtBattle', { stage: c.id, bot: '', run, ...(run ? { runDiff: getSettings().runDiff } : {}) }));
    });
    return box;
  }
}

