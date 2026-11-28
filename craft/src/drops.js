/* =========================================================
   落ちて いる アイテム（ドロップ）
   - ブロックを こわすと 小さな アイテムが ポンと 出て、少し ころがる
   - のるんが 近づくと 吸いよせられ、さわると 持ち物に 入る
   - 持ち物から すてた 物も ここに 落ちる（すてた 物は 一度 はなれてから でないと 吸いこまない）
   - セーブには 入れない。DROP.life 秒で 消える。DROP.max こ を こえたら 古い 物から 消す
   - 近くで 止まって いる 同じ 物は 1つに まとめる（数を へらして 軽く する）
   ========================================================= */
import * as THREE from "three";
import { WORLD, DROP } from "./config.js";
import { B, BLOCKS } from "./blocks.js";
import { COLORS } from "./colors.js";
import { GRID } from "./textures.js";

const E = 0.002;
/* 面ごとの 明るさ（mesher と 同じ くらい）。BoxGeometry の 面の 順：+x, -x, +y, -y, +z, -z */
const SHADE = [0.82, 0.82, 1.0, 0.55, 0.7, 0.7];

export class Drops {
  /* iconOf(id, look)：ブロックで ない 物（と 十字の 置物）の 絵（canvas） */
  constructor(scene, atlasTex, iconOf) {
    this.scene = scene; this.atlasTex = atlasTex; this.iconOf = iconOf;
    this.list = [];
    this.geos = new Map(); this.mats = new Map();
    this.light = 1; this.mergeT = 0;
  }

  /* 見た目の 部品（ブロックは 小さな 立方体、それ以外は いつも こちらを 向く 絵） */
  part(look) {
    const def = BLOCKS[look];
    if (def && !def.cross && !def.flat) {
      if (!this.geos.has(look)) {
        const s = DROP.size, geo = new THREE.BoxGeometry(s, s, s);
        const uv = geo.attributes.uv, col = new Float32Array(uv.count * 3);
        const tiles = [def.side, def.side, def.top, def.bottom, def.side2 !== undefined ? def.side2 : def.side, def.side2 !== undefined ? def.side2 : def.side];
        for (let i = 0; i < uv.count; i++) {
          const f = Math.floor(i / 4), t = tiles[f], tu = t % GRID, tv = Math.floor(t / GRID);
          const u = uv.getX(i), v = uv.getY(i);
          uv.setXY(i, (tu + (u ? 1 - E : E)) / GRID, 1 - (tv + (v ? E : 1 - E)) / GRID);
          col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = SHADE[f];
        }
        geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
        this.geos.set(look, geo);
      }
      if (!this.mats.has(look)) {
        const c = def.color !== undefined ? COLORS[def.color] : null;
        const m = new THREE.MeshBasicMaterial({ map: this.atlasTex, vertexColors: true, alphaTest: 0.5, side: look === B.GLASS ? THREE.DoubleSide : THREE.FrontSide });
        m.userData = { base: new THREE.Color(c ? c.hex : 0xffffff), glow: def.glow || 0 };
        this.mats.set(look, m); this.tint(m);
      }
      return new THREE.Mesh(this.geos.get(look), this.mats.get(look));
    }
    if (!this.mats.has(look)) {
      const t = new THREE.CanvasTexture(this.iconOf(look)); t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
      const m = new THREE.SpriteMaterial({ map: t, alphaTest: 0.1 });
      m.userData = { base: new THREE.Color(0xffffff), glow: 0 };
      this.mats.set(look, m); this.tint(m);
    }
    const s = new THREE.Sprite(this.mats.get(look)); s.scale.setScalar(DROP.size * 1.5);
    return s;
  }
  tint(m) { const k = Math.max(this.light, m.userData.glow); m.color.copy(m.userData.base).multiplyScalar(k); }
  /* まわりの 明るさ（夜・地下で 暗く する。のるんと 同じ 値） */
  setLight(b) {
    if (Math.abs(b - this.light) < 0.01) return;
    this.light = b;
    for (const m of this.mats.values()) this.tint(m);
  }
  /* 数に 合わせて 重ねる 個数（1・2・3こ） */
  shape(d) {
    const want = d.n >= 16 ? 3 : d.n >= 2 ? 2 : 1;
    if (d.group.children.length === want) return;
    while (d.group.children.length) d.group.remove(d.group.children[0]);
    const off = [[0, 0, 0], [0.07, 0.06, -0.06], [-0.06, 0.12, 0.05]];
    for (let i = 0; i < want; i++) { const m = this.part(d.look); m.position.set(...off[i]); d.group.add(m); }
  }

  /* 落とす。id＝持ち物の 番号、look＝見た目の ブロック番号（いろブロックの 色など。省略で id）
     opt：vx, vy, vz（はじめの 速さ）、delay（拾えるまでの 秒）、thrown（すてた 物） */
  spawn(id, n, x, y, z, opt = {}) {
    if (!id || n <= 0) return null;
    while (this.list.length >= DROP.max) this.remove(0);          // 上限：古い 物から 消す
    const a = Math.random() * Math.PI * 2, sp = DROP.popH * (0.5 + Math.random() * 0.5);
    const d = {
      id, n, look: opt.look || id,
      x, y, z,
      vx: opt.vx !== undefined ? opt.vx : Math.cos(a) * sp,
      vy: opt.vy !== undefined ? opt.vy : DROP.popV,
      vz: opt.vz !== undefined ? opt.vz : Math.sin(a) * sp,
      age: 0, delay: opt.delay !== undefined ? opt.delay : DROP.delay,
      thrown: !!opt.thrown, away: !opt.thrown, ground: false, pull: false,
      spin: Math.random() * 6.28, group: new THREE.Group(),
    };
    this.shape(d);
    this.scene.add(d.group);
    this.list.push(d);
    this.place(d);
    return d;
  }
  remove(i) { const d = this.list[i]; this.scene.remove(d.group); this.list.splice(i, 1); }
  clear() { while (this.list.length) this.remove(this.list.length - 1); }

