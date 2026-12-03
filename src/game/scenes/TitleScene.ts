import Phaser from 'phaser';
import { fadeOutThen } from '../fx/feel';
import { openSettings } from '../ui/settingsPanel';
import { openRoster } from '../ui/rosterPanel';
import { loadRoster } from '../../client/roster';
import { forgetRank } from '../rankCache';
import { SFX } from '../../audio/sfx';
import { bossKillsOf } from '../rtRecord';
import { FINALE_MAP } from '../worldMaps';
import { prologueSeen } from '../finaleStats';
import { playMusic } from '../../audio/music';
import { finaleSeen, loadFinaleStats, playFinale } from '../ui/finale';
import { mulberry32, randRange } from '../../core/rng';
import { t } from '../../i18n';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, TALL } from '../config';
import { clickBackButton, setBackHandler } from '../backButton';

const TITLE_FONT =
  '"Noto Serif TC", "Noto Serif CJK TC", "Source Han Serif TC", "PingFang TC", "Songti TC", "Microsoft JhengHei", serif';
const UI_FONT =
  '"Noto Sans TC", "Noto Sans CJK TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';

/** 標題光暈呼吸的最低透明度（最高是 1） */
const TITLE_HALO_MIN = 0.55;

/**
 * Title screen built entirely from procedural textures:
 * gradient sky, twinkling stars, rotating star-shard sigil, rising embers,
 * glowing title, pulsing tap prompt.
 */
export class TitleScene extends Phaser.Scene {
  private sigil?: Phaser.GameObjects.Container;
  private busy = false;
  private replay: Phaser.GameObjects.Container | null = null;
  private prompt?: Phaser.GameObjects.Text;
  private menu?: Phaser.GameObjects.Container;

