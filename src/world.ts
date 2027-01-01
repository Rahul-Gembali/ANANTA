import { crossing, seaLink } from "./sealink";
import { railOffset, railPostWidth } from "./rail.ts";
import { tunnel } from "./acoustics.ts";
import { signalAt } from "./pilot.ts";
import { alpine } from "./alpine";
import { perimeter } from "./perimeter";
import { haveli, indiaGate, charminar, fort } from "./monuments";
import { indexCorners, compact, cornerCounts } from "./packing";
import { avenues, waypoint } from "./districts.ts";
import { plaza, stop } from "./landmarks";
import { Instances } from "./instances";
import { cityPlant, plantRadius, setback } from "./planting";
import { asphalt } from "./surfaceFX";
import { gate, market, garlands, trafficAuto } from "./heritage";
import { groveKit } from "./groves";
import { pbr } from "./assets";
import {
  T,
  V,
  box,
  place,
  canvas,
  tex,
  basic,
  metal,
  shape,
  decal,
  clean,
  boxGeo,
  leafGeo,
  rodGeo,
} from "./mesh";
import { Road, random, noise, nearest, biome, clamp, mix } from "./drive.ts";
type P = [number, number, number];
// @world/batch — static geometry shares vertex colours within each stream section
class Batch {
  glass: Batch;
  lime: Batch;
  brass: Batch;
  rocky: Batch;
  stone: Batch;
  plants: number[][] = [];
  soil: Batch;
  pos: number[] = [];
  colors: number[] = [];
  norm: number[] = [];
  paint = new T.Color();
  tri(a: P, b: P, c: P, color: any) {
    this.pos.push(...a, ...b, ...c);
    let t = this.paint.set(color);
    const n = V(...b)
      .sub(V(...a))
      .cross(V(...c).sub(V(...a)))
      .normalize();
    for (let i = 0; i < 3; i++) {
      this.colors.push(t.r, t.g, t.b);
      this.norm.push(n.x, n.y, n.z);
    }
  }
  quad(a: P, b: P, c: P, d: P, color: any) {
    this.tri(a, b, c, color);
    this.tri(c, d, a, color);
  }
  geo(geo: T.BufferGeometry, x, y, z, w, h, d, col, ang = 0, lean = 0) {
    this.instances.add(geo, x, y, z, w, h, d, col, ang, lean);
  }
  instances = new Instances();
  box(x, y, z, w, h, d, col, ang = 0) {
    this.geo(boxGeo, x, y, z, w, h, d, col, ang);
  }
  build(group, m, shadow = true) {
    this.instances.build(group, m, shadow);
    if (!this.pos.length) return;
    let g = new T.BufferGeometry();
    for (let [key, data] of Object.entries({
      position: this.pos,
      normal: this.norm,
      color: this.colors,
    }))
      g.setAttribute(key, new T.Float32BufferAttribute(data, 3));
    if (m.map || m.normalMap || m.userData.alpine) {
      const uv = [];
      for (let i = 0; i < this.pos.length; i += 3) {
        const [x, y, z] = [this.pos[i], this.pos[i + 1], this.pos[i + 2]];
        const h = Math.abs(this.norm[i + 1]) > 0.72,
          ax = Math.abs(this.norm[i]) > Math.abs(this.norm[i + 2]);
        const unit = m.userData.unit || 8;
        if (m.userData.alpine) uv.push((x + y * 0.36) / 8, (z + y * 0.28) / 8);
        else uv.push((!h && ax ? z : x) / unit, (h ? z : y) / unit);
      }
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    }
    let mesh = place(group, indexCorners(g), m);
    compact(mesh);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    return mesh;
  }
}
const rockShape = indexCorners(new T.DodecahedronGeometry(1, 1));
indexCorners(leafGeo);
const cone = new T.ConeGeometry(1, 1, 8),
  dome = new T.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
// One indexed palm crown per world seed. Sharing the fronds keeps the
// streaming cost independent of the number of palms along a coastal bend.
function palmCrown(seed: number) {
  const b = new Batch(),
    r = random(seed * 191 + 9);
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4,
      len = 2.4 + r() * 2.45,
      raise = (k % 3) * 0.41 - 0.18;
    function pt(t: number, d = 0): P {
      return [
        len * t * Math.cos(a) + d * Math.sin(a),
        len * (raise * t - 0.63 * t * t + 0.56 * t) + Math.abs(d) * -0.62,
        len * t * Math.sin(a) - d * Math.cos(a),
      ];
    }
    let color = [0x365830, 0x30492b, 0x597431, 0x355643][k % 4];
    for (let j = 0; j < 8; j++) {
      let v = j / 8,
        t = v + 0.13,
        w = Math.sin(v * 3.14) * 0.34 + 0.065;
      for (let side of [-1, 1])
        b.quad(
          pt(v),
          pt(t),
          pt(t + 0.08, side * w * 0.76),
          pt(v + 0.04, side * w),
          color,
        );
    }
  }

  const g = new T.BufferGeometry();
  for (const [name, a] of Object.entries({
    position: b.pos,
    normal: b.norm,
    color: b.colors,
  }))
    g.setAttribute(name, new T.Float32BufferAttribute(a, 3));
  indexCorners(g);
  const m = new T.Mesh(g);
  compact(m);
  return m;
}
let crown: T.Mesh,
  palmSeed = -1;
