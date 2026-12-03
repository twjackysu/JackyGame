// 星隕高原 48×88（D-138）：第四張大地圖，打倒燼心岩王（通關）後開放的挑戰地圖。通關演出固定在燼紅裂谷（FINALE_MAP），這張圖不會改變結局。
// 和霧語森林共用等級、行囊、技能點與材料；Boss 討伐、寶箱是這張圖自己的。版面由 scripts/gen-starfall-draft.py 產生（固定種子）。
// 特色：墜星（沿用噴發口 vents 的規則）——夜空裡的星星會砸到固定的落點，落下前地上會出現藍白色的預告圈；可以閃避躲、也可以把追你的怪引過去砸。
import type { StageDefinition, StageVent } from '../types';
import { sec, u } from '../types';

const W = 48;
const H = 88;
/** 格中心 */
const c = (n: number) => u(n) + 50;

export const STARFALL_ROWS: readonly string[] = [
    '################################################',
    '################################################',
    '################################################',
    '#####################.......####################',
    '###################...........##################',
    '##################.............#################',
    '#################...............################',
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
    '#################...............################',
    '##################.............#################',
    '###################...........##################',
    '####################........####################',
    '#####################......#####################',
    '#####################......#####################',
    '#####################......#####################',
    '####################.......#####################',
    '###################.........####################',
    '##################...........###################',
    '##################...........###################',
    '#################............###################',
    '##############................##################',
    '#############.....................##############',
    '###########........................#############',
    '##########......##..................############',
    '#########......####.................############',
    '########......#######.....###........###########',
    '#######......#################.......###########',
    '########.....#################........##########',
    '########.....##################.......##########',
    '#########.....##################.......#########',
    '##########.....##################......#########',
    '##########......##################......########',
    '##########......##################.......#######',
    '##########......##################.......#######',
    '##########......#################.........######',
    '##########......#################.........######',
    '#########......##################.........######',
    '#########......##################........#######',
    '#########...#..##################........#######',
    '#########......#################.........#######',
    '#########......################.........########',
    '##########......##############.........#########',
    '###########.......###########..........#########',
    '#############......##.................##########',
    '##############.......................###########',
    '##############......................############',
    '###############....................#############',
    '###############...#...........#...##############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '##############.....................#############',
    '###############..#......#.........##############',
    '###############...................##############',
    '###############...................##############',
    '###############...................##############',
    '################.................###############',
    '#################.........#.....################',
    '##################.............#################',
    '###################...........##################',
    '#####################.......####################',
    '######################.....#####################',
    '######################.....#####################',
    '######################.....#####################',
    '######################.....#####################',
    '#####################.......####################',
    '####################.........###################',
    '###################...........##################',
    '###################...........##################',
    '###################...........##################',
    '##################.............#################',
    '###################...........##################',
    '###################...........##################',
    '###################...........##################',
    '####################.........###################',
    '######################.....#####################',
    '################################################',
];

/** 星骸守望者位置（Bot advanceTo 與畫面 Boss 方向箭頭共用） */
export const STARFALL_SENTINEL = { x: c(24), y: c(10) };

/** 墜星落點：墜星原六個（錯開、週期比噴發口長、預告也長）；隕星坑邊緣三個 */
/** 落地後留下星光碎片（D-141）：5 秒內走上去撿，回 8 MP、4% HP——躲開落星之後要不要冒險回去撿 */
const SHARD = { ticks: sec(5), mp: 8, healPct: 4 };
const star = (x: number, y: number, r: number, every: number, off: number, pct = 14): StageVent => ({ x: c(x), y: c(y), r: u(r), everyTicks: sec(every), warnTicks: sec(1.5), offsetTicks: sec(off), pct, nightEveryTicks: Math.round(sec(every) * 0.7), shard: SHARD });
export const STARFALL_STARS: readonly StageVent[] = [
  star(24, 61, 1.8, 6, 0),
  star(19, 58, 1.5, 6, 1.5),
  star(29, 59, 1.5, 6, 3),
  star(17, 64, 1.5, 6.5, 4.5),
  star(31, 65, 1.5, 6.5, 2.2),
  star(24, 55, 1.4, 5.5, 3.8),
  star(17, 9, 1.7, 8, 0, 12),
  star(31, 9, 1.7, 8, 2.7, 12),
  star(24, 17, 1.7, 8, 5.3, 12),
];

