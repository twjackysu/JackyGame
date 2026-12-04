// R3 五階品質＋怪物卡片截圖。要先 `npx vite --port 5173`。
// 舊存檔（帶第三期的獨特／夜燼裝備）＋新的五階裝備＋卡片收藏 → 據點 → 鐵匠「裝備」頁 →「插卡」頁 → 點一件 → 插上
// 用法：node scripts/shot-cards.mjs 名稱 [W H] → screenshots/名稱-*.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('screenshots', { recursive: true });
const [name = 'cards', W = '390', H = '844'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const pg = await b.newPage({ viewport: { width: +W, height: +H } });
const errs = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.goto('http://localhost:5173/?debug&skipIntro');
await pg.evaluate(async () => {
  const { genGear } = await import('/src/core/battle/rt/gear.ts');
  localStorage.clear();
  localStorage.setItem('jg_prologue_seen', '1');
  localStorage.setItem('jg_weapon', 'sword');
  localStorage.setItem('jg_weapon_chosen', '1');
  localStorage.setItem('jg_last_map', 'mistwood');
  // 第三期存下來的樣子：稀有＋獨特、稀有＋深夜
  const oldUq = { ...genGear(77, 3, 8, { slot: 'weapon' }), unique: 'storm_caller', name: '召雷之霧鋼劍' };
  const oldNight = { ...genGear(78, 3, 8, { slot: 'ring' }), night: true, name: '夜燼・鋒利的霧晶戒' };
  const bag = [genGear(11, 5, 9, { slot: 'body' }), genGear(12, 4, 9, { slot: 'head' }), genGear(13, 3, 7), genGear(14, 2, 6), genGear(15, 1, 5), oldUq, oldNight];
  localStorage.setItem('jg_rt_mistwood', JSON.stringify({ bossKills: 3, bestBossSec: 251, firstAt: 1, level: 8, xp: 0, runs: 4, coin: 820, dust: 40, crystal: 2, kills: 200, skills: {}, bag, cards: { wolf: 2, wolf_king: 1, alpha_wolf: 1 } }));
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
const shot = async (n) => { await pg.waitForTimeout(900); await pg.screenshot({ path: `screenshots/${name}-${n}.png` }); };
await pg.evaluate(() => __game.scene.getScene('Title').input.emit('pointerdown', { worldX: 360, worldY: 400 }));
await pg.waitForTimeout(800);
console.log('出發', await clk('Title', '出發'));
await pg.waitForFunction(() => __game.scene.getScene('Hub')?.sys?.isActive(), null, { timeout: 20000 });
await pg.waitForTimeout(800);
console.log('鐵匠', await clk('Hub', '鐵匠'));
await pg.waitForFunction(() => { const all = []; const walk = (l) => { for (const o of l) { if (o.list) walk(o.list); else if (o.type === 'Text' && o.text === '插卡') all.push(o); } }; walk(__game.scene.getScene('Hub').children.list); return all.length > 0; }, null, { timeout: 15000 });
console.log('說話', await clk('Hub', '和鐵匠說話'));
await pg.waitForTimeout(1200);
await shot('1-equip');
console.log('插卡頁', await clk('Hub', '插卡'));
await shot('2-cards-tab');
console.log('點傳說', await clk('Hub', process.env.ITEM || '厚實'));
await shot('3-detail');
console.log('插上', await clk('Hub', '插上'));
await pg.waitForTimeout(1500);
await shot('4-socketed');
console.log('完成', await clk('Hub', '完成'));
await pg.waitForTimeout(600);
await pg.evaluate(() => __game.scene.getScene('Hub').openLibrary('beast'));
await shot('5-bestiary');
if (process.env.TRADE) {
  await pg.evaluate(() => { const h = __game.scene.getScene('Hub'); h.children.list.filter((o) => o.depth >= 900).forEach((o) => o.destroy()); h.menu = null; });
  await pg.evaluate(() => __game.scene.getScene('Hub').openTrade());
  const has = (re) => pg.waitForFunction((src) => { const re = new RegExp(src); const all = []; const walk = (l) => { for (const o of l) { if (o.list) walk(o.list); else if (o.type === 'Text' && re.test(o.text)) all.push(o); } }; walk(__game.scene.getScene('Hub').children.list); return all.length > 0; }, re, { timeout: 40000 }).then(() => true, () => false);
  console.log('對象', await has('跟誰交易'));
  await shot('6-trade-partners');
  console.log('選人', await clk('Hub', '焰拾荒者'));
  console.log('開交易', await has('你放：'));
  console.log('放野狼', await clk('Hub', '野狼×'));
  await pg.waitForTimeout(2500);
  await shot('7-trade-card');
}
console.log('卡片', await pg.evaluate(() => JSON.parse(localStorage.getItem('jg_rt_mistwood')).cards));
console.log('錯誤', errs.length ? errs : '無');
await b.close();