function palm(b: Batch, x, y, z, r, scale = 1) {
  const h = (7 + r() * 7) * scale,
    lean = (r() - 0.5) * 3;
  b.geo(
    rodGeo,
    x + lean * 0.5,
    y + h * 0.5,
    z,
    0.165 * scale,
    h,
    0.155 * scale,
    0x533930,
    0,
    lean,
  );
  x += lean;
  y += h;

  const angle = r() * Math.PI * 2,
    size = scale * (0.9 + 0.1 * r());
  const { position: c, scale: q } = crown;
  b.geo(
    crown.geometry,
    x + size * (Math.cos(angle) * c.x - Math.sin(angle) * c.z),
    y + size * c.y,
    z + size * (Math.sin(angle) * c.x + Math.cos(angle) * c.z),
    q.x * size,
    q.y * size,
    q.z * size,
    0xffffff,
    angle,
  );
}
function tree(b: Batch, x, y, z, r, snow = false) {
  const h = 6 + r() * 6.4;
  b.plants.push([x, y - 0.14, z, h, snow ? 2 : 0]);
}
function pavilion(b: Batch, x, y, z, w, ochre = 0xbf6039) {
  b.box(x, y + 0.33, z, w * 1.2, 0.7, w * 1.2, 0xd9975c);
  for (let side of [-1, 1])
    for (let j of [-1, 1]) {
      b.geo(
        rodGeo,
        x + side * w * 0.4,
        y + w * 0.37,
        z + j * w * 0.4,
        w * 0.066,
        w * 0.74,
        w * 0.066,
        ochre,
      );
      b.box(
        x + side * w * 0.4,
        y + w * 0.62,
        z + j * w * 0.4,
        w * 0.2,
        w * 0.135,
        w * 0.2,
        0xfcc57d,
      );
    }
  b.box(x, y + w * 0.747, z, w * 1.25, w * 0.091, w * 1.25, ochre);
  b.box(x, y + w * 0.81, z, w * 1.34, 0.16, w * 1.34, 0xffcc85);
  b.geo(dome, x, y + w * 0.81, z, w * 0.5, w * 0.58, w * 0.5, ochre);
  b.geo(cone, x, y + w * 1.47, z, 0.18, w * 0.31, 0.18, 0xf6be42);
}
function palace(b: Batch, x, z) {
  b.stone.box(x, 4.8, z, 32, 9.6, 22, 0xffddc9);
  for (let j = -3; j <= 3; j++) {
    let X = x + j * 4.35;
    for (let side of [-1, 1]) {
      const Z = z + 11 * side;
      b.box(X, 3, Z, 3, 6, 0.16, 0x522e32);
      b.geo(dome, X, 6, Z, 1.5, 2, 0.15, 0x522e32);
      b.box(X + 2, 4.2, Z, 0.46, 8.4, 0.6, 0xffcb8a);
    }
  }
  for (let k = 0; k < 3; k++)
    b.box(x, 8.65 + k * 0.45, z, 33 + k, 0.23, 23 + k, 0xf8bc77);
  for (let j of [-1, 1])
    for (let k of [-1, 1]) pavilion(b, x + j * 13, 9.7, z + 8 * k, 5);
  pavilion(b, x, 9.7, z, 10, 0xe6914c);
}
function tea(group, b: Batch, x, y, z, which = 0) {
  b.box(x, y + 1.9, z, 12, 3.8, 7, which ? 0xdfa159 : 0xe7a581);
  b.box(x, y + 1.5, z + 3.55, 9, 2.9, 0.18, 0x513531);
  b.box(x, y + 1.2, z + 3.86, 8, 0.53, 0.54, 0x99513b);
  b.box(x, y + 4, z, 14, 0.36, 9, 0x943920);
  for (let i = -4; i <= 4; i++)
    b.box(
      x + i * 1.39,
      y + 3.25,
      z + 4,
      1.391,
      0.63,
      1.68,
      i % 2 ? 0xe05836 : 0xffeaac,
    );
  for (let side of [-1, 1])
    b.box(x + side * 5, y + 1.8, z + 4.4, 0.15, 3.6, 0.15, 0xe6d098);
  decal(
    group,
    which ? "SAFFRON DHABA" : "KONKAN CHAI",
    9,
    1.45,
    x,
    y + 4.69,
    z + 3.75,
    "#8c3318",
    "#ffeda8",
  );
}
function cityCell(group, b: Batch, lit: Batch, i, j, seed) {
  let r = random(87 * i + j * 145 + seed * 617),
    k = Math.abs(i * 7 + j * 3);
  const kind = avenues.get(i + "," + j);
  if (i === -1 && j === 0) {
    b.stone.box(56, 0.063, -56, 92, 0.13, 92, 0xc8b3a1);
    haveli(b, lit);
    charminar(group, b, lit, 90, -46);
    fort(group, b, lit, 83, -80);
    for (let k = 0; k < 4; k++) {
      const x = 18 + 14 * k,
        h = 12 + r() * 12;
      b.stone.box(x, h * 0.5, -77, 13, h, 26, 0xffc293);
      for (let n = 3; n < h; n += 3)
        b.glass.box(x, n, -77, 13.34, 1.68, 26.35, 0x586774);
      pavilion(b, x, h, -77, 7);
    }
    for (let d = 0; d < 6; d++) {
      tree(b, 63, 0, -18 - d * 7, r);
      tree(b, 18 + d * 7, 0, -18, r);
    }
    for (const d of [23, 59, 98]) {
      b.lime.box(88, 0.26, -d, 26, 0.37, 1.36, 0xdbc69c);
      for (let n = 0; n < 6; n++)
        b.plants.push([76 + n * 4.35, 0.33, -d, 0.8, 1]);
    }
  } else if (kind) {
    plaza(group, b, lit, kind, i, j);
    if (i === 0 && j === 0) {
      indiaGate(group, b, lit, -91);
    }
  } else {
    b.stone.box(56, 0.087, -56, 92, 0.18, 92, 0xe4d1cc);
    const center = (i === 0 || i === -1) && Math.abs(j + 0.5) < 2;
    if (center) {
      const side = i === 0 ? 1 : -1;
      for (let n = 0; n < 6; n++)
        market(
          group,
          b,
          lit,
          side,
          -21 - 14 * n,
          (n + (side < 0 ? 2 : 0) + 6 + j) % 6,
        );
      if (i === 0 && (j === 1 || j === -1)) {
        gate(group, b, lit, 0, 0, -55, pavilion);
        if (j === 1)
          decal(
            group,
            "जयपुर    •    JAIPUR",
            9,
            1.53,
            0,
            13.83,
            -52.55,
            "#843326",
            "#ffe5b6",
            66,
          );
        for (let s of [-26, -37, -77, -89]) garlands(b, lit, s);
        for (let d of [-1, 1]) {
          const tuk = new T.Group();
          trafficAuto(tuk);
          tuk.position.set(d * 10.97, 0.18, d < 0 ? -21 : -33);
          tuk.rotation.y = d < 0 ? -0.1 : Math.PI;
          group.add(tuk);
          (group.userData.parked ??= []).push(tuk);
        }
      }
    }
    for (let d = 10; d < 102; d += 2) {
      const k = d % 4 === 0 ? 0xf3cf92 : 0x393435;
      b.box(10.18, 0.19, -d - 1, 0.34, 0.235, 2, k);
      b.box(101.82, 0.19, -d - 1, 0.34, 0.235, 2, k);
      b.box(d + 1, 0.19, -10.18, 2, 0.235, 0.34, k);
      b.box(d + 1, 0.19, -101.82, 2, 0.235, 0.34, k);
    }
    for (let a = 0; a < 2; a++)
      for (let v = 0; v < 2; v++) {
        let x = 34 + a * 44,
          z = -34 - v * 44;
        if ((i === 0 && j === 0 && !a && !v) || r() < 0.19) {
          palace(b, x, z);
          continue;
        }
        if (r() < 0.2) {
          tea(group, b, x, 0.18, z, k % 2);
          continue;
        }
        const H = 11 + Math.floor(r() * 10) * 4,
          glass = r() > 0.52;
        // Set the curtain wall behind structural fins and projecting floor slabs.
        const face = glass ? 0xb8c6cb : [0xd18d5b, 0xd57649, 0xffd399][k % 3];
        b.stone.box(x, H / 2, z, 27, H, 27, glass ? 0x989aab : 0xffd5ab);
        b.box(x, H, z, 30, 0.66, 30, face);
        b.box(x, H + 1.1, z, 13, 2.3, 14, 0x747373);
        b.geo(rodGeo, x + 6, H + 1.67, z + 6, 1.84, 3.25, 1.84, 0x363d46);
        for (let h = 2; h < H; h += 4) {
          b.box(x, h + 1.42, z, 29.9, 0.36, 29.9, face);
          b.box(x, h + 1.09, z, 29.24, 0.28, 29.24, 0x684c41);
          for (let sign of [-1, 1]) {
            const wall = r() < 0.16 ? lit : b.glass;
            const tint = wall === lit ? 0xf7be7b : glass ? 0x5e8199 : 0x394555;
            wall.box(x, h - 0.2, z + sign * 13.6, 27, 2.52, 0.17, tint);
            wall.box(x + sign * 13.6, h - 0.2, z, 0.17, 2.52, 27, tint);
            if (!glass && h > 2) {
              b.box(x, h - 0.64, z + sign * 14.76, 27, 0.55, 0.17, face);
              b.box(x + sign * 14.76, h - 0.64, z, 0.17, 0.55, 27, face);
            }
          }
        }
        for (let d = -13.5; d <= 13.5; d += 3.375) {
          b.box(x + d, H / 2, z, 0.34, H, 29.2, face);
          b.box(x, H / 2, z + d, 29.2, H, 0.34, face);
        }
      }
    for (let d = 18; d < 104; d += 17) {
      if (!(center && i === 0)) {
        if (r() > 0.5) palm(b, 17, 0, -Math.min(95, d), r, 0.8);
        else tree(b, 12, 0, -d, r);
      }
      if (!(center && i === -1)) tree(b, 100, 0, -d, r);
      if (!center || (d > 22 && d < 89)) tree(b, d, 0.16, -12, r);
    }
  }
  for (let k of [18, 55, 92])
    for (let side of [-1, 1]) {
      // Leave open the ends of the curved side roads on either side.
      const connector = avenues.get(i + (side < 0 ? -1 : 0) + "," + j);
      if (connector && k === (Math.sign(connector) === side ? 18 : 92))
        continue;
      if (i === 0 && j === 0) continue;
      let x = side * 9.56;
      b.box(x, 4.1, -k, 0.132, 8.2, 0.132, 0x282a38);
      b.box(x - side, 8.2, -k, 2.2, 0.13, 0.18, 0x222736);
      lit.box(x - side * 1.78, 8.12, -k, 0.99, 0.071, 0.32, 0xffda8a);
    }
  for (let a of [-1, 1])
    for (let k = -4; k <= 4; k++) {
      b.box(k * 2, 0.014, a * 10, 0.91, 0.014, 2.23, 0xe7dac6);
      b.box(a * 10, 0.014, k * 2, 2.23, 0.014, 0.91, 0xe7dac6);
    }
  for (let j = 14; j < 99; j += 7) {
    for (let x of [-8.8, -4.45, 0, 4.45, 8.8]) {
      b.box(
        x,
        0.012,
        -j,
        0.114,
        0.022,
        x % 4.45 === 0 && x !== 0 ? 3 : 7,
        x === 0 ? 0xffbe54 : 0xe6dbc7,
      );
      b.box(
        j,
        0.012,
        x,
        x % 4.45 === 0 && x !== 0 ? 3 : 7,
        0.022,
        0.114,
        x === 0 ? 0xffbe54 : 0xe6dbc7,
      );
    }
  }
}
export function world(scene: T.Scene) {
  const asphaltMat = asphalt(),
    stone = pbr("red_sandstone_wall", 0.88, true),
    winter = pbr("snow_02", 1.26, true),
    dunes = pbr("sand_01", 1.1, true),
    soil = pbr("aerial_grass_rock", 0.55, true),
    rock = pbr("rock_face", 1.15, true),
    groves = groveKit(),
    frost = alpine(winter, rock);
  stone.userData.unit = 4;
  const templeStone = stone.clone();
  templeStone.userData.uplight = true;
  rock.userData.unit = 12;
  winter.userData.unit = 8;
  dunes.userData.unit = 12;
  soil.userData.unit = 16;
  const glass = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.078,
    metalness: 0.74,
    envMapIntensity: 1.45,
    side: T.DoubleSide,
  });
  glass.userData.keep = true;
  const steel = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0.82,
    roughness: 0.31,
  });
  steel.userData.keep = true;
  const lime = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.57,
    metalness: 0.025,
    side: T.DoubleSide,
    normalMap: rock.normalMap,
    normalScale: new T.Vector2(0.095, 0.095),
  });
  const brass = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.83,
    envMapIntensity: 1.48,
    side: T.DoubleSide,
  });
  lime.userData.keep = brass.userData.keep = true;
  const plain = new T.MeshStandardMaterial({
      roughness: 0.77,
      metalness: 0.025,
      vertexColors: true,
      side: T.DoubleSide,
    }),
    glow = basic(0xffffff, { vertexColors: true, side: T.DoubleSide });
  for (let m of [plain, asphaltMat, glow]) m.userData.keep = true;
  let oceanTex = tex(
    canvas(512, 512, (c) => {
      let r = random(84);
      c.fillStyle = "#547b91";
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 16000; i++) {
        c.fillStyle = r() < 0.3 ? "#ffeacb5a" : "#152f5044";
        c.fillRect(r() * 512, r() * 512, r() * 1.44, r() * 19);
      }
    }),
  );
  oceanTex.repeat.set(42, 24);
  let water = place(
    scene,
    new T.PlaneGeometry(1350, 1500),
    new T.MeshStandardMaterial({
      map: oceanTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      metalness: 0.38,
      roughness: 0.27,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  let revision = 0;
  const chunks = new Map<string, T.Group>();
  const vertical = basic(0x62ff90),
    across = basic(0xff331a);
  vertical.userData.keep = across.userData.keep = true;
  // Warm at most one next highway tile between frames. A stale idle callback
  // cannot install an old route after a teleport or a change of seed.
  let queued = 0,
    prepared: T.Group = null,
    readyKey = "",
    generation = 0;
  function discard() {
    generation++;
    if (queued) window.cancelIdleCallback(queued);
    queued = 0;
    readyKey = "";
    if (prepared) clean(prepared);
    prepared = null;
  }
  function prefetch(road: Road, s: number, v: number, low: boolean) {
    if (road.city || Math.abs(v) < 3 || !window.requestIdleCallback) return;
    const dir = Math.sign(v),
      j = Math.floor(s / 80) + dir * (low ? 4 : 7);
    const key = "0," + j;
    if (readyKey === key || chunks.has(key)) return;
    discard();
    const id = generation;
    readyKey = key;
    queued = window.requestIdleCallback((deadline) => {
      if (id !== generation) return;
      queued = 0;
      if (chunks.has(key) || deadline.timeRemaining() < 5) {
        readyKey = "";
        return;
      }
      prepared = create(road, 0, j, false, false, true);
    });
  }
  function create(road: Road, i, j, garage, belt = false, preparing = false) {
    const group = new T.Group(),
      b = new Batch(),
      lit = new Batch(),
      ground = new Batch(),
      rail = new Batch();
    group.userData.city = road.city && !belt;
    b.lime = new Batch();
    b.brass = new Batch();
    b.glass = new Batch();
    b.stone = new Batch();
    b.soil = new Batch();
    b.rocky = new Batch();
    const r = random(99 + road.seed * 456 + i * 4789 + j * 5412),
      s0 = j * 80;
    if (belt) {
      perimeter(group, b, ground, lit, asphaltMat, i, road.seed);
    } else if (road.city) {
      group.position.set(i * 112, 0, -j * 112);
      const tile = place(
        group,
        shape(
          [
            [-10, 0, 10],
            [102, 0, 10],
            [102, 0, -102],
            [-10, 0, -102],
          ],
          [0, 1, 2, 2, 3, 0],
          [0, 0, 14, 0, 14, 14, 0, 14],
        ),
        asphaltMat,
      );
      compact(tile, true);
      tile.receiveShadow = true;
      cityCell(group, b, lit, i, j, road.seed);
      for (const q of b.plants) {
        const [tx, tz] = cityPlant(q[0], -q[2], q[3]);
        q[0] = tx;
        q[2] = -tz;
      }
      const signals = [
        new T.InstancedMesh(leafGeo, vertical, 2),
        new T.InstancedMesh(leafGeo, across, 2),
      ];
      group.add(...signals);
      for (let n = 0; n < 4; n++) {
        const x = [-9.4, 9.4, 9.4, -9.4][n],
          z = [9.4, 9.4, -9.4, -9.4][n];
        const adjacent = avenues.get(
          i + (x < 0 ? -1 : 0) + "," + (j + (z > 0 ? -1 : 0)),
        );
        if (
          (i === 0 && j === 0 && z < 0) ||
          (adjacent && Math.sign(adjacent) === -Math.sign(x * z))
        ) {
          signals[n % 2].setMatrixAt(
            n >> 1,
            new T.Matrix4().makeTranslation(x, -12, z),
          );
          continue;
        }
        b.box(x, 2.4, z, 0.12, 4.8, 0.12, 0x20252b);
        b.box(x, 4.6, z, 0.54, 1.14, 0.54, 0x24252a);
        const light = new T.Matrix4().makeScale(0.26, 0.26, 0.26);
        light.setPosition(
          x + (n % 2 ? Math.sign(x) * 0.27 : 0),
          4.63,
          z + (n % 2 ? 0 : Math.sign(z) * 0.27),
        );
        signals[n % 2].setMatrixAt(n >> 1, light);
      }
    } else {
      const B = biome(s0, road.id, road.seed),
        coast = B === 0,
        snow = B === 5,
        sand = B === 4;
      group.position.set(0, 0, -s0);
      const bridge = !garage && crossing(road, j);
      const landmark = garage ? -1 : waypoint(j, road.seed);
      const shoulder = coast ? 1 : r() > 0.5 ? 1 : -1;
      const coords = [],
        uv = [],
        indices = [];
      const Y = (s) => (garage ? 0 : road.y(s)),
        X = (s) => (garage ? 0 : road.x(s));
      for (let d = 0; d <= 80; d += 4) {
        const z = -d,
          s = s0 + d,
          y = Y(s),
          x = X(s),
          x2 = X(s + 4),
          y2 = Y(s + 4),
          base = coords.length;
        for (let l of [-10, 10]) {
          coords.push([x + l, y, z]);
          uv.push(l / 7, d / 8);
        }
        if (d === 80) break;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        function stripe(l, w, h, col, len = 4) {
          const pt = (v, q): P => [
            mix(x, x2, q / 4) + v,
            mix(y, y2, q / 4) + h,
            z - q,
          ];
          ground.quad(pt(l, 0), pt(l + w, 0), pt(l + w, len), pt(l, len), col);
        }
        for (let sign of [-1, 1]) {
          stripe(sign * 8.77, 0.18, 0.018, 0xeee4cf);
          stripe(sign * 9.22, 0.17, 0.017, 0xf7ae48);
          if (!garage) {
            if (d % 8 === 0) stripe(sign * 4.45, 0.139, 0.014, 0xede9d9, 3.55);
            stripe(sign * 0.118, 0.074, 0.015, 0xffc559);
          }
          const l = sign * railOffset;
          if (!garage || sign === -1) {
            rail.box(x + l, y + 0.422, z, railPostWidth, 0.84, 0.133, 0x4c4a45);
            // Sweep the metal rail along the exact road edge, including grades.
            for (let [a, h, c] of [
              [0.41, 0.47, 0x999d9c],
              [0.47, 0.59, 0x6d7374],
              [0.59, 0.65, 0xb5b7b6],
            ]) {
              rail.quad(
                [x + l, y + a, z],
                [x2 + l, y2 + a, z - 4],
                [x2 + l, y2 + h, z - 4],
                [x + l, y + h, z],
                c,
              );
            }
            rail.box(x + l, y + 0.702, z, 0.114, 0.115, 0.158, 0x252334);
            lit.box(
              x + l - sign * 0.065,
              y + 0.723,
              z,
              0.044,
              0.072,
              0.147,
              0xffb132,
            );
          }
          const land = coast && sign < 0;
          // Blend upland profiles with the beach across three stream chunks.
          const terrain = (ss: number, offset: number): P => {
            const zone = (ss + 240) / 1200,
              frac = clamp(0.5 + 5 * (zone - Math.round(zone))),
              ease = frac * frac * (3 - 2 * frac);
            const ridge =
              0.12 +
              0.48 * noise(ss / 174 + (sign * offset) / 146, road.seed) +
              0.42 * noise(ss / 64 + offset / 118, road.seed + sign * 15) +
              0.16 * Math.cos(ss / 103 + offset / 34);
            function elevation(id: number) {
              const v = offset - 16;
              if (id === 0 && sign === -1) return -Math.min(28, v * 0.88);
              if (id === 4)
                return (
                  v * 0.08 +
                  Math.min(10, v * 0.6) *
                    (0.55 + 0.45 * Math.sin(ss / 31 + offset * 0.156))
                );
              if (id === 1 && sign > 0 && offset < 86) {
                const row = Math.floor(v / 6);
                return (
                  (row * 6 + Math.min(0.7, v - row * 6)) *
                  (0.25 + 0.4 * noise(ss / 226, road.seed))
                );
              }
              if (id === 5) {
                const folds =
                  noise(ss / 27 + offset / 43, road.seed + 19 * sign) - 0.5;
                const crags =
                  noise(ss / 11 - offset / 17, road.seed + 11 * sign) - 0.5;
                const peaks = 1 - 0.64 * clamp((offset - 115) / 170);
                return (
                  peaks *
                  (v * (0.19 + 0.85 * ridge) +
                    Math.min(v * 0.61, 31) * folds +
                    Math.min(v * 0.39, 8) * crags)
                );
              }
              return v * [0.29, 0.93, 0.49, 0, 0.23, 1.31][id] * ridge;
            }
            const pad =
              landmark >= 0 && sign === shoulder
                ? clamp(1 - Math.max(0, Math.abs(ss - s0 - 40) - 16) / 19) *
                  clamp((offset - 10) / 6) *
                  clamp((59 - offset) / 14)
                : 0;
            const h =
              offset <= 16
                ? 0
                : mix(
                    elevation(biome(ss - 120, road.id, road.seed)),
                    elevation(biome(ss + 120, road.id, road.seed)),
                    ease,
                  );
            const estuary = bridge
              ? clamp(Math.min(ss - s0, s0 + 80 - ss) / 14) *
                clamp((offset - 10) / 6) *
                clamp((136 - offset) / 52)
              : 0;
            return [
              X(ss) + offset * sign,
              mix(mix(Y(ss) + h, Y(s0 + 40), pad), -18, estuary) - 0.095,
              s0 - ss,
            ];
          };
          const sections = [
            9.92, 16, 22, 28, 34, 40, 46, 52, 58, 64, 70, 76, 82, 100, 125, 160,
            205, 280, 380,
          ];
          if (B === 1 && sign > 0)
            for (let i = 12; i >= 2; i--)
              sections.splice(i, 0, sections[i] - 1);
          for (let n = 1; n < sections.length; n++) {
            const l1 = sections[n - 1],
              l2 = sections[n];
            const teaRows = B === 1 && sign > 0 && l1 >= 16 && l2 <= 82;
            let tint = teaRows
              ? l2 - l1 === 1
                ? 0x537436
                : 0xbcef59
              : snow
                ? 0xf7fbff
                : sand || land
                  ? 0xffc58a
                  : B === 2
                    ? 0x77ae55
                    : 0xa5be71;
            b.soil.quad(
              terrain(s, l1),
              terrain(s + 4, l1),
              terrain(s + 4, l2),
              terrain(s, l2),
              tint,
            );
          }
          if (snow) {
            // The plough leaves a soft bank from the white edge line to the verge.
            const bank = (ss: number, u: number, h: number): P => {
              const drift = noise(ss / 14, road.seed + sign * 46);
              return [
                X(ss) + sign * (u + drift * 0.43),
                Y(ss) + h * (0.24 + drift * 0.66) - 0.032,
                s0 - ss,
              ];
            };
            const profile = [
              [9.32, 0],
              [10.12, 0.37],
              [10.88, 0.9],
              [11.43, 1],
              [12.44, 0.7],
              [14.56, -0.35],
            ];
            for (let j = 1; j < profile.length; j++) {
              const [u, h] = profile[j - 1],
                [v, k] = profile[j];
              b.soil.quad(
                bank(s, u, h),
                bank(s + 4, u, h),
                bank(s + 4, v, k),
                bank(s, v, k),
                0xffffff,
              );
            }
          }
          if (bridge) continue;
          if (landmark >= 0 && sign === shoulder && Math.abs(d - 40) < 20)
            continue;
          if (d % 8 === 0 && !land && !sand && !(B === 1 && sign > 0)) {
            let size = 1 + r() * (B === 1 ? 9 : 5);
            b.rocky.geo(
              rockShape,
              x +
                sign *
                  setback(
                    X,
                    s,
                    sign * (16 + size * 1.9 + r() * 8),
                    size * 1.25,
                  ),
              y,
              z,
              size * 1.11,
              size,
              size * 1.24,
              snow ? 0xb7cbd9 : 0xd6bda0,
              r() * 7,
            );
          }
          const firstPlant = b.plants.length;
          if (coast) {
            if (sign === -1 && d % 20 === 0) {
              b.rocky.geo(
                rockShape,
                x - setback(X, s, -29 - r() * 13, 12),
                -9,
                z,
                3 + r() * 5,
                2 + r() * 4,
                2 + r() * 6,
                0x998d81,
                r() * 5,
              );
            }
            if (d % 16 === 0 && (!garage || d !== 16 || j !== -1)) {
              const [px, py, pz] = terrain(
                s,
                setback(X, s, sign * (16 + r() * 2), 6.15),
              );
              palm(b, px, py - 0.4, pz, r, 0.82);
            }
          } else if (!sand && (B === 2 || d % 12 === 0))
            tree(b, x + sign * (12 + r() * 5), y - 0.2, z, r, snow);
          if (snow && d % 8 === 0) {
            for (let n of [19, 30, 46]) {
              const [tx, ty, tz] = terrain(s, n + r() * 4);
              tree(b, tx, ty - 0.27, tz, r, true);
            }
          }
          if (sand && d % 8 === 0 && r() > 0.46) {
            const [tx, ty, tz] = terrain(s, 12 + r() * 14);
            b.plants.push([tx, ty - 0.1, tz, 0.54 + r() * 0.65, 1]);
          }
          if (!sand && !land && B === 2)
            for (let k = 0; k < 2; k++)
              tree(b, x + sign * (18 + r() * 22), y, z, r);
          if (!sand && !snow) {
            b.plants.push([
              x + sign * (11.55 + r() * 2),
              y - 0.28,
              z,
              1.1 + r() * 0.83,
              1,
            ]);
            if (((B === 1 && sign < 0) || B === 2) && d % 8 === 0)
              tree(b, x + sign * (18 + r() * 12), y, z, r);
          }
          for (let k = firstPlant; k < b.plants.length; k++) {
            const q = b.plants[k],
              radius = plantRadius(q[4], q[3]);
            const gap = setback(X, s, q[0] - x, radius);
            const [tx, ty] = terrain(s, gap);
            q[0] = tx;
            q[1] = ty - (q[4] === 1 ? 0.07 : 0.19);
          }
          if (!garage && d % 20 === 0) {
            const c = x + sign * 10.47;
            b.box(c, y + 0.63, z, 0.22, 1.26, 0.24, 0xe8ddcd);
            b.box(c, y + 0.94, z, 0.23, 0.31, 0.25, 0x352d28);
            lit.box(c, y + 0.98, z + 0.14, 0.15, 0.094, 0.03, 0xffc349);
          }
          if (!garage && B === 4 && d % 12 === 0)
            b.rocky.geo(
              rockShape,
              x + sign * setback(X, s, sign * (27 + r() * 22), 6),
              y,
              z,
              5,
              4 + r() * 5,
              6,
              0xe2a563,
              r() * 5,
            );
        }
      }
      if (bridge) seaLink(b, lit, rail, X, Y, s0, rodGeo);
      // Sagging roadside power lines on the plains.
      if (!garage && !bridge && (coast || sand))
        for (let d = 0; d < 80; d += 40) {
          const start = s0 + d,
            px = X(start) + 15,
            py = Y(start);
          b.box(px, py + 4.9, -d, 0.21, 10, 0.21, 0x756b60);
          b.box(px, py + 9.4, -d, 3.4, 0.17, 0.16, 0x565150);
          for (const l of [-1.45, 0, 1.45]) {
            b.box(px + l, py + 9.58, -d, 0.13, 0.38, 0.14, 0x333236);
            if (d === 40 && crossing(road, j + 1)) continue;
            const cable = (a, h): P => [
              mix(px, X(start + 40) + 15, a / 40) + l,
              mix(py, Y(start + 40), a / 40) +
                9.76 -
                1.41 * Math.sin((a * Math.PI) / 40) +
                h,
              -d - a,
            ];
            for (let a = 0; a < 40; a += 4)
              b.quad(
                cable(a, 0),
                cable(a + 4, 0),
                cable(a + 4, 0.048),
                cable(a, 0.048),
                0x272831,
              );
          }
        }
      const t = place(group, shape(coords, indices, uv), asphaltMat);
      compact(t, true);
      t.receiveShadow = true;
      if (landmark >= 0)
        stop(
          group,
          b,
          lit,
          landmark,
          X(s0 + 40) + shoulder * setback(X, s0 + 40, shoulder * 29, 15),
          Y(s0 + 40) - 0.08,
          -40,
          shoulder,
        );
      if (!garage && Math.abs(j) % 7 === 1) {
        const x = X(s0 + 36),
          y = Y(s0 + 36);
        for (let sign of [-1, 1])
          b.box(x + 10 * sign, y + 3.84, -36, 0.27, 8, 0.28, 0x474851);
        b.box(x, y + 7.42, -36, 20.6, 0.32, 0.36, 0x5c5753);
        decal(
          group,
          [
            ["पणजी   Panaji", "रत्नागिरी   Ratnagiri", "गोवा   Goa"],
            ["मुन्नार   Munnar", "वायनाड   Wayanad", "कुर्ग   Coorg"],
            ["वन मार्ग   Forest", "कान्हा   Kanha", "सतपुड़ा   Satpura"],
            [],
            ["थार   Thar", "जैसलमेर   Jaisalmer", "बीकानेर   Bikaner"],
            ["मनाली   Manali", "लेह   Leh", "स्पीति   Spiti"],
          ][B][Math.floor(Math.abs(j) / 7) % 3] + "   ↑",
          7,
          1.88,
          x - 3.8,
          y + 7.12,
          -35.76,
          "#176c58",
          "#ffffff",
        );
      }
      if (!garage && tunnel(j, road))
        for (let d = 0; d < 64; d += 4) {
          let x = X(s0 + d),
            y = Y(s0 + d);
          b.box(x, y + 7.6, -d, 27, 1.2, 5, 0x535052);
          for (let side of [-1, 1]) {
            b.box(x + side * 12.75, y + 3.5, -d, 1.4, 7.3, 5, 0x645b57);
            lit.box(x + side * 7, y + 6.94, -d, 0.39, 0.1, 2.6, 0xffe2a2);
          }
        }
    }
    groves.plant(group, b.plants, road.seed);
    b.lime.build(group, lime);
    b.brass.build(group, brass);
    b.glass.build(group, glass, false);
    b.stone.build(group, group.userData.sunTemple ? templeStone : stone);
    b.rocky.build(group, rock);
    const surface = biome(s0, road.id, road.seed);
    b.soil.build(
      group,
      surface === 5 ? frost : surface === 4 ? dunes : soil,
      false,
    );
    rail.build(group, steel);
    ground.build(group, plain, false);
    b.build(group, plain);
    lit.build(group, glow, false);
    group.traverse((m: any) => {
      if (!m.isMesh) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      if (m.isInstancedMesh && !m.boundingSphere) m.computeBoundingSphere();
      m.frustumCulled = true;
    });
    if (!preparing) {
      scene.add(group);
      revision++;
    }
    return group;
  }
  function reset() {
    discard();
    for (let g of chunks.values()) clean(g);
    chunks.clear();
  }
  function stream(road: Road, x, s, ox, os, garage, low, o, t) {
    const bulbs = { green: 0x52ff86, amber: 0xffb51b, red: 0xff3217 };
    vertical.color.set(bulbs[signalAt(t, false)]);
    across.color.set(bulbs[signalAt(t, true)]);
    if (!crown || road.seed !== palmSeed) {
      crown?.geometry.dispose();
      crown = palmCrown(road.seed);
      palmSeed = road.seed;
    }
    const wanted = new Set<string>();
    const city = road.city;

    function want(i, j) {
      let key = i + "," + j;
      wanted.add(key);
      if (prepared && key === readyKey && !chunks.has(key)) {
        chunks.set(key, prepared);
        scene.add(prepared);
        revision++;
        prepared = null;
        readyKey = "";
      }
      if (!chunks.has(key)) chunks.set(key, create(road, i, j, garage));
      let g = chunks.get(key);
      g.position.x = (city ? i * 112 : 0) - ox;
      g.position.z = os - j * (city ? 112 : 80);
      const distance = city
        ? Math.hypot(i * 112 + 56 - x, j * 112 + 56 - s)
        : Math.abs(j * 80 + 40 - s);
      g.userData.setTrees?.(distance);
      for (const adjust of g.userData.lods || []) adjust(distance);

      for (const tuk of g.userData.parked || []) tuk.visible = !o.solo;
    }
    if (city) {
      let n = garage || low ? 1 : 2;
      if (!garage)
        for (let side = 0; side < 4; side++) {
          const key = "ring" + side;
          // Stream quarters independently. Keep them through the floating origin shift.
          if ([s, x, -s, -x][side] < (chunks.has(key) ? -82 : 12)) continue;
          wanted.add(key);
          if (!chunks.has(key))
            chunks.set(key, create(road, side, 0, false, true));
          const quarter = chunks.get(key);
          quarter.position.set(-ox, 0, os);
          const gap = Math.abs(510 - [s, x, -s, -x][side]);
          for (const adjust of quarter.userData.lods || []) adjust(gap);
        }
      for (
        let i = Math.floor((x + 10) / 112) - n;
        i <= Math.floor((x + 10) / 112) + n;
        i++
      )
        for (
          let j = Math.floor((s + 10) / 112) - n;
          j <= Math.floor((s + 10) / 112) + n;
          j++
        )
          if (i >= -3 && i <= 2 && j >= -3 && j <= 2) want(i, j);
      // Keep the north and south sight lines open beyond the gateway.
      if (Math.abs(x) < 15) {
        const center = Math.floor((s + 10) / 112);
        for (const i of [-1, 0])
          for (const j of [center - n - 1, center + n + 1])
            if (j >= -3 && j <= 2) want(i, j);
      }
    } else {
      let n = garage ? 1 : low ? 3 : 6;
      for (let j = Math.floor(s / 80) - n; j <= Math.floor(s / 80) + n; j++)
        want(0, j);
    }
    for (let [k, g] of chunks)
      if (!wanted.has(k)) {
        clean(g);
        chunks.delete(k);
        revision++;
      }

    water.visible =
      !city &&
      [s - 540, s, s + 540].some((q) => biome(q, road.id, road.seed) === 0);
    water.position.set(-300 - ox, -9, os - s);
    oceanTex.offset.set(t * 0.006, (s * 24) / 1500);
    let wet = Math.max(
      o.wetness * 0.01,
      ["Rain", "Storm"].includes(o.weather) ? o.weatherIntensity / 100 : 0,
    );
    asphaltMat.roughness = mix(0.885, 0.48, wet);
    asphaltMat.metalness = mix(0.03, 0.3, wet);
    asphaltMat.color.set(0xe1dfe2).multiplyScalar(1 - 0.58 * wet);
  }
  return {
    stream,
    prefetch,
    reset,
    chunks,
    water,
    asphaltMat,
    light: groves.light,
    cornerCounts,
    get revision() {
      return revision;
    },
  };
}
