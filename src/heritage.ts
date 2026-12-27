import { indexCorners } from "./packing";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { T, V, canvas, tex, place, basic, shape, rodGeo, boxGeo } from "./mesh";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { img, surface } from "./assets";
import { rand, random } from "./drive.ts";
// @city/art — original ornament and streets inspired by Jaipur's walled city
const ochre = 0xc15e39,
  ivory = 0xffdda7;
const spice = new T.ConeGeometry(1, 1, 10);
const shops = [
  ["गुलाब चाय", "GULAB CHAI", "#862d1b"],
  ["रंग महल", "RANG MAHAL  •  TEXTILES", "#0f595b"],
  ["सूरज मिठाई", "SURAJ SWEETS", "#af3915"],
  ["हवा बाज़ार", "HAWA BAZAAR", "#225575"],
  ["कमल कला", "KAMAL CRAFTS", "#93284a"],
  ["पुस्तक घर", "BOOK HOUSE", "#166056"],
];
const memo = new Map<string, T.Material>();
function shared(key: string, create: () => T.Material) {
  if (!memo.has(key)) {
    let m = create();
    m.userData.keep = true;
    memo.set(key, m);
  }
  return memo.get(key)!;
}
function arch(c: CanvasRenderingContext2D, x, y, w, h) {
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.lineTo(x - w / 2, y - h * 0.54);
  for (let j = 0; j <= 48; j++) {
    const a = Math.PI * (1 - j / 48),
      rad = 0.46 + 0.04 * Math.abs(Math.cos(a * 6));
    c.lineTo(
      x + w * rad * Math.cos(a),
      y - h * (0.54 + 0.46 * rad * 2 * Math.sin(a)),
    );
  }
  c.lineTo(x + w / 2, y);
  c.closePath();
}
function facade(type: number) {
  const t = tex(
    canvas(1024, 768, (c) => {
      const r = random(type + 90);
      c.drawImage(img("red_sandstone_wall_Diffuse"), 0, 0, 1024, 768);
      c.fillStyle = ["#c86346da", "#e48c59dc", "#e29480da"][type];
      c.fillRect(0, 0, 1024, 768);
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 4; i++) {
          const x = 128 + i * 256,
            y = 352 + j * 384;
          c.fillStyle = "#8c402b";
          c.fillRect(x - 116, y - 330, 232, 336);
          c.fillStyle = "#eb9972";
          c.fillRect(x - 111, y - 324, 222, 318);
          c.strokeStyle = "#ffdda4";
          c.lineWidth = 4;
          c.strokeRect(x - 105, y - 317, 210, 304);
          arch(c, x, y - 35, 168, 276);
          c.fillStyle = "#552c28";
          c.fill();
          c.lineWidth = 12;
          c.stroke();
          arch(c, x, y - 42, 137, 241);
          c.fillStyle = r() < 0.25 ? "#bf6333" : "#28272b";
          c.fill();
          c.lineWidth = 3;
          c.stroke();
          c.save();
          c.clip();
          c.strokeStyle = "#e5aa709e";
          c.lineWidth = 3;
          for (let k = -380; k <= 380; k += 21) {
            c.beginPath();
            c.moveTo(x + k, y);
            c.lineTo(x + k + 255, y - 314);
            c.moveTo(x + k, y);
            c.lineTo(x + k - 255, y - 314);
            c.stroke();
          }
          c.restore();
          for (let s of [-1, 1]) {
            for (let k = 0; k < 8; k++) {
              c.save();
              c.translate(x + s * 79, y - 274);
              c.rotate((k * Math.PI) / 4);
              c.fillStyle = "#ffe4ae";
              c.fillRect(0, -2, 17, 4);
              c.restore();
            }
          }
          c.fillStyle = "#592d23";
          c.fillRect(x - 106, y - 27, 212, 12);
          c.fillStyle = "#ffd799";
          c.fillRect(x - 110, y - 32, 220, 8);
          c.fillStyle = "#fce0ac";
          c.fillRect(x - 128, y + 5, 256, 5);
          for (let k = 0; k < 16; k++)
            c.fillRect(x - 124 + k * 16, y + 11, 6, 10);
        }
    }),
  );
  return new T.MeshStandardMaterial({
    map: t,
    roughness: 0.92,
    side: T.DoubleSide,
  });
}
function signMat(id) {
  const [hi, en, color] = shops[id];
  return basic(0xffffff, {
    map: tex(
      canvas(512, 128, (c) => {
        c.fillStyle = color;
        c.fillRect(0, 0, 512, 128);
        c.strokeStyle = "#ffd495";
        c.lineWidth = 3;
        c.strokeRect(6, 6, 500, 116);
        c.textAlign = "center";
        c.fillStyle = "#ffe2a0";
        c.font = '700 56px "Noto Sans Devanagari",sans-serif';
        c.fillText(hi, 256, 69, 452);
        c.font = '700 26px "Space Grotesk",sans-serif';
        c.fillStyle = "#fff1d6";
        c.fillText(en, 256, 104, 455);
      }),
    ),
  });
}
function panel(group, mat, x, y, z, w, h, angle = 0) {
  let p = place(group, new T.PlaneGeometry(w, h), mat, x, y, z);
  p.rotation.y = angle;
  p.receiveShadow = true;
  return p;
}
// Build a scalloped void through the masonry. The reveal runs all the way back
// to a separate window so oblique views show both side walls and a deep sill.
function haveli(b, lit, side, x, z, id) {
  const X = (d) => x - side * d;
  const sand = [0xe5a271, 0xdf845f, 0xe99c76][id % 3];
  const warm = [0xffdea2, 0xffefd3, 0xffc995][id % 3];
  const block = (offset, y, d, w, h, depth, c) =>
    b.box(X(d), y, z + offset, depth, h, w, c);
  const stone = (offset, y, d, w, h, depth, c) =>
    b.stone.box(X(d), y, z + offset, depth, h, w, c);
  const pt = (offset, y, d) => [X(d), y, z + offset];
  // Main wall behind the arcades, and projecting ground-floor plinth.
  stone(0, 6.42, -2.89, 13.98, 12.48, 4.18, 0xffd6bd);
  block(0, 0.235, 0.58, 13.92, 0.12, 2.81, 0x946044);
  for (let bay = 0; bay < 4; bay++) {
    const u = bay * 3.5 - 5.25;
    // Open shop entrances framed by sandstone pillars, steps and interior shelves.
    block(u, 1.69, -0.76, 3.26, 2.91, 0.12, 0x281e24);
    for (let k = 0; k < 3; k++) {
      block(u, 0.68 + k * 0.64, -0.38, 2.98, 0.075, 0.64, 0x84482e);
      for (let m = -2; m <= 2; m++) {
        const color = [
          0xd8582a, 0xffac3e, 0x498e84, 0xb03645, 0xf7dcab, 0x606493,
        ][(id + bay + 2 * k + m + 6) % 6];
        block(
          u + m * 0.54,
          0.9 + k * 0.64,
          -0.39,
          0.49,
          0.27 + rand(k * 11 + m + id) * 0.21,
          0.42,
          color,
        );
      }
    }
    for (let f = 0; f < 2; f++) {
      const floor = 4.34 + f * 3.97;
      const depth = 0.38 + ((id + f + bay) % 3) * 0.11;
      const arch = (v) =>
        floor +
        2.26 +
        1.13 * Math.sqrt(Math.max(0, 1 - v * v)) +
        0.095 * Math.cos(6 * Math.acos(v));
      const P = (v, h, d) => pt(u + 1.25 * v, h, d);
      // Shadow pocket, recessed reflective panes, divided lights.
      block(u, floor + 1.97, -0.73, 3.5, 3.93, 0.14, 0x472722);
      const glowing = (bay + id + f * 3) % 5 === 0;
      const pane = glowing ? lit : b.glass;
      pane.box(
        X(-0.61),
        floor + 1.95,
        z + u,
        0.09,
        3.45,
        2.54,
        glowing ? 0xdf9052 : 0x435468,
      );
      for (const v of [-0.66, 0, 0.66])
        block(u + v, floor + 1.92, -0.53, 0.069, 3.47, 0.1, 0x472e29);
      for (const h of [1.43, 2.25])
        block(u, floor + h, -0.52, 2.52, 0.07, 0.11, 0xae7950);
      for (const s of [-1, 1]) {
        stone(
          u + s * 1.5,
          floor + 1.97,
          (depth - 0.68) / 2,
          0.5,
          3.94,
          depth + 0.68,
          0xffdbc2,
        );
        block(u + s * 1.25, floor + 1.22, depth, 0.14, 2.14, 0.17, warm);
        block(u + s * 1.25, floor + 2.22, depth, 0.37, 0.16, 0.36, warm);
      }
      for (let i = 0; i < 14; i++) {
        const a = -Math.cos((i * Math.PI) / 14),
          d = -Math.cos(((i + 1) * Math.PI) / 14);
        const h = arch(a),
          k = arch(d);
        b.quad(
          P(a, h, depth),
          P(d, k, depth),
          P(d, floor + 3.95, depth),
          P(a, floor + 3.95, depth),
          sand,
        );
        b.quad(
          P(a, h, depth),
          P(d, k, depth),
          P(d, k, -0.65),
          P(a, h, -0.65),
          0x89412c,
        );
        b.quad(
          P(a, h, depth + 0.025),
          P(d, k, depth + 0.025),
          P(d, k + 0.127, depth + 0.025),
          P(a, h + 0.127, depth + 0.025),
          warm,
        );
      }
      const balcony = (bay + id + f) % 2 === 0;
      const ledge = balcony ? 1.68 : 0.78;
      block(
        u,
        floor + 0.11,
        (ledge - 0.58) / 2,
        3.45,
        0.24,
        ledge + 0.61,
        warm,
      );
      block(u, floor + 0.31, ledge - 0.09, 3.36, 0.25, 0.2, sand);
      block(u, floor + 0.92, ledge - 0.09, 3.38, 0.12, 0.24, warm);
      for (let k = -4; k <= 4; k++)
        block(
          u + k * 0.38,
          floor + 0.63,
          ledge - 0.08,
          0.095,
          0.56,
          0.12,
          0xd78051,
        );
      if (balcony) {
        for (const s of [-1, 1]) {
          block(u + s * 1.58, floor + 0.57, 1.03, 0.16, 0.67, 1.13, 0xc76842);
          block(u + s * 1.58, floor + 0.92, 1.03, 0.22, 0.12, 1.17, warm);
          block(u + s * 1.15, floor - 0.13, 1.01, 0.23, 0.34, 1.02, 0x833d2a);
          block(u + s * 1.15, floor + 3.48, 0.96, 0.19, 0.34, 0.97, 0xa65436);
        }
        block(u, floor + 3.69, 1.02, 3.32, 0.16, 1.47, warm);
        block(u, floor + 3.85, 1.01, 3.13, 0.15, 1.27, 0xbd5838);
      }
    }
  }
  for (let j = -7; j <= 7; j += 3.5) {
    block(j, 1.99, 0.21, 0.38, 3.63, 1.96, sand);
    for (const h of [0.4, 2.73, 3.16])
      block(j, h, 0.23, 0.59, 0.22, 2.18, warm);
  }
  block(0, 3.75, 0.18, 14, 0.98, 1.95, 0xb95e3c);
  block(0, 12.47, 0.22, 14.13, 0.41, 1.84, sand);
}