  place(d) {
    const left = DROP.life - d.age;
    d.group.visible = !(left < 8 && Math.floor(left * 4) % 2 === 0);   // 消える 少し 前は ちかちか
    d.group.position.set(d.x, d.y + DROP.size / 2 + (d.ground ? 0.06 + Math.sin(d.age * 3 + d.spin) * 0.05 : 0), d.z);
    d.group.rotation.y = d.spin + d.age * 1.6;
  }

  /* 1つ ぶんの 動き（重力・地面・かべ） */
  physics(d, dt, world) {
    const solid = (x, y, z) => world.solid(Math.floor(x), Math.floor(y), Math.floor(z));
    // ブロックに うまったら（上に 置かれた 時など）上へ にがす
    let guard = 0;
    while (solid(d.x, d.y + 0.01, d.z) && guard++ < WORLD.sy) { d.y = Math.floor(d.y + 0.01) + 1; d.vy = 0; }
    const wet = world.get(Math.floor(d.x), Math.floor(d.y + 0.1), Math.floor(d.z)) === B.WATER;
    if (wet) { d.vy += (1.2 - d.vy) * Math.min(1, dt * 3); d.vx *= Math.exp(-dt * 3); d.vz *= Math.exp(-dt * 3); }   // 水では ゆっくり うく
    else d.vy = Math.max(-20, d.vy - DROP.gravity * dt);
    const r = DROP.size / 2, hy = d.y + 0.05;
    const nx = d.x + d.vx * dt;
    if (nx < r || nx > WORLD.sx - r || solid(nx + Math.sign(d.vx) * r, hy, d.z)) d.vx *= -0.3; else d.x = nx;
    const nz = d.z + d.vz * dt;
    if (nz < r || nz > WORLD.sz - r || solid(d.x, hy, nz + Math.sign(d.vz) * r)) d.vz *= -0.3; else d.z = nz;
    const ny = d.y + d.vy * dt;
    d.ground = false;
    if (d.vy <= 0 && solid(d.x, ny, d.z)) {
      d.y = Math.floor(ny) + 1;
      d.vy = d.vy < -4 ? -d.vy * 0.25 : 0;                    // 強く 落ちたら 少し はねる
      d.ground = d.vy === 0;
    } else if (d.vy > 0 && solid(d.x, ny + DROP.size, d.z)) d.vy = 0;
    else d.y = ny;
    if (d.ground) { const f = Math.exp(-dt * DROP.friction); d.vx *= f; d.vz *= f; }   // ころがって 止まる
  }

  /* 毎コマ。player＝のるんの 体。pick＝拾って よいか（画面が 開いて いる 間は false）
     space(id)＝あと 何こ 入るか、take(id, n)＝入れる（入らなかった 数を 返す）、full(id)＝いっぱいで 拾えない 時 */
  update(dt, world, player, pick, space, take, full) {
    const cx = player.x, cy = player.y + player.h * 0.5, cz = player.z;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i];
      d.age += dt;
      if (d.age > DROP.life || d.y < -10) { this.remove(i); continue; }
      const far = Math.hypot(d.x - cx, d.z - cz);
      if (far > DROP.sleep) { d.group.visible = false; continue; }   // 遠い 物は 止めて おく（消えは しない）
      d.delay -= dt;
      const dx = cx - d.x, dy = cy - (d.y + DROP.size / 2), dz = cz - d.z, dist = Math.hypot(dx, dy, dz);
      if (!d.away && dist > DROP.magnet + 0.4) d.away = true;      // すてた 物は 一度 はなれてから
      d.pull = false;
      if (pick && d.delay <= 0 && d.away && dist < DROP.magnet) {
        if (space(d.id) > 0) {
          if (dist < DROP.reach) {
            const left = take(d.id, d.n);
            if (left <= 0) { this.remove(i); continue; }
            d.n = left; this.shape(d);
          } else {
            // 吸いよせる（近いほど はやい）
            const sp = DROP.pullSpeed * (1 + (DROP.magnet - dist) * 1.5), k = Math.min(1, dt * 10);
            d.vx += (dx / dist * sp - d.vx) * k; d.vy += (dy / dist * sp - d.vy) * k; d.vz += (dz / dist * sp - d.vz) * k;
            d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
            d.pull = true; d.ground = false;
          }
        } else if (dist < DROP.reach) full(d.id);
      }
      if (!d.pull) {
        const steps = dt > 0.02 ? 2 : 1;
        for (let s = 0; s < steps; s++) this.physics(d, dt / steps, world);
      }
      this.place(d);
    }
    // 近くで 止まって いる 同じ 物を まとめる（0.5秒ごと）
    this.mergeT -= dt;
    if (this.mergeT <= 0) {
      this.mergeT = 0.5;
      for (let i = this.list.length - 1; i >= 0; i--) {
        const a = this.list[i];
        if (!a.ground || a.pull) continue;
        for (let j = i - 1; j >= 0; j--) {
          const b = this.list[j];
          if (b.id !== a.id || b.look !== a.look || !b.ground || b.pull || b.n + a.n > DROP.stack) continue;
          if (Math.abs(a.x - b.x) > DROP.mergeR || Math.abs(a.y - b.y) > 0.6 || Math.abs(a.z - b.z) > DROP.mergeR) continue;
          b.n += a.n; b.age = Math.min(b.age, a.age); b.away = b.away && a.away; b.delay = Math.max(b.delay, a.delay);
          this.shape(b); this.remove(i);
          break;
        }
      }
    }
  }
}