/** 彗星巡者（白天）的巡邏路線：墜星原繞一圈（經過好幾個落點，可以引牠去挨星星） */
export const COMET_PATROL: readonly { x: number; y: number }[] = [
  [18, 56], [30, 56], [31, 66], [18, 66],
].map(([x, y]) => ({ x: c(x!), y: c(y!) }));

/** 星蝕狼（深夜限定，第 31 輪）：晶簇林 ↔ 墜星原北緣 ↔ 碎星迴廊來回（不進營地） */
export const ECLIPSE_PATROL: readonly { x: number; y: number }[] = [
  [11, 37], [12, 50], [24, 55], [35, 49], [33, 37], [35, 49], [24, 55], [12, 50],
].map(([x, y]) => ({ x: c(x!), y: c(y!) }));

export function makeStarfallStage(): StageDefinition {
  return {
    id: 'starfall', name: '星隕高原', timeLimitTicks: sec(60 * 60), player: { x: c(24), y: c(84) },
    mapAi: true, reviveAtCampfire: true, loot: true,
    // 通關後的挑戰：建議 Lv14 以上；小怪物品等級比裂谷再高 2～3、守望者掉物品等級 13
    gearDrops: {
      star_wolf: { chance: 7, ilvl: 10, rarity: [64, 30, 6] },
      star_shroom: { chance: 7, ilvl: 10, rarity: [64, 30, 6] },
      crystal_golem: { chance: 9, ilvl: 11, rarity: [58, 34, 8] },
      astral_alpha: { chance: 100, ilvl: 13, rarity: [0, 40, 60] },
      comet_stalker: { chance: 100, ilvl: 13, rarity: [0, 35, 65] },
      eclipse_wolf: { chance: 100, ilvl: 13, rarity: [0, 30, 70] },
      star_sentinel: { chance: 100, ilvl: 13, rarity: [0, 20, 80], count: 2, firstRare: true },
    },
    bless: true, // 燼火祝福（P2-d，第 163 輪，D-353）：四張圖都開
    progression: { xp: { star_wolf: 18, star_shroom: 17, crystal_golem: 22, astral_alpha: 160, comet_stalker: 180, eclipse_wolf: 200, star_sentinel: 480 }, maxLevel: 20, hpPctPerLevel: 6, atkPctPerLevel: 5 },
    viewUnits: 1300,
    intro: '通關後的挑戰：打倒星骸守望者！\n藍圈＝星星要砸下來・建議 Lv14＋裝備',
    enemies: [{ enemyId: 'star_sentinel', x: STARFALL_SENTINEL.x, y: STARFALL_SENTINEL.y, hpPct: 80, atkPct: 30 }],
    bossZone: { x: STARFALL_SENTINEL.x, y: c(11), r: u(11), respawnTicks: sec(60), fury: { hpPct: 150, atkPct: 140, cdPct: 25, ilvlPlus: 3, rarity: [0, 10, 90], count: 3 } },
    night: { hpPct: 60, atkPct: 40, ilvlPlus: 2, lootPct: 50 },
    arena: { w: u(W), h: u(H), solid: { cell: u(1), rows: [...STARFALL_ROWS] } },
    riot: { everyTicks: [sec(300), sec(480)], count: [4, 6], enemyId: 'star_wolf', eliteId: 'astral_alpha', eliteChance: 20, hpPct: 30, lootPct: 100 },
    eliteAffixes: { chancePct: 70 },
    // 遠征（R2，D-421）：BattleSetup.run 才開；5 分鐘叫出 Boss、2 分鐘內沒打倒就逃走
    survivor: { waveTicks: sec(3), waveCount: [1, 1], maxAlive: 22, ringUnits: 9, roster: [['star_wolf', 'star_shroom'], ['star_wolf', 'star_wolf', 'star_shroom'], ['star_wolf', 'star_shroom', 'crystal_golem'], ['star_wolf', 'crystal_golem', 'astral_alpha']], eliteTicks: sec(45), eliteId: 'comet_stalker', hpPctPerMin: 30, bossAtTicks: sec(300), bossLimitTicks: sec(120), bossIdx: 0, dropEvery: 4 },
    hiddenElite: { streak: 12, enemyId: 'astral_alpha', hpPct: 150, atkPct: 60, lootPct: 200 },
    chests: [
      { id: 'sf_camp_nook', x: c(20), y: c(82), loot: { dust: 12, gold: 100 } },
      { id: 'sf_field_heart', x: c(22), y: c(67), loot: { crystal: 3, gold: 160 } },
      { id: 'sf_grove_end', x: c(10), y: c(48), loot: { crystal: 3, dust: 12, gold: 140 } },
      { id: 'sf_hall_end', x: c(40), y: c(44), loot: { crystal: 2, potion: 5, gold: 140 } },
      { id: 'sf_night_field', x: c(31), y: c(65), loot: { crystal: 4, potion: 3, gold: 160 }, nightOnly: true },
      { id: 'sf_night_crater', x: c(33), y: c(13), loot: { crystal: 4, dust: 12, gold: 180 }, nightOnly: true },
    ],
    vents: [...STARFALL_STARS],
    campfires: [{ id: 'sf_south', x: c(24), y: c(80) }, { id: 'sf_obs', x: c(22), y: c(29) }],
    zones: [
      { name: '隕星坑', hint: '星骸守望者的坑・坑邊也會落星', danger: true, x0: 0, y0: 0, x1: u(W), y1: u(23) },
      { name: '觀星營地', hint: '兩條路在這裡會合・營火可以休息', x0: 0, y0: u(23), x1: u(W), y1: u(34) },
      { name: '晶簇林', hint: '路窄又彎・星芒菇躲在晶柱後面', danger: true, x0: 0, y0: u(34), x1: u(24), y1: u(54) },
      { name: '碎星迴廊', hint: '路比較寬・星輝首領守在中段', danger: true, x0: u(24), y0: u(34), x1: u(W), y1: u(54) },
      { name: '墜星原', hint: '危險：藍白色的圈＝星星要砸下來了', danger: true, x0: 0, y0: u(54), x1: u(W), y1: u(72) },
      { name: '高原營地', hint: '往北走・點營火可以休息', x0: 0, y0: u(72), x1: u(W), y1: u(H) },
    ],
    spawnGroups: [
      { id: 'sf_field_wolves', enemyId: 'star_wolf', cx: c(21), cy: c(62), spawnRadius: u(2), maxAlive: 3, respawnTicks: sec(30) },
      { id: 'sf_field_golem', enemyId: 'crystal_golem', cx: c(28), cy: c(57), spawnRadius: u(1.5), maxAlive: 2, respawnTicks: sec(35) },
      { id: 'sf_grove_shrooms', enemyId: 'star_shroom', cx: c(12), cy: c(44), spawnRadius: u(1), maxAlive: 2, respawnTicks: sec(40), hpPct: 20, atkPct: 10, lootPct: 30 },
      { id: 'sf_grove_wolves', enemyId: 'star_wolf', cx: c(11), cy: c(38), spawnRadius: u(1.2), maxAlive: 3, respawnTicks: sec(30), hpPct: 20, atkPct: 10, lootPct: 30 },
      { id: 'sf_hall_golems', enemyId: 'crystal_golem', cx: c(34), cy: c(51), spawnRadius: u(1.5), maxAlive: 2, respawnTicks: sec(35), hpPct: 20, atkPct: 10, lootPct: 30 },
      { id: 'sf_hall_alpha', enemyId: 'astral_alpha', cx: c(37), cy: c(45), spawnRadius: u(0.5), maxAlive: 1, respawnTicks: sec(180), tier: 'elite', lootPct: 100, aggroUnits: 5 },
      { id: 'sf_hall_shrooms', enemyId: 'star_shroom', cx: c(35), cy: c(38), spawnRadius: u(1), maxAlive: 2, respawnTicks: sec(40), hpPct: 40, atkPct: 20, lootPct: 40 },
      // 彗星巡者（白天）：在墜星原繞圈，看得到橘藍色的仇恨圈與視線
      { id: 'sf_comet', enemyId: 'comet_stalker', cx: COMET_PATROL[0]!.x, cy: COMET_PATROL[0]!.y, spawnRadius: u(0.3), maxAlive: 1, respawnTicks: sec(180), tier: 'elite', lootPct: 100, aggroUnits: 4, patrol: COMET_PATROL },
      // 星蝕狼（深夜限定）：兩條路之間來回，會在你腳下召來小墜星
      { id: 'sf_night_eclipse', enemyId: 'eclipse_wolf', cx: ECLIPSE_PATROL[0]!.x, cy: ECLIPSE_PATROL[0]!.y, spawnRadius: u(0.3), maxAlive: 1, respawnTicks: sec(180), tier: 'elite', lootPct: 100, nightOnly: true, aggroUnits: 4, patrol: ECLIPSE_PATROL },
      { id: 'sf_stair_pack', enemyId: 'star_wolf', cx: c(24), cy: c(24), spawnRadius: u(1.2), maxAlive: 3, respawnTicks: sec(30), hpPct: 60, atkPct: 30, lootPct: 80 },
    ],
  };
}
