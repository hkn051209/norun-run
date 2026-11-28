/* =========================================================
   ブロックの 集まりを 描画用の 形（メッシュ）に する
   - 16×16 の 柱（チャンク）ごとに 1つ。外から 見える 面だけ 作る
   - 不透明＋ガラス＋おはな等（ぬき）で 1つ、水（半とうめい）で 1つ
   - 頂点ごとに 持たせる 物：
       color＝面の 向きの 明るさ × いろブロックの 色
       light＝(空の 光 0〜1, あかりの 光 0〜1)。昼夜・地下の 明るさは 描く 時に シェーダーで 決める
   ========================================================= */
import * as THREE from "three";
import { WORLD } from "./config.js";
import { B, BLOCKS, isOpaque } from "./blocks.js";
import { COLORS } from "./colors.js";
import { GRID } from "./textures.js";

/* 面の 向きごとの 明るさ（s）。v3.2 で 境目が キツく 見えない ように 差を 小さく した。
   もとの 値（v3.1）：横 0.82／上 1.0／下 0.55／奥 0.7。もどす 時は SOFT_SHADE を false に */
const SOFT_SHADE = true;
const SH = SOFT_SHADE ? { x: 0.9, top: 1.0, bottom: 0.72, z: 0.82 } : { x: 0.82, top: 1.0, bottom: 0.55, z: 0.7 };
const FACES = [
  { d: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: SH.x, k: "side" },
  { d: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: SH.x, k: "side" },
  { d: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: SH.top, k: "top" },
  { d: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: SH.bottom, k: "bottom" },
  { d: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: SH.z, k: "side2" },
  { d: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: SH.z, k: "side2" },
];
const A = 0.14, Z = 0.86;
const CROSS = [
  [[A, 0, A], [Z, 0, Z], [Z, 1, Z], [A, 1, A]], [[Z, 0, Z], [A, 0, A], [A, 1, A], [Z, 1, Z]],
  [[A, 0, Z], [Z, 0, A], [Z, 1, A], [A, 1, Z]], [[Z, 0, A], [A, 0, Z], [A, 1, Z], [Z, 1, A]],
];
const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const E = 0.002;
const WATER_TOP = 0.86;
const WHITE = [1, 1, 1];
const TINT = COLORS.map((c) => { const k = new THREE.Color(c.hex); return [k.r, k.g, k.b]; });