export function market(group, b, lit, side, z, id) {
  const shopX = side * 14.5;
  const x = side > 0 ? shopX : 112 + shopX;
  const angle = (-side * Math.PI) / 2;

  haveli(b, lit, side, x, z, id);
  if (z === -21 || z === -91) {
    const end = z === -21 ? 1 : -1;
    panel(
      group,
      shared("facade" + (id % 3), () => facade(id % 3)),
      x + side * 2.5,
      8.45,
      z + end * 7,
      4.95,
      8.1,
      end > 0 ? 0 : Math.PI,
    );
    panel(
      group,
      shared("shop" + id, () => signMat(id)),
      x + side * 2.5,
      2.7,
      z + end * 7.07,
      4.8,
      1.11,
      end > 0 ? 0 : Math.PI,
    );
    for (const h of [0.6, 1, 3.8, 4.4, 8.38, 12.46])
      b.box(x + side * 2.5, h, z + end * 7, 5.2, 0.18, 0.27, ivory);
  }
  for (let h of [4.4, 8.38, 12.46]) {
    b.box(x - side * 0.36, h, z, 0.86, 0.19, 14, ivory);
    b.box(x - side * 0.38, h - 0.18, z, 0.79, 0.19, 14, 0x9a4830);
  }
  for (let j = -6; j <= 6; j++)
    b.box(
      x - side * 1.62,
      3.04,
      z + j,
      2.38,
      0.16,
      1.01,
      (j + id) % 2 ? 0xf5d39a : 0xb63724,
    );
  panel(
    group,
    shared("shop" + id, () => signMat(id)),
    x - side * 1.25,
    3.77,
    z,
    6.75,
    1.25,
    angle,
  );
  for (let k = -5; k <= 5; k += 2) {
    lit.box(x - side * 0.45, 2.62, z + k, 0.12, 0.088, 0.69, 0xffce76);
    b.box(x - side * 0.6, 12.9, z + k, 0.46, 0.73, 0.67, 0xeb9558);
    b.box(x - side * 0.6, 13.32, z + k, 0.53, 0.16, 0.75, ivory);
  }
  // Market cloth and spice displays
  for (let n = -4; n < 5; n++) {
    const h = 0.72 + rand(id * 33 + n) * 0.62;
    b.box(
      x - side * 1.55,
      h * 0.5,
      z + n * 1.14,
      0.64,
      h,
      1.02,
      [0xb73712, 0xe89419, 0x4a7254, 0xc65456, 0x376488][(n + id + 5) % 5],
    );
    b.box(x - side * 1.55, h, z + n * 1.14, 0.68, 0.08, 1.04, ivory);
    const sx = x - side * 1.55,
      sz = z + n * 1.14;
    if (id % 2 === 0) {
      b.geo(rodGeo, sx, h + 0.13, sz, 0.335, 0.18, 0.335, 0x926242);
      b.geo(
        spice,
        sx,
        h + 0.31,
        sz,
        0.313,
        0.21,
        0.313,
        [0xca4219, 0xe6a52b, 0xb28c59, 0x668441][(n + 4) % 4],
      );
    } else {
      for (let j = 0; j < 3; j++)
        b.box(
          sx,
          h + 0.08 + j * 0.09,
          sz,
          0.62,
          0.081,
          0.86,
          [0x792b4e, 0xb97727, 0xf1af7a, 0x21605d][(n + 4 + j) % 4],
        );
    }
  }
}
export function gate(group, b, lit, x, y, z, pavilion) {
  const X = x;
  for (const side of [-1, 1]) {
    const a = X + side * 12.25;
    b.box(a, y + 7.27, z, 5.1, 14.54, 5.4, ochre);
    for (let dir of [-1, 1]) {
      panel(
        group,
        shared("gateway", () => facade(0)),
        a,
        y + 7.4,
        z + dir * 2.72,
        4.86,
        12.7,
        dir > 0 ? 0 : Math.PI,
      );
      for (let j of [-1, 1])
        b.geo(
          rodGeo,
          a + j * 2.36,
          y + 7,
          z + dir * 2.7,
          0.24,
          14,
          0.24,
          ivory,
        );
    }
    for (let j of [0.4, 3.4, 7.55, 12.8, 14.4])
      b.box(a, y + j, z, 5.6, 0.28, 5.98, ivory);
    pavilion(b, a, y + 14.5, z, 4.92, 0xe5834e);
  }
  const h = (x) =>
    y +
    5.6 +
    6.47 * Math.pow(Math.max(0, 1 - Math.abs(x / 9.9) ** 1.35), 0.49) +
    0.21 * Math.abs(Math.cos(x * 2.52));
  for (let j = 0; j < 78; j++) {
    let a = (j / 78 - 0.5) * 19.8,
      d = a + 19.8 / 78;
    for (let k of [-1, 1]) {
      const w = z + 2.31 * k;
      b.quad(
        [x + a, h(a), w],
        [x + d, h(d), w],
        [x + d, y + 14.6, w],
        [x + a, y + 14.6, w],
        ochre,
      );
      for (let f of [0.07, 0.53])
        b.quad(
          [x + a, h(a) + f, w + k * 0.022],
          [x + d, h(d) + f, w + k * 0.022],
          [x + d, h(d) + f + 0.16, w + k * 0.022],
          [x + a, h(a) + f + 0.16, w + k * 0.022],
          ivory,
        );
    }
    b.quad(
      [x + a, h(a), z - 2.31],
      [x + d, h(d), z - 2.31],
      [x + d, h(d), z + 2.31],
      [x + a, h(a), z + 2.31],
      0x883c2e,
    );
  }
  for (let h of [14.48, 14.99, 15.35]) b.box(x, y + h, z, 23, 0.26, 5.4, ivory);
  b.box(x, y + 14.94, z, 22, 1.07, 4.82, ochre);
  for (let k = -10; k <= 10; k++) {
    b.box(x + k, y + 15.72, z, 0.59, 1, 4.7, 0xd87848);
    b.box(x + k, y + 16.22, z, 0.43, 0.24, 4.72, ivory);
    if (k % 2 === 0)
      lit.box(x + k, y + 14.11, z + 2.34, 0.25, 0.19, 0.12, 0xffbb47);
  }
  for (let j of [-1, 0, 1])
    pavilion(b, x + j * 4.38, y + 15.75, z, j ? 2.38 : 3.66, 0xf7b465);
  for (let s of [-1, 1]) {
    const m = shared("gateSign", () =>
      basic(0xffffff, {
        map: tex(
          canvas(768, 128, (c) => {
            c.fillStyle = "#80291c";
            c.fillRect(0, 0, 768, 128);
            c.fillStyle = "#ffe8a6";
            c.textAlign = "center";
            c.font = '700 66px "Noto Sans Devanagari", sans-serif';
            c.fillText("जयपुर   •   J A I P U R", 384, 89, 745);
          }),
        ),
      }),
    );
    panel(
      group,
      m,
      x,
      y + 13.52,
      z + s * 2.39,
      6.41,
      1.08,
      s === 1 ? 0 : Math.PI,
    );
  }
}
export function garlands(b, lit, z, y = 7) {
  for (let i = 0; i < 27; i++) {
    const x = -11 + (i * 22) / 27,
      H = (x) => y + 0.014 * x * x;
    const d = x + 22 / 27;
    b.quad(
      [x, H(x), z],
      [d, H(d), z],
      [d, H(d) + 0.059, z],
      [x, H(x) + 0.059, z],
      0x3e302a,
    );
    b.tri(
      [x, H(x), z],
      [d, H(d), z],
      [x + 0.4, H(x) - 0.64, z],
      [0xe85a13, 0xffbf36, 0xc62728, 0x138773][i % 4],
    );
    lit.box(x, H(x) - 0.064, z, 0.086, 0.125, 0.08, 0xffcb79);
  }
}
let tuk: T.Group;
export function trafficAuto(obj: T.Group) {
  if (!tuk) {
    tuk = new T.Group();
    const parts = new T.Group();
    makeTuk(parts);
    for (const basic of [false, true]) {
      const list = [];
      for (const part of parts.children as T.Mesh[]) {
        const mat = part.material as T.MeshStandardMaterial;
        if (!!(mat as any).isMeshBasicMaterial !== basic) continue;
        const g = part.geometry.index
          ? part.geometry.toNonIndexed()
          : part.geometry.clone();
        part.updateMatrix();
        g.applyMatrix4(part.matrix);
        g.deleteAttribute("uv");
        const rgb = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < rgb.length; i += 3) mat.color.toArray(rgb, i);
        g.setAttribute("color", new T.BufferAttribute(rgb, 3));
        list.push(g);
      }
      const g = indexCorners(mergeGeometries(list));
      const mat = basic
        ? new T.MeshBasicMaterial({ vertexColors: true })
        : new T.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.52,
            metalness: 0.21,
          });
      g.userData.keep = mat.userData.keep = true;
      const m = new T.Mesh(g, mat);
      m.castShadow = !basic;
      tuk.add(m);
    }
  }
  obj.add(...tuk.children.map((c) => c.clone()));
}
function makeTuk(obj: T.Group) {
  const y = metallic(0xffb919),
    g = metallic(0x097143),
    k = metallic(0x1e2226),
    w = metallic(0x394652);
  function cube(m, x, Y, z, a, h, d) {
    if (a > 1.25)
      return place(obj, new RoundedBoxGeometry(a, h, d, 2, 0.135), m, x, Y, z);
    return place(obj, boxGeo, m, x, Y, z, a, h, d);
  }
  cube(g, 0, 0.56, 0.16, 1.47, 0.72, 2.27).castShadow = true;
  cube(y, 0, 1.18, 1.21, 1.45, 0.73, 0.18);
  cube(k, 0, 1.44, 1.32, 1.17, 0.33, 0.074);
  cube(k, 0, 1.81, 0.06, 1.52, 0.21, 2.42);
  cube(y, 0, 0.68, -1.02, 1.37, 0.57, 0.4);
  cube(w, 0, 1.32, -1.036, 1.28, 0.72, 0.07).rotation.x = 0.17;
  for (let d of [-1, 1]) {
    cube(y, d * 0.68, 1.27, -0.99, 0.085, 1, 0.12);
    cube(k, d * 0.71, 1.29, 0.51, 0.09, 1, 0.12);
    cube(basic(0xff3820), d * 0.56, 0.68, 1.335, 0.147, 0.225, 0.05);
    cube(basic(0xffedbc), d * 0.45, 0.78, -1.245, 0.19, 0.16, 0.04);
  }
  for (let d of [-1, 0, 1])
    place(
      obj,
      rodGeo,
      k,
      d * 0.68,
      0.296,
      d ? 0.82 : -1.07,
      0.296,
      0.2,
      0.296,
    ).rotation.z = Math.PI / 2;
  cube(y, 0, 0.49, 1.34, 0.58, 0.165, 0.075);
  cube(k, 0, 0.94, 0.76, 1.22, 0.17, 0.47);
  cube(k, 0, 1.17, 0.94, 1.22, 0.51, 0.15);
  cube(k, 0, 0.93, -0.46, 0.53, 0.15, 0.51);
  cube(k, 0, 1.12, -0.23, 0.49, 0.52, 0.14);
  const chrome = metallic(0xc7bda6);
  for (const side of [-1, 1]) {
    cube(chrome, side * 0.73, 0.54, 0.11, 0.041, 0.059, 1.83);
    cube(k, side * 0.756, 1.38, -0.98, 0.17, 0.22, 0.092);
    place(
      obj,
      rodGeo,
      chrome,
      side * 0.78,
      0.296,
      0.82,
      0.17,
      0.041,
      0.17,
    ).rotation.z = Math.PI / 2;
  }
  cube(k, 0, 0.31, 1.3, 1.44, 0.13, 0.12);
  for (let j = 0; j < 3; j++)
    cube(k, 0, 0.687 + j * 0.048, 1.312, 0.65, 0.022, 0.055);
  cube(y, 0, 1.745, -0.886, 1.39, 0.145, 0.27);
  cube(k, 0, 1.91, -0.55, 0.51, 0.19, 0.18);
  cube(y, 0, 1.91, -0.646, 0.47, 0.12, 0.027);
}
function metallic(color) {
  return new T.MeshStandardMaterial({
    color,
    roughness: 0.52,
    metalness: 0.21,
  });
}
