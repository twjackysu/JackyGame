// 荊棘谷 48×80（D-114）：第二張大地圖。和霧語森林共用等級、行囊、技能點與材料（rtRecord 的 LINKED_MAPS），
// Boss 討伐、寶箱是這張圖自己的。版面由 scripts/gen-thornvale-draft.py 產生（固定種子）；改版面請改產生器再貼回來。
import type { StageDefinition } from '../types';
import { sec, u } from '../types';

const W = 48;
const H = 80;
/** 格中心 */
const c = (n: number) => u(n) + 50;

export const THORNVALE_ROWS: readonly string[] = [
    '################################################',
    '################################################',
    '#####################.......####################',
    '###################...........##################',
    '##################.............#################',
    '#################...............################',
    '################.................###############',
    '################.................###############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '################.................###############',
    '################.................###############',
    '#################...............################',
    '##################.............#################',
    '##################............##################',
    '##################..........####################',
    '#################..........#####################',
    '################...........#####################',
    '###############...........######################',
    '##############............######################',
    '##############.......#...#######################',
    '#############............#######################',
    '#############...#.........######################',
    '#############................###################',
    '##############................##################',
    '###############................#################',
    '################................################',
    '#################...............################',
    '##################..............################',
    '##################...............###############',
    '###################...............##############',
    '###################.................############',
    '###################..................###########',
    '####################...................#########',
    '#####################...................########',
    '######################...................#######',
    '#########################.#####..........#######',
    '################################..........######',
    '################################...........#####',
    '################################...........#####',
    '###############################.............####',
    '######.....####################.............####',
    '#####.......###################.............####',
    '####.........##################..#..........####',
    '####.........#################..............####',
    '####.........###############...............#####',
    '####.........############..................#####',
    '####.........#########....................######',
    '#####.........####...............##.....########',
    '######........................##################',
    '##########..................####################',
    '###########......#........######################',
    '###########.............########################',
    '##########............##########################',
    '#########............###########################',
    '#########...........############################',
    '#########...........############################',
    '########.............###########################',
    '#########....#......############################',
    '#########...........############################',
    '#########...........############################',
    '##########..........############################',
    '###########..........###########################',
    '##############.............#####################',
    '###############..............###################',
    '#################.............##################',
    '##################............##################',
    '##################.............#################',
    '##################.............#################',
    '##################.............#################',
    '##################.............#################',
    '##################.............#################',
    '###################...........##################',
    '###################...........##################',
    '################################################',
];

/** 棘冠狼后位置（Bot advanceTo 與畫面 Boss 方向箭頭共用） */
export const THORNVALE_QUEEN = { x: c(24), y: c(10) };

/** 荊棘巡獵者的巡邏路線（格座標 → 像素）：迴廊西側繞圈（西北角 → 庭園路口西邊 → 迴廊中段西邊），不進迴廊東側的首領與狼群 */
export const STALKER_PATROL: readonly { x: number; y: number }[] = [
  [15, 28], [19, 26], [21, 29], [17, 31],
].map(([x, y]) => ({ x: c(x!), y: c(y!) }));

