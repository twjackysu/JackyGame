// 燼紅裂谷 48×84（D-125）：第三張大地圖。和霧語森林共用等級、行囊、技能點與材料（worldMaps 的第一張圖），
// Boss 討伐、寶箱是這張圖自己的。版面由 scripts/gen-emberrift-draft.py 產生（固定種子）；改版面請改產生器再貼回來。
// 特色：噴發口（vents）——地上的熔岩口每幾秒噴一次，噴前地上會亮；可以閃避躲、也可以把追你的怪引過去燒。
import type { StageDefinition, StageVent } from '../types';
import { sec, u } from '../types';

const W = 48;
const H = 84;
/** 格中心 */
const c = (n: number) => u(n) + 50;

export const EMBERRIFT_ROWS: readonly string[] = [
    '################################################',
    '################################################',
    '########################.#######################',
    '####################.........###################',
    '##################.............#################',
    '#################...............################',
    '################.................###############',
    '################.................###############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '##############.....................#############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '################.................###############',
    '################.................###############',
    '#################...............################',
    '##################.............#################',
    '####################.........###################',
    '#####################.......####################',
    '#####################.......####################',
    '#####################......#####################',
    '#####################......#####################',
    '####################......######################',
    '####################.....#######################',
    '###################......#######################',
    '#################.........######################',
    '################...........#####################',
    '################...........####.....############',
    '###############.............###......###########',
    '###############.............###.......##########',
    '##############..............###........#########',
    '############................###.........########',
    '###########.................####.........#######',
    '##########.................######....#...#######',
    '##########.................#######.......#######',
    '##########................#########......#######',
    '#########........##.....############.....#######',
    '#######..........####################....#######',
    '######...........####################....#######',
    '######...........####################.....######',
    '#####.............##################.......#####',
    '#####.............#################.........####',
    '#####.............#################.........####',
    '#####.............#################.........####',
    '#####.............#################.....#...####',
    '######...........##################.........####',
    '######...........##################........#####',
    '#######..........#################........######',
    '#########.........################.......#######',
    '##########.........##############.......########',
    '###########.........###########.........########',
    '############.........#########.........#########',
    '#############..........................#########',
    '###############......................###########',
    '################.........#........##############',
    '##################.............#################',
    '###################...........##################',
    '###################...........##################',
    '###################...........##################',
    '###################...........##################',
    '####################.........###################',
    '####################........####################',
    '###################........#####################',
    '###################........#####################',
    '###################........#####################',
    '###################........#####################',
    '###################........#####################',
    '####################........####################',
    '####################.........###################',
    '###################...........##################',
    '###################...........##################',
    '##################.............#################',
    '##################.............#################',
    '##################.............#################',
    '##################.............#################',
    '##################.............#################',
    '###################...........##################',
    '###################...........##################',
    '####################.........###################',
    '################################################',
];

/** 燼心岩王位置（Bot advanceTo 與畫面 Boss 方向箭頭共用） */
export const EMBERRIFT_COLOSSUS = { x: c(24), y: c(11) };

/** 噴口原（西路）的噴發口：五個、錯開時間，看準空檔穿過去；王座邊緣三個（週期較長） */
const vent = (x: number, y: number, r: number, every: number, off: number, pct = 12): StageVent => ({ x: c(x), y: c(y), r: u(r), everyTicks: sec(every), warnTicks: sec(1.2), offsetTicks: sec(off), pct, nightEveryTicks: Math.round(sec(every) * 0.75) });
export const EMBERRIFT_VENTS: readonly StageVent[] = [
  vent(12, 52, 1.5, 4.5, 0),
  vent(9, 47, 1.4, 4.5, 1.5),
  vent(14, 45, 1.5, 5, 3),
  vent(10, 41, 1.4, 4.5, 2.2),
  vent(15, 49, 1.3, 5, 4),
  vent(17, 9, 1.6, 9, 0, 10),
  vent(31, 9, 1.6, 9, 3, 10),
  vent(24, 17, 1.6, 9, 6, 10),
];

