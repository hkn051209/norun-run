/* =========================================================
   ブロックの 一覧（名前・絵は ぜんぶ 自作）
   - 番号は セーブに 入るので、あとから 変えない（足す 時は 後ろに）
   - solid：ぶつかる／opaque：むこうが 見えない／target：ねらえる／breakable：こわせる
   - sky：空を さえぎる（下が「地下」あつかいで 暗く なる）。葉・木・ガラス等は さえぎらない
   - glow：自分の 面が 光る（0〜1）／light：周りを 照らす きょり（あかりけっしょう）
   - 64〜87 は「いろブロック」（64 ＋ 色の 番号）。持ち物の 上では 1種類（番号 64）
   - box：マス いっぱいでは ない 形（[x0,y0,z0,x1,y1,z1]、0〜1）。とびら・はしご（v3.2）
     当たり判定は マス単位の まま（しまった とびら＝ぶつかる／あいた とびら・はしご＝通れる）
   - tall：当たり判定が 1.5マスの 高さ（しまった とびら。1段の 乗りこえで こえられない ように）
   - flat：落ちた 時、小さな ブロックで なく 絵の 板で 見せる／climb：のぼれる（はしご）
   ========================================================= */
import { COLORS } from "./colors.js";

export const B = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, LOG: 5, LEAF: 6,
  PLANK: 7, GLASS: 8, BRICK: 9, WATER: 10, ROCK: 11,
  BENCH: 12, BED: 13, FLOWER: 14,
  SNOW: 15, ICE: 16, COAL: 17, STAR: 18, LAMP: 19, SNOWMAN: 20,
  // v3.2：とびら（しまった 2向き・あいた 2向き）と はしご（かべの 4向き）
  DOOR: 21, DOOR_Z: 22, DOOR_OPEN: 23, DOOR_Z_OPEN: 24,
  LADDER: 25, LADDER_XP: 26, LADDER_ZN: 27, LADDER_ZP: 28,
  COLOR: 64,
};

/* 絵（タイル）の 番号。textures.js の アトラス（8×8）の 中の 場所 */
export const T = {
  GRASS_TOP: 0, GRASS_SIDE: 1, DIRT: 2, STONE: 3, SAND: 4, LOG_SIDE: 5, LOG_TOP: 6,
  LEAF: 7, PLANK: 8, GLASS: 9, BRICK: 10, WATER: 11, ROCK: 12,
  BENCH_TOP: 13, BENCH_SIDE: 14, BED_TOP: 15, BED_SIDE: 16, FLOWER: 17, COLOR: 18,
  SNOW: 19, SNOW_SIDE: 20, ICE: 21, COAL: 22, STAR: 23, LAMP: 24, SNOWMAN: 25, METAL: 26, BENCH_SIDE2: 27,
  DOOR: 28, LADDER: 29,
};

const solid = { solid: true, opaque: true, target: true, breakable: true, sky: true };
const one = (t) => ({ top: t, side: t, bottom: t, icon: t });

export const BLOCKS = [];
const def = (d) => { BLOCKS[d.id] = d; };
def({ id: 1, key: "grass", name: "くさ", top: T.GRASS_TOP, side: T.GRASS_SIDE, bottom: T.DIRT, icon: T.GRASS_SIDE, ...solid });
def({ id: 2, key: "dirt", name: "つち", ...one(T.DIRT), ...solid });
def({ id: 3, key: "stone", name: "いし", ...one(T.STONE), ...solid });
def({ id: 4, key: "sand", name: "すな", ...one(T.SAND), ...solid });
def({ id: 5, key: "log", name: "き", top: T.LOG_TOP, side: T.LOG_SIDE, bottom: T.LOG_TOP, icon: T.LOG_SIDE, ...solid, sky: false });
def({ id: 6, key: "leaf", name: "はっぱ", ...one(T.LEAF), ...solid, sky: false });
def({ id: 7, key: "plank", name: "いた", ...one(T.PLANK), ...solid });
def({ id: 8, key: "glass", name: "ガラス", ...one(T.GLASS), ...solid, opaque: false, sky: false });
def({ id: 9, key: "brick", name: "れんが", ...one(T.BRICK), ...solid });
def({ id: 10, key: "water", name: "みず", ...one(T.WATER), solid: false, opaque: false, target: false, breakable: false, sky: false });
def({ id: 11, key: "rock", name: "そこの いわ", ...one(T.ROCK), ...solid, breakable: false });
def({ id: 12, key: "bench", name: "さぎょうだい", top: T.BENCH_TOP, side: T.BENCH_SIDE, side2: T.BENCH_SIDE2, bottom: T.PLANK, icon: T.BENCH_SIDE, ...solid, sky: false });
def({ id: 13, key: "bed", name: "ベッド", top: T.BED_TOP, side: T.BED_SIDE, bottom: T.PLANK, icon: T.BED_TOP, ...solid, sky: false });
def({ id: 14, key: "flower", name: "おはな", ...one(T.FLOWER), solid: false, opaque: false, target: true, breakable: true, cross: true, sky: false });
def({ id: 15, key: "snow", name: "ゆき", top: T.SNOW, side: T.SNOW_SIDE, bottom: T.DIRT, icon: T.SNOW_SIDE, ...solid });
def({ id: 16, key: "ice", name: "こおり", ...one(T.ICE), ...solid, sky: false });
def({ id: 17, key: "coal", name: "くろいし", ...one(T.COAL), ...solid });
def({ id: 18, key: "star", name: "ほしのいし", ...one(T.STAR), ...solid, glow: 0.62 });
def({ id: 19, key: "lamp", name: "あかりけっしょう", ...one(T.LAMP), ...solid, sky: false, glow: 1, light: true });
def({ id: 20, key: "snowman", name: "ゆきだるま", ...one(T.SNOWMAN), solid: true, opaque: false, target: true, breakable: true, cross: true, sky: false });
/* とびら：板の あつさ 3/16。しまった 時は マスの まん中、あいた 時は 90度 まわって はしに よる。
   DOOR＝横（x）に のびた 板（z の 向きに 通る 入口）、DOOR_Z＝奥（z）に のびた 板 */
