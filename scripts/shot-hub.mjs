// 據點與選關截圖（第四期 R1）。要先 `npx vite --port 5173`。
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
if (MODE === 'new') {
  console.log('略過', await clk('Hub', '略過'));
  await pg.waitForTimeout(1500);
  await shot('0-weapon');
  // 選武器卡片：點「長劍」那張再確認
  console.log('選長劍', await clk('Hub', '選長劍'));
}
await shot('1-hub');
console.log('隊長', await clk('Hub', '出發冒險'));
await shot('2-expedition');
if (MODE === 'old') {
  console.log('返回', await clk('Hub', '返回'));
  console.log('鐵匠', await clk('Hub', '鐵匠'));
  await shot('3-smith');
} else {
  console.log('霧語森林', await clk('Hub', '霧語森林'));
  await pg.waitForFunction(() => __game.scene.getScene('RtBattle')?.sys?.isActive(), null, { timeout: 20000 });
  await pg.waitForTimeout(2500);
  await shot('3-mistwood');
}
console.log('錯誤', errs.length ? errs : '無');
console.log('場景', await pg.evaluate(() => __game.scene.getScenes(true).map((s) => s.sys.settings.key)));
await b.close();