/** 熔核巡者（深夜限定）的巡邏路線：熔渣坡繞一圈（岔路口上方左右兩端 → 坡道上段） */
export const MAGMA_PATROL: readonly { x: number; y: number }[] = [
  [16, 56], [33, 56], [27, 60], [21, 60],
].map(([x, y]) => ({ x: c(x!), y: c(y!) }));

export function makeEmberriftStage(): StageDefinition {
  return {
    id: 'emberrift', name: '燼紅裂谷', timeLimitTicks: sec(60 * 60), player: { x: c(24), y: c(80) },
    mapAi: true, reviveAtCampfire: true, loot: true,
    // 建議 Lv10 以上：小怪物品等級比荊棘谷高 2～3、岩王掉物品等級 10
    gearDrops: {
      slag_slime: { chance: 7, ilvl: 7, rarity: [70, 26, 4] },
      ember_wolf: { chance: 6, ilvl: 7, rarity: [72, 24, 4] },
      ember_shroom: { chance: 7, ilvl: 8, rarity: [68, 27, 5] },
      obsidian_alpha: { chance: 100, ilvl: 10, rarity: [0, 50, 50] },
      magma_stalker: { chance: 100, ilvl: 10, rarity: [0, 40, 60] },
      ember_colossus: { chance: 100, ilvl: 10, rarity: [0, 25, 75], count: 2, firstRare: true },
    },
    bless: true, // 燼火祝福（P2-d，第 163 輪，D-353）：四張圖都開
    progression: { xp: { slag_slime: 14, ember_wolf: 13, ember_shroom: 13, obsidian_alpha: 120, magma_stalker: 140, ember_colossus: 360 }, maxLevel: 20, hpPctPerLevel: 6, atkPctPerLevel: 5 },
    viewUnits: 1300,
    intro: '穿過裂谷往北，打倒燼心岩王！\n地上發亮的熔岩口會噴發・建議 Lv10 以上',
    enemies: [{ enemyId: 'ember_colossus', x: EMBERRIFT_COLOSSUS.x, y: EMBERRIFT_COLOSSUS.y, hpPct: 80, atkPct: 30 }],
    bossZone: { x: EMBERRIFT_COLOSSUS.x, y: c(12), r: u(11), respawnTicks: sec(60), fury: { hpPct: 150, atkPct: 140, cdPct: 25, ilvlPlus: 3, rarity: [0, 20, 80], count: 3 } },
    night: { hpPct: 60, atkPct: 40, ilvlPlus: 2, lootPct: 50 },
    arena: { w: u(W), h: u(H), solid: { cell: u(1), rows: [...EMBERRIFT_ROWS] } },
    riot: { everyTicks: [sec(300), sec(480)], count: [4, 6], enemyId: 'ember_wolf', eliteId: 'obsidian_alpha', eliteChance: 20, hpPct: 30, lootPct: 100 },
    eliteAffixes: { chancePct: 60 },
    // 遠征（R2，D-421）：BattleSetup.run 才開；5 分鐘叫出 Boss、2 分鐘內沒打倒就逃走
    survivor: { waveTicks: sec(3), waveCount: [1, 1], maxAlive: 22, ringUnits: 9, roster: [['ember_wolf', 'ember_shroom'], ['ember_wolf', 'ember_wolf', 'ember_shroom'], ['ember_wolf', 'ember_shroom', 'slag_slime'], ['ember_wolf', 'slag_slime', 'obsidian_alpha']], eliteTicks: sec(45), eliteId: 'magma_stalker', hpPctPerMin: 30, bossAtTicks: sec(300), bossLimitTicks: sec(120), bossIdx: 0, dropEvery: 4 },
    hiddenElite: { streak: 12, enemyId: 'obsidian_alpha', hpPct: 150, atkPct: 60, lootPct: 200 },
    chests: [
      { id: 'er_camp_nook', x: c(20), y: c(78), loot: { dust: 10, gold: 80 } },
      { id: 'er_vent_heart', x: c(11), y: c(46), loot: { crystal: 3, gold: 150 } },
      { id: 'er_obsidian_end', x: c(42), y: c(46), loot: { crystal: 2, dust: 10, gold: 120 } },
      { id: 'er_ash_west', x: c(13), y: c(36), loot: { potion: 5, dust: 8 } },
      { id: 'er_night_vent', x: c(7), y: c(44), loot: { crystal: 3, potion: 3, gold: 120 }, nightOnly: true },
      { id: 'er_night_throne', x: c(33), y: c(13), loot: { crystal: 3, dust: 10, gold: 150 }, nightOnly: true },
    ],
    vents: [...EMBERRIFT_VENTS],
    campfires: [{ id: 'er_south', x: c(24), y: c(76) }, { id: 'er_ash', x: c(22), y: c(33) }],
    zones: [
      { name: '熔心王座', hint: '燼心岩王的王座・邊緣的熔岩口也會噴', danger: true, x0: 0, y0: 0, x1: u(W), y1: u(24) },
      { name: '灰燼營地', hint: '兩條路在這裡會合・營火可以休息', x0: 0, y0: u(24), x1: u(W), y1: u(39) },
      { name: '噴口原', hint: '危險：熔岩口輪流噴發・看準空檔穿過去', danger: true, x0: 0, y0: u(39), x1: u(24), y1: u(57) },
      { name: '黑曜長廊', hint: '路比較遠・黑曜首領守在盡頭', danger: true, x0: u(24), y0: u(39), x1: u(W), y1: u(57) },
      { name: '熔渣坡', hint: '岔路：西邊近但會噴發、東邊遠但有精英', x0: 0, y0: u(57), x1: u(W), y1: u(70) },
      { name: '裂谷營地', hint: '往北走・點營火可以休息', x0: 0, y0: u(70), x1: u(W), y1: u(H) },
    ],
    spawnGroups: [
      { id: 'er_slope_a', enemyId: 'slag_slime', cx: c(22), cy: c(66), spawnRadius: u(1.5), maxAlive: 2, respawnTicks: sec(30) },
      { id: 'er_slope_b', enemyId: 'ember_wolf', cx: c(26), cy: c(60), spawnRadius: u(2), maxAlive: 3, respawnTicks: sec(30) },
      { id: 'er_vent_wolves', enemyId: 'ember_wolf', cx: c(15), cy: c(54), spawnRadius: u(1.5), maxAlive: 3, respawnTicks: sec(30), hpPct: 20, atkPct: 10, lootPct: 30 },
      { id: 'er_vent_shrooms', enemyId: 'ember_shroom', cx: c(13), cy: c(39), spawnRadius: u(1), maxAlive: 2, respawnTicks: sec(45), hpPct: 40, atkPct: 20, lootPct: 40 },
      { id: 'er_hall_slimes', enemyId: 'slag_slime', cx: c(37), cy: c(54), spawnRadius: u(1.5), maxAlive: 3, respawnTicks: sec(30), hpPct: 20, atkPct: 10, lootPct: 30 },
      { id: 'er_hall_alpha', enemyId: 'obsidian_alpha', cx: c(39), cy: c(44), spawnRadius: u(0.5), maxAlive: 1, respawnTicks: sec(180), tier: 'elite', lootPct: 100, aggroUnits: 5 },
      { id: 'er_hall_shrooms', enemyId: 'ember_shroom', cx: c(37), cy: c(36), spawnRadius: u(1), maxAlive: 2, respawnTicks: sec(45), hpPct: 50, atkPct: 25, lootPct: 50 },
      // 熔核巡者（深夜限定）：在熔渣坡巡邏，一進深夜就看得到目標
      { id: 'er_night_magma', enemyId: 'magma_stalker', cx: MAGMA_PATROL[0]!.x, cy: MAGMA_PATROL[0]!.y, spawnRadius: u(0.3), maxAlive: 1, respawnTicks: sec(180), tier: 'elite', lootPct: 100, nightOnly: true, aggroUnits: 5, patrol: MAGMA_PATROL },
      { id: 'er_stair_pack', enemyId: 'ember_wolf', cx: c(23), cy: c(25), spawnRadius: u(1.5), maxAlive: 3, respawnTicks: sec(30), hpPct: 60, atkPct: 30, lootPct: 80 },
    ],
  };
}
