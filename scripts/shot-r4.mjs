// R4（局內金幣、寶箱、怪群收攏、難度）截圖。要先 `npx vite --port 5173`。
// 用法：node scripts/shot-r4.mjs 名稱 [W H] → screenshots/名稱-*.png
// 據點選關（難度三顆）→ 遠征（數量 1、攻擊 2）→ 精英留寶箱（錢不夠）→ 錢夠了 → 走過去打開＝寶箱三選一 → 怪群收攏
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('screenshots', { recursive: true });
const [name = 'r4', W = '390', H = '844'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const pg = await b.newPage({ viewport: { width: +W, height: +H } });
const errs = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.goto('http://localhost:5173/?debug&skipIntro');
await pg.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('jg_prologue_seen', '1');
  localStorage.setItem('jg_weapon', 'sword');
  localStorage.setItem('jg_weapon_chosen', '1');
  localStorage.setItem('jackygame.settings', JSON.stringify({ runDiff: { count: 1, hp: 0, dmg: 2 } }));
  localStorage.setItem('jg_rt_mistwood', JSON.stringify({ bossKills: 1, bestBossSec: 251, firstAt: 1, level: 5, xp: 0, runs: 4, coin: 820, dust: 40, crystal: 2, kills: 200, skills: {}, bag: [] }));
});
await pg.reload();
await pg.waitForFunction(() => window.__game?.scene?.getScene('Title')?.sys?.isActive(), null, { timeout: 60000 });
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
const shot = async (n) => { await pg.waitForTimeout(700); await pg.screenshot({ path: `screenshots/${name}-${n}.png` }); };
// 1. 據點的遠征隊長面板
await pg.evaluate(() => __game.scene.start('Hub'));
await pg.waitForFunction(() => __game.scene.getScene('Hub')?.sys?.isActive(), null, { timeout: 20000 });
await pg.waitForTimeout(1500);
await pg.evaluate(() => __game.scene.getScene('Hub').openExpedition());
await shot('1-hub');
// 2. 遠征（不用 Bot）
await pg.evaluate(() => __game.scene.start('RtBattle', { stage: 'mistwood', run: true, bot: '', seed: 3, runDiff: { count: 1, hp: 0, dmg: 2 } }));
await pg.waitForFunction(() => __game.scene.getScene('RtBattle')?.s?.run, null, { timeout: 30000 });
await pg.waitForTimeout(1500);
console.log('學會', await clk('RtBattle', '學會'));
await pg.waitForTimeout(800);
await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle').s; s.units = s.units.filter((u) => u.side !== 'enemy'); s.tick = 44 * 30; s.run.nextElite = s.tick + 2; s.run.nextWave = s.tick + 900; });
await pg.waitForFunction(() => __game.scene.getScene('RtBattle').s.units.some((u) => u.tier === 'elite' && !u.dead), null, { timeout: 15000 }).catch(async () => console.log('no elite', await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle').s; return JSON.stringify({ t: s.tick, o: s.bless.offer, r: s.run }); })));
await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle').s; const p = s.units[0]; const e = s.units.find((u) => u.tier === 'elite' && !u.dead); e.hp = 1; e.x = p.x + 60; e.y = p.y - 120; p.hp = p.maxHp; });
await pg.waitForTimeout(2500);
await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle').s; const p = s.units[0]; p.x -= 150; p.y += 60; });
for (let i = 0; i < 3; i++) {
  await pg.waitForTimeout(1200);
  if (await pg.evaluate(() => !!__game.scene.getScene('RtBattle').s.bless.offer)) console.log('升級牌', await clk('RtBattle', '學會・旋風斬') || await clk('RtBattle', '學會・'));
}
await shot('2-chest-poor');
await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle').s; s.run.coins = 55; });
await shot('3-chest-rich');
await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle').s; const p = s.units[0]; const c = s.run.chests[0]; p.x = c.x; p.y = c.y + 40; p.hp = Math.round(p.maxHp * 0.5); });
await pg.waitForTimeout(1200);
await shot('4-chest-offer');
await pg.waitForTimeout(600);
console.log('選寶箱牌', await clk('RtBattle', '磨利') || await clk('RtBattle', '強韌') || await clk('RtBattle', '補給'));
await pg.waitForTimeout(1500);
await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle').s; s.run.nextHorde = s.tick + 2; s.units[0].hp = s.units[0].maxHp; });
await pg.waitForTimeout(300);
await shot('5-horde');
await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle').s; s.run.result = 'clear'; });
await pg.waitForTimeout(1500);
await shot('6-end');
console.log('回據點', await clk('RtBattle', '回據點'));
await pg.waitForFunction(() => __game.scene.getScene('Hub')?.sys?.isActive(), null, { timeout: 15000 }).then(() => console.log('據點 OK'), () => console.log('沒回到據點'));
console.log('errors', errs);
await b.close();
