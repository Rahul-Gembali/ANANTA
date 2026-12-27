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
import { Road, random, rand, nearest, biome, clamp, mix } from "./drive.ts";
type P = [number, number, number];
// @world/batch — static geometry shares vertex colours within each stream section
class Batch {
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
    const sin = Math.sin(ang),
      cos = Math.cos(ang),
      a = geo.attributes.position,
      n = geo.attributes.normal,
      ix = geo.index;
    let t = this.paint.set(col);
    for (let j = 0; j < (ix?.count || a.count); j++) {
      const i = ix ? ix.getX(j) : j,
        X = a.getX(i) * w + a.getY(i) * lean,
        Z = a.getZ(i) * d;
      this.pos.push(
        x + X * cos - Z * sin,
        y + a.getY(i) * h,
        z + Z * cos + X * sin,
      );
      this.norm.push(
        n.getX(i) * cos - n.getZ(i) * sin,
        n.getY(i),
        n.getZ(i) * cos + n.getX(i) * sin,
      );
      this.colors.push(t.r, t.g, t.b);
    }
  }
  box(x, y, z, w, h, d, col, ang = 0) {
    this.geo(boxGeo, x, y, z, w, h, d, col, ang);
  }
  build(group, m, shadow = true) {
    if (!this.pos.length) return;
    let g = new T.BufferGeometry();
    for (let [key, data] of Object.entries({
      position: this.pos,
      normal: this.norm,
      color: this.colors,
    }))
      g.setAttribute(key, new T.Float32BufferAttribute(data, 3));
    g.computeBoundingSphere();
    let mesh = place(group, g, m);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    return mesh;
  }
}
const cone = new T.ConeGeometry(1, 1, 8),
  dome = new T.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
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
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4,
      len = (2.4 + r() * 2.45) * scale,
      raise = (k % 3) * 0.41 - 0.18;
    function pt(t: number, d = 0): P {
      return [
        x + len * t * Math.cos(a) + d * Math.sin(a),
        y + len * (raise * t - 0.63 * t * t + 0.56 * t) + Math.abs(d) * -0.62,
        z + len * t * Math.sin(a) - d * Math.cos(a),
      ];
    }
    let color = [0x365830, 0x30492b, 0x597431, 0x355643][k % 4];
    for (let j = 0; j < 8; j++) {
      let v = j / 8,
        t = v + 0.13,
        w = (Math.sin(v * 3.14) * 0.34 + 0.065) * scale;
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
}
function tree(b: Batch, x, y, z, r, snow = false) {
  let h = 4 + r() * 9;
  b.box(x, y + h * 0.4, z, 0.36, h * 0.84, 0.36, 0x4b3422);
  for (let i = 0; i < 3; i++)
    b.geo(
      snow ? cone : leafGeo,
      x + (snow ? 0 : r() * 2 - 1),
      y + h * (0.48 + i * 0.16),
      z,
      h * (0.29 - i * 0.039),
      h * (snow ? 0.6 : 0.33),
      h * 0.24,
      snow
        ? [0x36545b, 0x65828a, 0xe6f6ff][i]
        : [0x274437, 0x507132, 0x678237][i],
      r() * 5,
    );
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
  b.box(x, 4.8, z, 32, 9.6, 22, 0xb55b36);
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
function cityCell(group, b: Batch, lit: Batch, i, j) {
  let r = random(87 * i + j * 145),
    k = Math.abs(i * 7 + j * 3);
  b.box(56, 0.087, -56, 92, 0.18, 92, 0xb3a29a);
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
      b.box(
        x,
        H * 0.5,
        z,
        29,
        H,
        29,
        glass ? 0x486983 : [0xce9670, 0xc0744f, 0xffd799][k % 3],
      );
      b.box(x, H, z, 30, 0.56, 30, 0xf2cea2);
      b.box(x, H + 0.89, z, 15, 2, 15, 0x747373);
      for (let d of [-1, 1])
        for (let h = 2; h < H - 1; h += 4) {
          let material = r() < 0.22 ? lit : b,
            clr = material === lit ? 0xffd997 : glass ? 0x233c52 : 0x384356;
          material.box(x, h, z + d * 14.56, 27, 1.92, 0.16, clr);
          material.box(x + d * 14.56, h, z, 0.16, 1.92, 27, clr);
        }
      for (let d = -12; d < 13; d += 5) {
        b.box(x + d, H / 2, z, 0.52, H, 29.5, 0xdfba91);
        b.box(x, H / 2, z + d, 29.5, H, 0.52, 0xdfba91);
      }
    }
  for (let d = 18; d < 104; d += 17) {
    if (r() > 0.5) palm(b, 12, 0, -d, r, 0.8);
    else tree(b, 12, 0, -d, r);
    tree(b, 100, 0, -d, r);
    tree(b, d, 0, -12, r);
  }
  for (let k of [18, 55, 92])
    for (let side of [-1, 1]) {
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
function asphalt() {
  let t = tex(
    canvas(512, 512, (c) => {
      const r = random(554),
        pixels = c.createImageData(512, 512);
      for (let y = 0; y < 512; y++)
        for (let x = 0; x < 512; x++) {
          let v =
            54 +
            r() * 40 +
            (r() > 0.97 ? 48 : 0) +
            6 * Math.sin(y * 0.06) * Math.sin(x * 0.064);
          const i = (y * 512 + x) * 4;
          pixels.data[i] = v;
          pixels.data[i + 1] = v + 2;
          pixels.data[i + 2] = v + 7;
          pixels.data[i + 3] = 255;
        }
      c.putImageData(pixels, 0, 0);
      for (let i = 0; i < 420; i++) {
        c.fillStyle = "rgba(20,17,25," + r() * 0.14 + ")";
        c.fillRect(r() * 512, r() * 512, 1 + r() * 6, r() * 63);
      }
      for (let j = 0; j < 15; j++) {
        let x = r() * 512,
          y = r() * 512;
        c.beginPath();
        c.moveTo(x, y);
        for (let i = 0; i < 18; i++) {
          x += r() * 6 - 3;
          y += r() * 7;
          c.lineTo(x, y);
        }
        c.strokeStyle = "#11101462";
        c.lineWidth = r() * 2;
        c.stroke();
      }
    }),
  );
  return new T.MeshStandardMaterial({
    map: t,
    roughness: 0.86,
    metalness: 0.03,
    side: T.DoubleSide,
  });
}
export function world(scene: T.Scene) {
  let asphaltMat = asphalt(),
    plain = new T.MeshLambertMaterial({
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
      metalness: 0.38,
      roughness: 0.27,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  const chunks = new Map<string, T.Group>();
  const vertical = basic(0x62ff90),
    across = basic(0xff331a);
  vertical.userData.keep = across.userData.keep = true;
  function create(road: Road, i, j, garage) {
    const group = new T.Group(),
      b = new Batch(),
      lit = new Batch(),
      ground = new Batch();
    const r = random(99 + road.seed * 456 + i * 4789 + j * 5412),
      s0 = j * 80;
    if (road.city) {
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
      tile.receiveShadow = true;
      cityCell(group, b, lit, i, j);
      for (let n = 0; n < 4; n++) {
        const x = [-9.4, 9.4, 9.4, -9.4][n],
          z = [9.4, 9.4, -9.4, -9.4][n];
        b.box(x, 2.4, z, 0.12, 4.8, 0.12, 0x20252b);
        b.box(x, 4.6, z, 0.54, 1.14, 0.54, 0x24252a);
        const light = place(
          group,
          leafGeo,
          n % 2 === 0 ? vertical : across,
          x,
          4.63,
          z,
          0.26,
          0.26,
          0.26,
        );
        light.position[n % 2 === 0 ? "z" : "x"] +=
          Math.sign(n % 2 === 0 ? z : x) * 0.27;
      }
      if (i === 0 && (j === 2 || j === -3)) {
        for (let sign of [-1, 1])
          b.box(sign * 9.67, 3.7, -51, 0.23, 7.4, 0.3, 0x4d4644);
        b.box(0, 7.2, -51, 19.5, 0.43, 0.26, 0x453936);
        let m = decal(
          group,
          "HIGHWAY  ↑",
          8.4,
          1.92,
          0,
          7.28,
          -51 + (j === 2 ? 0.16 : -0.16),
          "#16594b",
          "#ffffff",
        );
        if (j < 0) m.rotation.y = Math.PI;
      }
      for (let side of [-1, 1])
        if ((side < 0 && i === -3) || (side > 0 && i === 3))
          b.box(side * 346 - i * 112, 1, -46, 1, 2, 112, 0x735347);
      for (let side of [-1, 1])
        if ((side < 0 && j === -3) || (side > 0 && j === 3))
          b.box(46, 1, -side * 346 + j * 112, 112, 2, 1, 0x735347);
    } else {
      const B = biome(s0, road.id),
        coast = B === 0,
        snow = B === 5,
        sand = B === 4;
      group.position.set(0, 0, -s0);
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
          const l = sign * 9.93,
            ang = Math.atan2(4, x2 - x);
          if (!garage || sign === -1) {
            b.box(x + l, y + 0.422, z, 0.118, 0.84, 0.133, 0x4c4a45);
            b.box(
              (x + x2) / 2 + l,
              (y + y2) / 2 + 0.527,
              z - 2,
              0.108,
              0.222,
              4.15,
              0x919293,
              ang - Math.PI / 2,
            );
            b.box(x + l, y + 0.702, z, 0.114, 0.115, 0.158, 0x252334);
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
          let col = land
            ? 0xaf7950
            : sand
              ? 0xc59156
              : snow
                ? 0xc7d6dd
                : B === 2
                  ? 0x586438
                  : 0x9b8c4e;
          const terrain = (ss: number, o: number): P => {
            let t = biome(ss, road.id),
              beach = t === 0 && sign === -1,
              amp = [0.14, 0.9, 0.41, 0.3, 0.32, 0.88][t] || 0.23;
            let h =
              o < 16
                ? 0
                : beach
                  ? -Math.min(28, (o - 16) * 0.88)
                  : Math.max(
                      0,
                      (o - 16) *
                        amp *
                        (0.5 +
                          0.27 * Math.cos(ss / 48 + o / 58) +
                          0.36 * Math.sin(ss / 123 + sign) +
                          0.37 * rand(Math.floor(ss / 20) + o)),
                    );
            return [X(ss) + o * sign, Y(ss) + h - 0.095, s0 - ss];
          };
          for (let [l1, l2] of [
            [9.8, 16],
            [16, 39],
            [39, 85],
            [85, 180],
            [180, 380],
          ]) {
            ground.quad(
              terrain(s, l1),
              terrain(s + 4, l1),
              terrain(s + 4, l2),
              terrain(s, l2),
              l1 > 16 && !land && !sand && !snow ? 0x4c6147 : col,
            );
          }
          if (d % 8 === 0 && !land && !sand) {
            let size = 1 + r() * (B === 1 ? 16 : 6);
            b.geo(
              leafGeo,
              x + sign * (20 + r() * 8),
              y,
              z,
              size * 1.11,
              size,
              size * 1.24,
              snow ? 0xb7cbd9 : 0x705b49,
              r() * 7,
            );
          }
          if (coast) {
            if (d % 16 === 0 && (!garage || d !== 16 || j !== -1))
              palm(b, x + sign * (12 + r() * 2), y - 0.4, z, r, 0.96);
          } else if (!sand && (B === 2 || d % 12 === 0))
            tree(b, x + sign * (12 + r() * 5), y - 0.2, z, r, snow);
          if (!sand && !land && B === 2)
            for (let k = 0; k < 2; k++)
              tree(b, x + sign * (18 + r() * 22), y, z, r);
          if (!sand)
            for (let k = 0; k < 4; k++) {
              let h = 0.2 + r() * 0.66;
              b.geo(
                leafGeo,
                x + sign * (10.44 + r() * 3),
                y,
                z - r() * 4,
                h,
                h,
                h * 1.44,
                snow ? 0xc4d4d7 : 0x515f31,
              );
            }
        }
      }
      const t = place(group, shape(coords, indices, uv), asphaltMat);
      t.receiveShadow = true;
      if (!garage && j % 5 === 2)
        tea(group, b, X(s0 + 41) + 18, Y(s0 + 41), -41, Math.abs(j) % 2);
      if (!garage && j % 7 === 1) {
        const x = X(s0 + 36),
          y = Y(s0 + 36);
        for (let sign of [-1, 1])
          b.box(x + 10 * sign, y + 3.84, -36, 0.27, 8, 0.28, 0x474851);
        b.box(x, y + 7.42, -36, 20.6, 0.32, 0.36, 0x5c5753);
        decal(
          group,
          ["PANJIM  ↑", "GHATS  ↑", "VANAM  ↑", "", "THAR  ↑", "PASS  ↑"][B],
          7,
          1.88,
          x - 3.8,
          y + 7.12,
          -35.76,
          "#176c58",
          "#ffffff",
        );
      }
      if (!garage && j % 9 === 3 && B === 1)
        for (let d = 0; d < 64; d += 4) {
          let x = X(s0 + d),
            y = Y(s0 + d);
          b.box(x, y + 7.6, -d, 23, 1.2, 5, 0x535052);
          for (let side of [-1, 1]) {
            b.box(x + side * 10.66, y + 3.5, -d, 1.4, 7.3, 5, 0x645b57);
            lit.box(x + side * 7, y + 6.94, -d, 0.39, 0.1, 2.6, 0xffe2a2);
          }
        }
    }
    ground.build(group, plain, false);
    b.build(group, plain);
    lit.build(group, glow, false);
    scene.add(group);
    return group;
  }
  function reset() {
    for (let g of chunks.values()) clean(g);
    chunks.clear();
  }
  function stream(road: Road, x, s, ox, os, garage, low, o, t) {
    vertical.color.set(t % 16 < 8 ? 0x52ff86 : 0xff3217);
    across.color.set(t % 16 >= 8 ? 0x52ff86 : 0xff3217);
    const wanted = new Set<string>();
    const city = road.city;
    function want(i, j) {
      let key = i + "," + j;
      wanted.add(key);
      if (!chunks.has(key)) chunks.set(key, create(road, i, j, garage));
      let g = chunks.get(key);
      g.position.x = (city ? i * 112 : 0) - ox;
      g.position.z = os - j * (city ? 112 : 80);
    }
    if (city) {
      let n = low ? 1 : 2;
      for (let i = Math.floor(x / 112) - n; i <= Math.floor(x / 112) + n; i++)
        for (let j = Math.floor(s / 112) - n; j <= Math.floor(s / 112) + n; j++)
          if (i >= -4 && i <= 3 && j >= -4 && j <= 3) want(i, j);
    } else {
      let n = garage ? 1 : low ? 3 : 6;
      for (let j = Math.floor(s / 80) - n; j <= Math.floor(s / 80) + n; j++)
        want(0, j);
    }
    for (let [k, g] of chunks)
      if (!wanted.has(k)) {
        clean(g);
        chunks.delete(k);
      }
    water.visible = !city;
    water.position.set(-300 - ox, -9, os - s);
    oceanTex.offset.x = performance.now() * 0.000006;
    let wet = Math.max(
      o.wetness * 0.01,
      ["Rain", "Storm"].includes(o.weather) ? o.weatherIntensity / 100 : 0,
    );
    asphaltMat.roughness = mix(0.885, 0.18, wet);
    asphaltMat.metalness = mix(0.03, 0.3, wet);
    asphaltMat.color.set(0xe6e0da).multiplyScalar(1 - 0.58 * wet);
  }
  return { stream, reset, chunks };
}