export function makeThornvaleStage(): StageDefinition {
  return {
    id: 'thornvale', name: '荊棘谷', timeLimitTicks: sec(60 * 60), player: { x: c(24), y: c(77) },
    mapAi: true, reviveAtCampfire: true, loot: true,
    // 建議 Lv6 以上：小怪物品等級比霧語森林高 2～3、狼后掉的是物品等級 7
    gearDrops: {
      thorn_wolf: { chance: 6, ilvl: 4, rarity: [75, 22, 3] },
      thorn_shooter: { chance: 7, ilvl: 5, rarity: [70, 26, 4] },
      alpha_wolf: { chance: 45, ilvl: 6, rarity: [35, 45, 20] },
      thorn_mother: { chance: 100, ilvl: 7, rarity: [0, 40, 60], count: 2 },
      night_thorn_alpha: { chance: 100, ilvl: 7, rarity: [0, 50, 50] },
      thorn_stalker: { chance: 100, ilvl: 7, rarity: [0, 55, 45] },
      thorn_queen: { chance: 100, ilvl: 7, rarity: [0, 30, 70], count: 2, firstRare: true },
    },
    bless: true, // 燼火祝福（P2-d，第 163 輪，D-353）：四張圖都開
    progression: { xp: { thorn_wolf: 9, thorn_shooter: 9, alpha_wolf: 35, thorn_mother: 140, night_thorn_alpha: 80, thorn_stalker: 90, thorn_queen: 260 }, maxLevel: 20, hpPctPerLevel: 6, atkPctPerLevel: 5 },
    viewUnits: 1300,
    intro: '沿著山谷往北，打倒棘冠狼后！\n棘背狼的咬傷會中毒・建議 Lv6 以上',
    enemies: [{ enemyId: 'thorn_queen', x: THORNVALE_QUEEN.x, y: THORNVALE_QUEEN.y, hpPct: 80, atkPct: 30 }],
    // 暴怒版（和霧語森林同規則：Lv8 或這張圖討伐 3 次後在 ☰ 開啟）；打倒暴怒狼后一次後解鎖深夜的山谷
    bossZone: { x: THORNVALE_QUEEN.x, y: c(11), r: u(11), respawnTicks: sec(60), fury: { hpPct: 150, atkPct: 140, cdPct: 25, ilvlPlus: 3, rarity: [0, 25, 75], count: 3 } },
    night: { hpPct: 60, atkPct: 40, ilvlPlus: 2, lootPct: 50 },
    arena: { w: u(W), h: u(H), solid: { cell: u(1), rows: [...THORNVALE_ROWS] } },
    riot: { everyTicks: [sec(300), sec(480)], count: [4, 6], enemyId: 'thorn_wolf', eliteId: 'alpha_wolf', eliteChance: 25, hpPct: 30, lootPct: 100 },
    eliteAffixes: { chancePct: 60 },
    // 遠征（R2，D-421）：BattleSetup.run 才開；5 分鐘叫出 Boss、2 分鐘內沒打倒就逃走
    survivor: { waveTicks: sec(3), waveCount: [1, 1], maxAlive: 22, ringUnits: 9, roster: [['thorn_wolf'], ['thorn_wolf', 'thorn_wolf', 'thorn_shooter'], ['thorn_wolf', 'thorn_wolf', 'thorn_shooter'], ['thorn_wolf', 'thorn_wolf', 'thorn_shooter']], eliteTicks: sec(45), eliteId: 'alpha_wolf', hpPctPerMin: 20, bossAtTicks: sec(300), bossLimitTicks: sec(120), bossIdx: 0, dropEvery: 4 },
    hiddenElite: { streak: 12, enemyId: 'alpha_wolf', hpPct: 200, atkPct: 70, lootPct: 200 },
    chests: [
      { id: 'tv_camp_nook', x: c(19), y: c(75), loot: { dust: 8, gold: 60 } },
      { id: 'tv_mother_nook', x: c(5), y: c(50), loot: { crystal: 2, gold: 90 } },
      { id: 'tv_marsh_edge', x: c(42), y: c(44), loot: { potion: 5, dust: 10 } },
      { id: 'tv_gallery_west', x: c(15), y: c(24), loot: { crystal: 2, dust: 6, gold: 120 } },
      // 夜光寶箱（深夜的山谷限定，每次進深夜補滿）
      { id: 'tv_night_mother', x: c(6), y: c(47), loot: { crystal: 2, potion: 3, gold: 90 }, nightOnly: true },
      { id: 'tv_night_gallery', x: c(38), y: c(39), loot: { crystal: 2, dust: 8, gold: 120 }, nightOnly: true },
    ],
    // 毒沼（D-114）：站在裡面每秒疊一層中毒；東邊寶箱就泡在毒沼裡（拿了快走）
    // 深夜的山谷（D-115）：毒沼擴散（nightR），荊棘坡與棘刺迴廊各多一灘（路旁，可以繞）
    hazards: [
      { x: c(41), y: c(51), r: u(1.6), pct: 1.2, nightR: u(2.1) },
      { x: c(42), y: c(43), r: u(1.6), pct: 1.2, nightR: u(1.8) },
      { x: c(33), y: c(52), r: u(1.4), pct: 1.2, nightR: u(1.8) },
      { x: c(31), y: c(49), r: u(1.2), pct: 1.2, nightR: u(1.6) },
      { x: c(11), y: c(65), r: u(1.2), pct: 1.5, nightOnly: true },
      { x: c(27), y: c(33), r: u(1.4), pct: 1.5, nightOnly: true },
    ],
    campfires: [{ id: 'tv_south', x: c(24), y: c(73) }, { id: 'tv_mid', x: c(37), y: c(46) }],
    zones: [
      { name: '女王庭園', hint: '棘冠狼后的地盤・小心地上的根系', danger: true, x0: 0, y0: 0, x1: u(W), y1: u(23) },
      { name: '棘刺迴廊', hint: '危險：狼群首領與射手守著・西側有巡獵者巡邏', danger: true, x0: 0, y0: u(23), x1: u(W), y1: u(41) },
      { name: '毒沼', hint: '綠色毒沼會讓人中毒・營火在沼地中央', x0: u(22), y0: u(41), x1: u(W), y1: u(56) },
      { name: '母樹空地', hint: '荊棘母樹在這裡生根・掉的裝備很好', danger: true, x0: 0, y0: u(41), x1: u(22), y1: u(56) },
      { name: '荊棘坡', hint: '棘背狼成群・咬傷會中毒', x0: 0, y0: u(56), x1: u(W), y1: u(69) },
      { name: '谷口營地', hint: '往北走・點營火可以休息', x0: 0, y0: u(69), x1: u(W), y1: u(H) },
    ],
    spawnGroups: [
      { id: 'tv_slope_a', enemyId: 'thorn_wolf', cx: c(13), cy: c(64), spawnRadius: u(2), maxAlive: 3, respawnTicks: sec(30) },
      { id: 'tv_slope_b', enemyId: 'thorn_wolf', cx: c(16), cy: c(58), spawnRadius: u(2), maxAlive: 3, respawnTicks: sec(30), hpPct: 20, atkPct: 10, lootPct: 20 },
      { id: 'tv_marsh_wolves', enemyId: 'thorn_wolf', cx: c(25), cy: c(51), spawnRadius: u(2), maxAlive: 4, respawnTicks: sec(30), hpPct: 30, atkPct: 15, lootPct: 40 },
      { id: 'tv_marsh_shooters', enemyId: 'thorn_shooter', cx: c(32), cy: c(53), spawnRadius: u(1), maxAlive: 2, respawnTicks: sec(45), hpPct: 80, atkPct: 40, lootPct: 40 },
      { id: 'tv_mother', enemyId: 'thorn_mother', cx: c(8), cy: c(49), spawnRadius: u(0.3), maxAlive: 1, respawnTicks: sec(240), tier: 'elite', hpPct: 40, atkPct: 20, aggroUnits: 5 },
      { id: 'tv_gallery_elite', enemyId: 'alpha_wolf', cx: c(25), cy: c(33), spawnRadius: u(1), maxAlive: 1, respawnTicks: sec(180), hpPct: 150, atkPct: 70, lootPct: 100, tier: 'elite' },
      { id: 'tv_gallery_pack', enemyId: 'thorn_wolf', cx: c(22), cy: c(37), spawnRadius: u(2), maxAlive: 3, respawnTicks: sec(30), hpPct: 60, atkPct: 30, lootPct: 80 },
      // 夜棘首領：深夜限定，在荊棘坡上方遊蕩（一進深夜就看得到目標）
      { id: 'tv_night_alpha', enemyId: 'night_thorn_alpha', cx: c(15), cy: c(61), spawnRadius: u(1), maxAlive: 1, respawnTicks: sec(150), tier: 'elite', lootPct: 100, nightOnly: true },
      // 荊棘巡獵者（D-117）：在迴廊上方（往女王庭園的路上）來回巡邏；會走到你面前，也可以等牠走開再過
      { id: 'tv_stalker', enemyId: 'thorn_stalker', cx: STALKER_PATROL[0]!.x, cy: STALKER_PATROL[0]!.y, spawnRadius: u(0.3), maxAlive: 1, respawnTicks: sec(200), tier: 'elite', lootPct: 100, aggroUnits: 5, patrol: STALKER_PATROL },
      { id: 'tv_gallery_shooters', enemyId: 'thorn_shooter', cx: c(31), cy: c(37), spawnRadius: u(1), maxAlive: 2, respawnTicks: sec(45), hpPct: 100, atkPct: 50, lootPct: 80 },
    ],
  };
}