  constructor() {
    super('Title');
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    const rng = mulberry32(0x57a2f); // fixed seed → identical starfield every launch
    const isWebGL = this.renderer.type === Phaser.WEBGL;
    // `?skipIntro` jumps straight to the settled state (screenshots / slow software GL).
    const skipIntro = new URLSearchParams(window.location.search).has('skipIntro');

    // Jacky 的 AI 主視覺（R-004）：有就整張鋪滿，標題移到星空區、不疊程式立繪
    const keyart = this.textures.exists('bg_title_keyart');
    const ty = keyart ? 200 : 470;
    if (keyart) {
      const bg = this.add.image(cx, GAME_HEIGHT / 2, 'bg_title_keyart');
      bg.setScale(Math.max(GAME_WIDTH / bg.width, GAME_HEIGHT / bg.height) * 1.04);
      this.tweens.add({ targets: bg, scale: bg.scale * 1.05, y: GAME_HEIGHT / 2 - 14, duration: 16000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // 上方壓暗讓標題清楚、下方壓暗讓按鈕清楚
      const shade = this.add.graphics();
      shade.fillGradientStyle(0x03040b, 0x03040b, 0x03040b, 0x03040b, 0.7, 0.7, 0, 0).fillRect(0, 0, GAME_WIDTH, 420);
      shade.fillGradientStyle(0x03040b, 0x03040b, 0x03040b, 0x03040b, 0, 0, 0.75, 0.75).fillRect(0, GAME_HEIGHT - 520, GAME_WIDTH, 520);
    } else {
      this.drawSky();
      this.drawStars(rng);
    }

    // Big soft nebula glow behind the title.
    const nebula = this.add
      .image(cx, ty, 'glow')
      .setScale(3.2)
      .setAlpha(keyart ? 0.25 : 0.55)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: nebula,
      scale: 3.6,
      alpha: 0.7,
      duration: 4000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.sigil = this.buildSigil(cx, ty);

    // Embers rising from the bottom of the screen.
    this.add.particles(0, GAME_HEIGHT + 20, 'ember', {
      x: { min: 0, max: GAME_WIDTH },
      lifespan: { min: 4000, max: 9000 },
      speedY: { min: -140, max: -50 },
      speedX: { min: -25, max: 25 },
      accelerationX: { min: -8, max: 8 },
      scale: { start: 0.9, end: 0.1 },
      alpha: { start: 1, end: 0 },
      frequency: 90,
      quantity: 1,
      blendMode: Phaser.BlendModes.ADD,
      advance: 6000,
    });
    // Slow drifting sparks across the middle.
    this.add.particles(cx, GAME_HEIGHT / 2, 'spark', {
      emitZone: {
        type: 'random',
        source: new Phaser.Geom.Rectangle(-cx, -500, GAME_WIDTH, 1000),
        quantity: 1,
      } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      lifespan: 6000,
      speed: { min: 5, max: 25 },
      scale: { start: 0.2, end: 1.0 },
      alpha: { start: 0, end: 0.8, ease: 'Sine.easeInOut' },
      frequency: 260,
      blendMode: Phaser.BlendModes.ADD,
      advance: 6000,
    });

    // Title.
    const title = this.add
      .text(cx, ty, t('game.title'), {
        fontFamily: TITLE_FONT,
        fontSize: '120px',
        fontStyle: 'bold',
        color: '#fff4d6',
        stroke: '#5a2a10',
        strokeThickness: 6,
        padding: { x: 56, y: 56 },
      })
      .setOrigin(0.5)
      .setShadow(0, 0, '#ffb35a', 18, true, true);

    const subtitle = this.add
      .text(cx, ty + 110, t('game.subtitle').toUpperCase(), {
        fontFamily: TITLE_FONT,
        fontSize: '34px',
        color: '#ffd9a0',
        padding: { x: 24, y: 24 },
      })
      .setOrigin(0.5)
      .setLetterSpacing(10)
      .setAlpha(0.9);

    // Decorative divider.
    const divider = this.add.graphics().setY(ty - 470);
    divider.lineStyle(2, COLORS.gold, 0.7);
    divider.lineBetween(cx - 230, 625, cx - 30, 625);
    divider.lineBetween(cx + 30, 625, cx + 230, 625);
    divider.fillStyle(COLORS.gold, 0.9);
    divider.fillPoints(
      [
        new Phaser.Math.Vector2(cx, 613),
        new Phaser.Math.Vector2(cx + 12, 625),
        new Phaser.Math.Vector2(cx, 637),
        new Phaser.Math.Vector2(cx - 12, 625),
      ],
      true,
    );

    // 標題的光暈（第 180 輪，D-376）：以前用 postFX 的 Glow（整個畫面每個像素取樣約 96 次、每一幀都跑，標題畫面大半的繪圖時間花在這）。
    // 改成墊在標題下面的一層同字（橘色亮邊＋陰影模糊，只畫一次），呼吸感用透明度做；副標的光暈改成文字自己的陰影。
    {
      const halo = this.add
        .text(cx, ty, t('game.title'), {
          fontFamily: TITLE_FONT, fontSize: '120px', fontStyle: 'bold', color: '#ffa54a', stroke: '#ffa54a', strokeThickness: 26,
          padding: { x: 56, y: 56 },
        })
        .setOrigin(0.5)
        .setShadow(0, 0, '#ffa54a', 26, true, true)
        .setAlpha(0);
      this.children.moveBelow(halo, title);
      const pulse = { v: TITLE_HALO_MIN };
      this.tweens.add({ targets: pulse, v: 1, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const follow = (): void => { halo.setY(title.y).setAlpha(title.alpha * pulse.v).setVisible(title.visible); };
      this.events.on(Phaser.Scenes.Events.POST_UPDATE, follow);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.POST_UPDATE, follow));
      subtitle.setShadow(0, 0, '#ff7a2a', 12, false, true);
    }

    // Intro animation.
    for (const [obj, delay] of [
      [title, 200],
      [subtitle, 600],
      [divider, 800],
    ] as const) {
      if (skipIntro) break;
      const targetY = obj.y;
      obj.setAlpha(0).setY(targetY + 30);
      this.tweens.add({
        targets: obj,
        alpha: obj === subtitle ? 0.9 : 1,
        y: targetY,
        duration: 1200,
        delay,
        ease: 'Cubic.easeOut',
      });
    }

    // 通關徽記（D-133）：看過通關演出 → 標題下方一行金字
    if (finaleSeen()) {
      const badge = this.add.text(cx, ty + 262, '✦ 第一章　通關 ✦', { fontFamily: TITLE_FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffe6a8', stroke: '#3a1a06', strokeThickness: 6, padding: { x: 12, y: 8 } }).setOrigin(0.5).setLetterSpacing(4).setAlpha(0);
      this.tweens.add({ targets: badge, alpha: 0.9, delay: skipIntro ? 0 : 1300, duration: 900 });
      this.tweens.add({ targets: badge, scale: 1.04, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // 第 80 輪（D-212）：返回鍵——面板開著就關面板；標題按一次提示、2 秒內再按才離開
    let armedAt = -1e9;
    let toast: Phaser.GameObjects.Text | null = null;
    setBackHandler(this, () => {
      if (this.busy) {
        // 回顧結局是重看，按返回直接收掉（第 81 輪）
        const fin = this.replay?.active ? (this.replay.getData('finish') as (() => void) | undefined) : undefined;
        if (fin) fin();
        else clickBackButton(this.children.list);
        return 'handled';
      }
      if (this.time.now - armedAt < 2000) return 'exit';
      armedAt = this.time.now;
      toast?.destroy();
      toast = this.add.text(cx, GAME_HEIGHT - 160, '再按一次返回鍵離開遊戲', { fontFamily: UI_FONT, fontSize: '26px', color: '#ffffff', backgroundColor: 'rgba(0,0,0,0.7)' }).setPadding(20, 10, 20, 10).setOrigin(0.5).setDepth(3000);
      this.tweens.add({ targets: toast, alpha: 0, delay: 1500, duration: 400, onComplete: (_tw, t) => (t[0] as Phaser.GameObjects.Text)?.destroy() });
      return 'handled';
    });

    // Pulsing tap prompt.
    this.busy = false;
    this.replay = null;
    this.menu = undefined;
    const prompt = (this.prompt = this.add
      .text(cx, 1000 + TALL, t('title.tapToStart'), {
        fontFamily: UI_FONT,
        fontSize: '44px',
        color: '#ffffff',
        padding: { x: 8, y: 8 },
      })
      .setOrigin(0.5)
      .setLetterSpacing(12)
      .setShadow(0, 0, '#ffb35a', 16, false, true)
      .setAlpha(skipIntro ? 1 : 0));
    this.tweens.add({
      targets: prompt,
      alpha: { from: 0.25, to: 1 },
      duration: 1100,
      delay: skipIntro ? 1500 : 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Version.
    this.add
      .text(cx, GAME_HEIGHT - 30, t('title.version', { version: __APP_VERSION__ }), {
        fontFamily: UI_FONT,
        fontSize: '22px',
        color: '#8a8fb5',
      })
      .setOrigin(0.5)
      .setAlpha(0.8);
    // 線上版正式登入（第 149 輪）：版本號上面一行「線上帳號：名字　登出」（離線版整段拿掉）
    if (import.meta.env.VITE_SERVER_URL) void import('../ui/onlineAccount').then((m) => m.accountLine(this, cx, GAME_HEIGHT - 66, () => this.busy));
    // Camera: vignette + fade in.
    const cam = this.cameras.main;
    if (isWebGL && cam.postFX) {
      cam.postFX.addVignette(0.5, 0.5, 0.9, 0.35);
    }
    if (!skipIntro) cam.fadeIn(1200, 0, 0, 0);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onTap(p, rng));
  }

  override update(_time: number, delta: number): void {
    if (this.sigil) this.sigil.rotation += delta * 0.00008;
  }

  private onTap(p: Phaser.Input.Pointer, rng: () => number): void {
    SFX.confirm();
    SFX.hit();
    playMusic('title');

    // Burst of sparks at the tap point.
    const burst = this.add.particles(p.worldX, p.worldY, 'ember', {
      speed: { min: 150, max: 520 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.1, end: 0 },
      lifespan: { min: 400, max: 900 },
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    });
    burst.explode(28 + Math.floor(rng() * 12));
    this.time.delayedCall(1000, () => burst.destroy());

    if (this.busy || this.menu) return;
    const cam = this.cameras.main;
    cam.flash(250, 255, 220, 170);
    cam.shake(250, 0.012);
    this.showMenu();
  }

  private showMenu(): void {
    if (this.prompt) {
      this.tweens.killTweensOf(this.prompt);
      this.tweens.add({ targets: this.prompt, alpha: 0, duration: 200 });
    }
    const cx = GAME_WIDTH / 2;
    // 第四期 R1：地圖、競技場、武器都搬到據點（HubScene）；標題只留「出發」、回顧結局、設定、角色
    const items: [string, () => void][] = [[t('title.depart'), () => this.go(() => this.scene.start('Hub'))]];
    // 通關後（D-133）：可以重看通關演出；舊存檔已經打倒過最後一張圖的 Boss（通關演出做出來之前）也看得到
    const cleared = finaleSeen() || bossKillsOf(FINALE_MAP) > 0;
    if (cleared) items.push([finaleSeen() ? '✦ 回顧結局' : '✦ 觀看結局', () => {
      if (this.busy) return;
      this.busy = true;
      this.replay = playFinale(this, loadFinaleStats(), () => {
        this.busy = false;
        this.replay = null;
      }, '回到標題');
    }]);
    items.push(['設定', () => {
      if (this.busy) return;
      this.busy = true;
      void openSettings(this).then(() => {
        this.busy = false;
      });
    }]);
    const menu = (this.menu = this.add.container(0, 0));
    items.forEach(([label, fn], i) => {
      const y = 1180 + TALL - (items.length - 1 - i) * 100 - 40;
      const c = this.add.container(cx, y);
      const g = this.add.graphics();
      g.fillStyle(0x0a0d1a, 0.85).fillRoundedRect(-200, -42, 400, 84, 20);
      g.lineStyle(i === 0 ? 3 : 2, 0xffd27a, i === 0 ? 1 : 0.5).strokeRoundedRect(-200, -42, 400, 84, 20);
      c.add([g, this.add.text(0, 0, label, { fontFamily: UI_FONT, fontSize: '34px', color: '#ffffff' }).setOrigin(0.5).setLetterSpacing(6)]);
      c.setSize(400, 84).setInteractive({ useHandCursor: true }).setAlpha(0);
      this.tweens.add({ targets: c, alpha: 1, y: y - 10, delay: 100 + i * 80, duration: 300, ease: 'Cubic.Out' });
      c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        SFX.confirm();
        fn();
      });
      menu.add(c);
    });
    if (prologueSeen()) this.rosterButton(menu, cx + 282, 1180 + TALL - 40 - 10, items.length);
  }

  /** 角色（F1 多角色，D-302）：「設定」左邊的小按鈕，寫目前角色的名字；換了角色整個標題重開（記憶體裡的進度是舊角色的） */
  private rosterButton(menu: Phaser.GameObjects.Container, x: number, y: number, n: number): void {
    const b = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x0a0d1a, 0.85).fillRoundedRect(-62, -42, 124, 84, 18);
    g.lineStyle(2, 0xffd27a, 0.5).strokeRoundedRect(-62, -42, 124, 84, 18);
    const tx = this.add.text(0, 0, '角色\n⇄', { fontFamily: UI_FONT, fontSize: '22px', color: '#ffffff', align: 'center', lineSpacing: 2 }).setOrigin(0.5);
    b.add([g, tx]).setSize(124, 84).setInteractive({ useHandCursor: true }).setAlpha(0);
    this.tweens.add({ targets: b, alpha: 1, delay: 100 + n * 80, duration: 300 });
    void loadRoster().then((r) => {
      const me = r?.characters.find((c) => c.id === r.activeId);
      if (me && tx.active) tx.setText(`角色\n${me.name}`);
    });
    b.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      if (this.busy) return;
      SFX.confirm();
      this.busy = true;
      void openRoster(this).then((switched) => {
        this.busy = false;
        if (switched) {
          forgetRank();
          this.go(() => this.scene.restart());
        }
      });
    });
    menu.add(b);
  }

  private go(fn: () => void): void {
    if (this.busy) return;
    this.busy = true;
    fadeOutThen(this, 500, fn);
  }

  private drawSky(): void {
    const key = 'sky';
    if (!this.textures.exists(key)) {
      const tex = this.textures.createCanvas(key, GAME_WIDTH, GAME_HEIGHT);
      if (tex) {
        const c = tex.getContext();
        const lin = c.createLinearGradient(0, 0, 0, GAME_HEIGHT);
        lin.addColorStop(0, '#03040b');
        lin.addColorStop(0.35, '#0e0d2b');
        lin.addColorStop(0.7, '#2a1440');
        lin.addColorStop(1, '#5a2030');
        c.fillStyle = lin;
        c.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        // Horizon warmth.
        const rad = c.createRadialGradient(
          GAME_WIDTH / 2, GAME_HEIGHT * 1.05, 40,
          GAME_WIDTH / 2, GAME_HEIGHT * 1.05, GAME_HEIGHT * 0.6,
        );
        rad.addColorStop(0, 'rgba(255,140,60,0.55)');
        rad.addColorStop(1, 'rgba(255,140,60,0)');
        c.fillStyle = rad;
        c.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        tex.refresh();
      }
    }
    this.add.image(0, 0, key).setOrigin(0);

    // Silhouetted mountain ridges.
    const ridgeRng = mulberry32(99);
    const ridges: Array<[number, number, number]> = [
      [0x1a0f2a, 1040, 70],
      [0x0d0818, 1120, 50],
    ];
    for (const [color, baseY, amp] of ridges) {
      const g = this.add.graphics();
      g.fillStyle(color, 1);
      const pts: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(0, GAME_HEIGHT)];
      for (let x = 0; x <= GAME_WIDTH; x += 40) {
        const y = baseY - Math.abs(Math.sin(x * 0.009 + baseY)) * amp - randRange(ridgeRng, 0, amp * 0.4);
        pts.push(new Phaser.Math.Vector2(x, y));
      }
      pts.push(new Phaser.Math.Vector2(GAME_WIDTH, GAME_HEIGHT));
      g.fillPoints(pts, true);
    }
  }

  private drawStars(rng: () => number): void {
    for (let i = 0; i < 140; i++) {
      const x = rng() * GAME_WIDTH;
      const y = Math.pow(rng(), 1.4) * GAME_HEIGHT * 0.8;
      const s = randRange(rng, 0.3, 1.2);
      const star = this.add.image(x, y, 'star').setScale(s).setAlpha(randRange(rng, 0.3, 0.9));
      if (rng() < 0.4) {
        this.tweens.add({
          targets: star,
          alpha: 0.1,
          duration: randRange(rng, 800, 2600),
          delay: randRange(rng, 0, 2000),
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }
  }

  /** Eight-pointed star sigil made of rotated shards + two rings. */
  private buildSigil(x: number, y: number): Phaser.GameObjects.Container {
    const container = this.add.container(x, y).setAlpha(0.55);
    const rings = this.add.graphics();
    rings.lineStyle(2, COLORS.gold, 0.5);
    rings.strokeCircle(0, 0, 230);
    rings.lineStyle(1, COLORS.gold, 0.35);
    rings.strokeCircle(0, 0, 250);
    rings.strokeCircle(0, 0, 150);
    container.add(rings);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const long = i % 2 === 0;
      const shard = this.add
        .image(Math.cos(a) * (long ? 190 : 170), Math.sin(a) * (long ? 190 : 170), 'shard')
        .setRotation(a + Math.PI / 2)
        .setScale(long ? 1.2 : 0.7)
        .setBlendMode(Phaser.BlendModes.ADD);
      container.add(shard);
    }
    return container;
  }
}

