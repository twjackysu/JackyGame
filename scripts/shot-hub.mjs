// 據點與選關截圖（第四期 R1）。要先 `npx vite --port 5173`。
// 據點是走得動的營地（D-422）：點 NPC 的名字牌＝走過去打開，所以點完要等主角走到。
// 用法：node scripts/shot-hub.mjs 名稱 [W H] → screenshots/名稱-*.png
// MODE=new（預設）：新存檔 → 標題「出發」→ 序章略過 → 選長劍 → 據點 → 遠征隊長 → 霧語森林
// MODE=old：舊存檔（霧語森林打倒過狼王、Lv5、有行囊）→ 據點 → 遠征隊長
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('screenshots', { recursive: true });
const [name = 'hub', W = '390', H = '844'] = process.argv.slice(2);
const MODE = process.env.MODE || 'new';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const pg = await b.newPage({ viewport: { width: +W, height: +H } });
const errs = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.goto('http://localhost:5173/?debug&skipIntro');
await pg.evaluate((mode) => {
  localStorage.clear();
  if (mode === 'old') {
    localStorage.setItem('jg_prologue_seen', '1');
    localStorage.setItem('jg_weapon', 'bow');
    localStorage.setItem('jg_weapon_chosen', '1');
    localStorage.setItem('jg_last_map', 'mistwood');
    localStorage.setItem('jg_rt_mistwood', JSON.stringify({ bossKills: 3, bestBossSec: 251, firstAt: 1, level: 5, xp: 0, runs: 4, coin: 820, dust: 40, crystal: 2, kills: 200, skills: {}, bag: [] }));
  }
}, MODE);
await pg.reload();
await pg.waitForFunction(() => window.__game?.scene?.getScene('Title')?.sys?.isActive(), null, { timeout: 60000 });
const sc = (k) => `__game.scene.getScene('${k}')`;
// 用真的滑鼠點畫面上有這段字的地方（後加的、上層的優先）
const clk = async (scene, pre) => {
  const at = await pg.evaluate(([scene, pre]) => {
    const s = __game.scene.getScene(scene); const all = [];
    const walk = (l, vis) => { for (const o of l) { const v = vis && o.visible !== false; if (o.list) walk(o.list, v); else if (o.type === 'Text' && v && o.text.startsWith(pre)) all.push(o); } };
    walk(s.children.list, true);
    const t = all.pop(); if (!t) return null;
    const bnd = t.getBounds(); const r = __game.canvas.getBoundingClientRect();
    return { x: r.left + (bnd.centerX / __game.scale.width) * r.width, y: r.top + (bnd.centerY / __game.scale.height) * r.height };
  }, [scene, pre]);
  if (!at) return false;
  await pg.mouse.click(at.x, at.y);
  return true;
};
const shot = async (n) => { await pg.waitForTimeout(900); await pg.screenshot({ path: `screenshots/${name}-${n}.png` }); };
await pg.evaluate(() => __game.scene.getScene('Title').input.emit('pointerdown', { worldX: 360, worldY: 400 }));
await pg.waitForTimeout(800);
console.log('出發', await clk('Title', '出發'));
await pg.waitForFunction(() => __game.scene.getScene('Hub')?.sys?.isActive(), null, { timeout: 20000 });
await pg.waitForTimeout(800);
if (MODE !== 'old') {
  console.log('略過', await clk('Hub', '略過'));
  await pg.waitForTimeout(1500);
  await shot('0-weapon');
  // 選武器卡片：點「長劍」那張再確認
  console.log('選長劍', await clk('Hub', '選長劍'));
}
await shot('1-hub');
console.log('隊長', await clk('Hub', '遠征隊長'));
await pg.waitForTimeout(2500);
await shot('2-expedition');
if (MODE === 'old') {
  console.log('返回', await clk('Hub', '返回'));
  console.log('鐵匠', await clk('Hub', '鐵匠'));
  await pg.waitForTimeout(2500);
  await shot('3-smith');
} else {
  console.log('霧語森林', await clk('Hub', '霧語森林'));
  await pg.waitForFunction(() => __game.scene.getScene('RtBattle')?.sys?.isActive(), null, { timeout: 20000 });
  await pg.waitForTimeout(2500);
  await shot('3-mistwood');
  if (MODE === 'play') {
    // Bot 代打（shot-newsave 的快轉法）：打到狼王倒下，再從暫停選單「回據點」
    const r = await pg.evaluate(async () => {
      const { PlayerBot, BOT_PROFILES } = await import('/src/core/battle/rt/sim.ts');
      const { WORLD_MAPS } = await import('/src/game/worldMaps.ts');
      const sc = () => __game.scene.getScene('RtBattle');
      const bot = new PlayerBot({ ...BOT_PROFILES.expert, ult: true, potionAtPct: 35, campfireBelowPotions: 8, advanceTo: WORLD_MAPS[0].bossAt }, 'expert');
      sc().commands = () => bot.decide(sc().s);
      const click = (pre) => { const all = []; const walk = (l) => { for (const o of l) { if (o.list) walk(o.list); if (o.type === 'Text' && o.visible && o.text.startsWith(pre)) all.push(o); } }; walk(sc().children.list); for (const t of all) for (let o = t; o; o = o.parentContainer) if (o.listenerCount && o.listenerCount('pointerdown')) { o.emit('pointerdown', { x: 0, y: 0 }, 0, 0, { stopPropagation() {} }); return true; } return false; };
      let T = 100000; let off = 0; const rn = Date.now.bind(Date); const t0 = rn(); Date.now = () => t0 + off;
      const cams = () => __game.scene.getScenes(true).map((s) => s.cameras.main);
      let sec = 0;
      const kills = () => JSON.parse(localStorage.getItem('jg_rt_mistwood') || '{}').bossKills || 0;
      while (sec < 900 && !kills()) {
        cams().forEach((c) => c.setVisible(false));
        for (let i = 0; i < 10; i++) { T += 50; off += 50; __game.step(T, 50); }
        cams().forEach((c) => c.setVisible(true));
        sec += 0.5;
        if (sc().menu) { const br = sc().blessRoot; if (br?.active) { const bgs = []; const walk = (l) => { for (const o of l) { if (o.list) walk(o.list); if (o.type === 'Rectangle' && o.width === 640 && o.listenerCount('pointerdown')) bgs.push(o); } }; walk(br.list); bgs[0]?.emit('pointerdown', {}, 0, 0, { stopPropagation() {} }); } else (click('還') || click('助')) && click('就這麼做') || click('略過') || click('繼續'); }
      }
      for (let i = 0; i < 120; i++) { T += 50; off += 50; __game.step(T, 50); }
      Date.now = rn;
      return { sec, kills: kills(), lv: sc().s.prog?.level };
    });
    console.log('Bot', JSON.stringify(r));
    await shot('4-boss');
    await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle'); s.menu?.destroy(); s.menu = null; s.toggleMenu(); });
    await pg.waitForTimeout(500);
    console.log('回據點', await clk('RtBattle', '回據點'));
    await pg.waitForFunction(() => __game.scene.getScene('Hub')?.sys?.isActive(), null, { timeout: 20000 });
    await shot('5-hub-after');
    console.log('隊長', await clk('Hub', '遠征隊長'));
    await pg.waitForTimeout(2500);
    await shot('6-expedition-after');
  }
}
console.log('錯誤', errs.length ? errs : '無');
console.log('場景', await pg.evaluate(() => __game.scene.getScenes(true).map((s) => s.sys.settings.key)));
await b.close();
