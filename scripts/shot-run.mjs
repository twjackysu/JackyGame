// 遠征（R2 本局等級）截圖。要先 `npx vite --port 5173`。
// 用法：node scripts/shot-run.mjs 名稱 [W H] → screenshots/名稱-*.png
// MAP=thornvale 等換地圖。舊存檔（霧語森林 Lv5）→ 遠征：出發三選一 → Bot 打 40 秒 → 跳到 Boss 登場 → 結算
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('screenshots', { recursive: true });
const [name = 'run', W = '390', H = '844'] = process.argv.slice(2);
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
  localStorage.setItem('jg_rt_mistwood', JSON.stringify({ bossKills: 1, bestBossSec: 251, firstAt: 1, level: 5, xp: 0, runs: 4, coin: 820, dust: 40, crystal: 2, kills: 200, skills: {}, bag: [] }));
});
await pg.reload();
await pg.waitForFunction(() => window.__game?.scene?.getScene('Title')?.sys?.isActive(), null, { timeout: 60000 });
const shot = async (n) => { await pg.waitForTimeout(700); await pg.screenshot({ path: `screenshots/${name}-${n}.png` }); };
const BOT = process.env.BOT ?? 'normal';
const MAP = process.env.MAP ?? 'mistwood';
await pg.evaluate(([bot, map]) => __game.scene.start('RtBattle', { stage: map, run: true, bot, seed: 3 }), [BOT === 'none' ? '' : BOT, MAP]);
await pg.waitForFunction(() => __game.scene.getScene('RtBattle')?.s?.run, null, { timeout: 30000 });
await pg.waitForTimeout(1500);
await shot('1-start');
await pg.waitForTimeout(40000);
await shot('2-fight');
// 跳到 Boss 登場前 2 秒
await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle').s; s.tick = 298 * 30; s.run.nextWave = s.tick + 30; });
await pg.waitForTimeout(6000);
await shot('3-boss');
await pg.evaluate(() => { const s = __game.scene.getScene('RtBattle').s; s.run.result = 'clear'; });
await pg.waitForTimeout(1500);
await shot('4-end');
console.log('errors', errs);
await b.close();
