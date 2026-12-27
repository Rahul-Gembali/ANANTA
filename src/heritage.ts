import { T, V, canvas, tex, place, basic, shape, rodGeo, boxGeo } from "./mesh";
import { img, surface } from "./assets";
import { rand, random } from "./drive.ts";
// @city/art — original ornament and streets inspired by Jaipur's walled city
const ochre = 0xc15e39,
  ivory = 0xffdda7;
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
export function market(group, b, lit, side, z, id) {
  const shopX = side * 14.5;
  const x = side > 0 ? shopX : 112 + shopX;
  const angle = (-side * Math.PI) / 2;

  let roof = 12.4 + (id % 2) * 0.6;
  b.box(x + side * 2.5, roof / 2, z, 5, roof, 13.93, ochre);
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
  panel(
    group,
    shared("facade" + (id % 3), () => facade(id % 3)),
    x - side * 0.055,
    8.45,
    z,
    14,
    8.1,
    angle,
  );
  for (let h of [4.4, 8.38, 12.46]) {
    b.box(x - side * 0.36, h, z, 0.86, 0.19, 14, ivory);
    b.box(x - side * 0.38, h - 0.18, z, 0.79, 0.19, 14, 0x9a4830);
  }
  b.box(x - side * 0.09, 1.65, z, 0.19, 3.25, 12.7, 0x35252a);
  for (let j = -6; j <= 6; j += 3) {
    b.box(x - side * 0.735, 1.89, z + j, 0.5, 3.78, 0.38, 0xffbc81);
    b.box(x - side * 0.75, 3.07, z + j, 0.66, 0.39, 0.89, ivory);
  }
  for (let j = -6; j <= 6; j++)
    b.box(
      x - side * 1.25,
      3.04,
      z + j,
      2.39,
      0.16,
      1.01,
      (j + id) % 2 ? 0xf5d39a : 0xb63724,
    );
  panel(
    group,
    shared("shop" + id, () => signMat(id)),
    x - side * 0.7,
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
export function trafficAuto(obj: T.Group) {
  const y = metallic(0xffb919),
    g = metallic(0x097143),
    k = metallic(0x1e2226),
    w = metallic(0x394652);
  function cube(m, x, Y, z, a, h, d) {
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
}
function metallic(color) {
  return new T.MeshStandardMaterial({
    color,
    roughness: 0.52,
    metalness: 0.21,
  });
}