class Buf {
  constructor() { this.p = []; this.c = []; this.u = []; this.l = []; this.i = []; this.n = 0; }
  quad(x, y, z, corners, s, tile, topY, tint, sky, lamp, uvs) {
    const tu = tile % GRID, tv = Math.floor(tile / GRID);
    for (let k = 0; k < 4; k++) {
      const c = corners[k], uv = uvs ? uvs[k] : UV[k];
      this.p.push(x + c[0], y + (c[1] ? c[1] * topY : 0), z + c[2]);
      this.c.push(s * tint[0], s * tint[1], s * tint[2]);
      const uu = Math.min(1 - E, Math.max(E, uv[0])), vv = Math.min(1 - E, Math.max(E, uv[1]));
      this.u.push((tu + uu) / GRID, 1 - (tv + 1 - vv) / GRID);
      this.l.push(sky, lamp);
    }
    const n = this.n;
    this.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
    this.n += 4;
  }
  geometry() {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute("light", new THREE.Float32BufferAttribute(this.l, 2));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

/* マス いっぱいでは ない 形（とびら・はしご・かいだん・やね・たいまつ）。6面を 箱の 大きさで 作り、絵は 面の 大きさに 合わせて 切りとる。
   マスの はしに ある 面だけ、となりが つまって いたら 作らない */
function boxBlock(world, buf, x, y, z, def, glow, lamps) {
  // かいだん・やね（v3.3）は 2つの 箱。面の 明るさは 上の マスから もらう（下半分の 板の 上も 暗く ならない ように）
  const sky = def.boxes ? Math.max(world.skyAt(x, y, z), world.skyAt(x, y + 1, z)) : world.skyAt(x, y, z);
  const lamp = Math.max(glow, lamps.length ? world.lampAt(x + 0.5, y + 0.5, z + 0.5, lamps) : 0);
  for (const b of def.boxes || [def.box]) oneBox(world, buf, x, y, z, def, b, sky, lamp);
}
function oneBox(world, buf, x, y, z, def, b, sky, lamp) {
  const lo = [b[0], b[1], b[2]], hi = [b[3], b[4], b[5]], off = def.uvOff || [0, 0, 0];
  for (const f of FACES) {
    const ax = f.d[0] ? 0 : f.d[1] ? 1 : 2, pos = f.d[ax] > 0;
    if ((pos ? hi[ax] >= 1 : lo[ax] <= 0) && isOpaque(world.get(x + f.d[0], y + f.d[1], z + f.d[2]))) continue;
    const cs = f.c.map((c) => [c[0] ? hi[0] : lo[0], c[1] ? hi[1] : lo[1], c[2] ? hi[2] : lo[2]]);
    // 絵の 座標：x向きの 面は (z, y)、y向きは (x, z)、z向きは (x, y)
    // uvOff：かべの たいまつは 絵を ずらして 床の たいまつと 同じ 所を 使う（v3.3）
    const uvs = cs.map((q) => [q[0] - off[0], q[1] - off[1], q[2] - off[2]]).map((c) => (ax === 0 ? [f.d[0] > 0 ? 1 - c[2] : c[2], c[1]] : ax === 1 ? [c[0], f.d[1] > 0 ? 1 - c[2] : c[2]] : [f.d[2] > 0 ? c[0] : 1 - c[0], c[1]]));
    buf.quad(x, y, z, cs.map((c) => [c[0], c[1] || 0, c[2]]), f.s, def[f.k] !== undefined ? def[f.k] : def.side, 1, WHITE, sky, lamp, uvs);
  }
}

export function buildChunk(world, cx, cz) {
  const S = WORLD.chunk, x0 = cx * S, z0 = cz * S;
  const solidBuf = new Buf(), waterBuf = new Buf();
  const lamps = world.lightsNear(x0, z0, x0 + S - 1, z0 + S - 1);
  const data = world.data, SX = WORLD.sx, SZ = WORLD.sz;
  for (let y = 0; y < WORLD.sy; y++) for (let z = z0; z < z0 + S; z++) for (let x = x0; x < x0 + S; x++) {
    const id = data[x + SX * (z + SZ * y)];
    if (!id) continue;
    const def = BLOCKS[id];
    if (!def) continue;
    const glow = def.glow || 0;
    if (def.box || def.boxes) { boxBlock(world, solidBuf, x, y, z, def, glow, lamps); continue; }
    if (def.cross) {
      const sky = world.skyAt(x, y, z), lamp = Math.max(glow, lamps.length ? world.lampAt(x + 0.5, y + 0.5, z + 0.5, lamps) : 0);
      for (const q of CROSS) solidBuf.quad(x, y, z, q, 1, def.side, id === B.FLOWER ? 0.9 : 1, WHITE, sky, lamp);
      continue;
    }
    const water = id === B.WATER;
    const topY = water && world.get(x, y + 1, z) !== B.WATER ? WATER_TOP : 1;
    const tint = def.color !== undefined ? TINT[def.color] : WHITE;
    for (const f of FACES) {
      const ax = x + f.d[0], ay = y + f.d[1], az = z + f.d[2];
      const nb = world.get(ax, ay, az);
      if (isOpaque(nb)) continue;
      if (nb === id) continue;
      // 面が 向いて いる 先の マスの 明るさ
      const sky = world.skyAt(ax, ay, az);
      const lamp = Math.max(glow, lamps.length ? world.lampAt(ax + 0.5, ay + 0.5, az + 0.5, lamps) : 0);
      (water ? waterBuf : solidBuf).quad(x, y, z, f.c, f.s, f.k === "side2" ? (def.side2 !== undefined ? def.side2 : def.side) : def[f.k], topY, tint, sky, lamp);
    }
  }
  return { solid: solidBuf.geometry(), water: waterBuf.geometry() };
}