const D0 = 6.5 / 16, D1 = 9.5 / 16, DT = 3 / 16;
const door = { ...one(T.DOOR), solid: false, opaque: false, target: true, breakable: true, sky: false, flat: true, door: true, drop: B.DOOR };
def({ id: 21, key: "door", name: "とびら", ...door, solid: true, tall: true, box: [0, 0, D0, 1, 1, D1], toggle: 23 });
def({ id: 22, key: "door-z", name: "とびら", ...door, solid: true, tall: true, box: [D0, 0, 0, D1, 1, 1], toggle: 24 });
def({ id: 23, key: "door-open", name: "とびら", ...door, open: true, box: [0, 0, 0, DT, 1, 1], toggle: 21 });
def({ id: 24, key: "door-z-open", name: "とびら", ...door, open: true, box: [0, 0, 0, 1, 1, DT], toggle: 22 });
/* はしご：かべに はりつく うすい 板（1/16）。かべが どちらに あるかで 4つ。通りぬけられて、中で のぼれる */
const LT = 1 / 16;
const ladder = { ...one(T.LADDER), solid: false, opaque: false, target: true, breakable: true, sky: false, flat: true, climb: true, drop: B.LADDER };
def({ id: 25, key: "ladder", name: "はしご", ...ladder, box: [0, 0, 0, LT, 1, 1] });         // かべが -x 側
def({ id: 26, key: "ladder-xp", name: "はしご", ...ladder, box: [1 - LT, 0, 0, 1, 1, 1] });  // かべが +x 側
def({ id: 27, key: "ladder-zn", name: "はしご", ...ladder, box: [0, 0, 0, 1, 1, LT] });      // かべが -z 側
def({ id: 28, key: "ladder-zp", name: "はしご", ...ladder, box: [0, 0, 1 - LT, 1, 1, 1] });  // かべが +z 側

COLORS.forEach((c, i) => def({
  id: B.COLOR + i, key: "color-" + c.key, name: "いろブロック", ...one(c.fx === "metal" ? T.METAL : T.COLOR), ...solid, color: i,
  glow: c.fx === "glow" ? 1 : c.fx === "metal" ? 0.7 : 0,
}));

export const BLOCK_COUNT = B.COLOR + COLORS.length;   // 88

export const isSolid = (id) => !!BLOCKS[id] && BLOCKS[id].solid;
export const isOpaque = (id) => !!BLOCKS[id] && BLOCKS[id].opaque;
export const isTarget = (id) => !!BLOCKS[id] && BLOCKS[id].target;
export const isSky = (id) => !!BLOCKS[id] && BLOCKS[id].sky;
export const isTall = (id) => !!BLOCKS[id] && !!BLOCKS[id].tall;
export const isClimb = (id) => !!BLOCKS[id] && !!BLOCKS[id].climb;
export const isDoor = (id) => !!BLOCKS[id] && !!BLOCKS[id].door;
export const isColorBlock = (id) => id >= B.COLOR && id < BLOCK_COUNT;
