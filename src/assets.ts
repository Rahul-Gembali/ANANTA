import { T, tex, place, metal, basic, shape, box, decal } from "./mesh";
import { decodeModels } from "./codec";
import carUrl from "./assets/vayu.bin?url";
const sources = import.meta.glob("./assets/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
}) as Record<string, string>;
const imgs: Record<string, HTMLImageElement> = {};
export const img = (key: string) => imgs[key];
let carData: DataView;
export async function loadAssets() {
  await Promise.all([
    document.fonts.load('700 32px "Noto Sans Devanagari"', "जयपुर"),
    (async () => {
      const bytes = await decodeModels(carUrl);
      carData = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    })(),
    ...Object.entries(sources).map(async ([k, url]) => {
      let im = new Image();
      im.src = url;
      await im.decode();
      imgs[k.split("/").pop().replace(".webp", "")] = im;
    }),
  ]);
}
const surfaces = new Map<string, T.Texture>();
export function surface(key: string, color = true) {
  const id = key + String(color);
  if (surfaces.has(id)) return surfaces.get(id);
  const t = new T.Texture(img(key));
  t.needsUpdate = true;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
  t.userData.keep = true;
  surfaces.set(id, t);
  return t;
}
export function pbr(key: string, strength: number, vertexColors = false) {
  let arm = surface(key + "_arm", false);
  const m = new T.MeshStandardMaterial({
    map: surface(key + "_Diffuse"),
    aoMap: arm,
    roughnessMap: arm,
    normalMap: surface(key + "_nor_gl", false),
    roughness: 0.98,
    normalScale: new T.Vector2(strength, strength),
    side: T.DoubleSide,
    vertexColors,
  });
  m.userData.keep = true;
  return m;
}
// @vehicle/vayu — quantized, compressed body from Car Concept. See ASSETS.md.
export function concept(
  body: T.Group,
  cabin: T.Group,
  paint,
  glass,
  dark,
  rim,
  led,
  tail,
  signal,
) {
  const d = carData;
  let cursor = 0,
    outer;
  const materials = [
    paint,
    dark,
    glass,
    led,
    tail,
    signal[0],
    rim,
    metal(0x963531),
    metal(0x131519, 0.57, 0.08),
  ];
  while (cursor < d.byteLength) {
    const k = d.getUint8(cursor),
      count = d.getUint32(cursor + 1, true),
      len = d.getUint32(cursor + 5, true);
    cursor += 9;
    const pos = new Float32Array(count * 3),
      normal = new Float32Array(count * 3),
      ix = new Uint16Array(len);
    for (let j = 0; j < count; j++, cursor += 9) {
      for (let m = 0; m < 3; m++) {
        pos[3 * j + m] = d.getInt16(cursor + 2 * m, true) * 0.0001;
        normal[3 * j + m] = d.getInt8(cursor + 6 + m) / 127;
      }
    }
    for (let i = 0; i < len; i++, cursor += 2)
      ix[i] = d.getUint16(cursor, true);
    let geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.BufferAttribute(pos, 3));
    geom.setAttribute("normal", new T.BufferAttribute(normal, 3));
    geom.setIndex(new T.BufferAttribute(ix, 1));
    if (k === 5) {
      let ids = [[], []];
      for (let j = 0; j < len; j += 3)
        ids[+(pos[ix[j] * 3] > 0)].push(ix[j], ix[j + 1], ix[j + 2]);
      ids.forEach((a, i) => {
        const g = geom.clone();
        g.setIndex(a);
        place(body, g, signal[i]);
      });
      geom.dispose();
      continue;
    }
    const mesh = place(k === 2 ? cabin : body, geom, materials[k]);
    if (k === 0) outer = mesh;
    mesh.castShadow = k !== 2;
  }
  // A solid rear light housing follows the convex tail across the boot.
  function ribbon(mat, from, to, lo, hi, offset) {
    const pts = [],
      ix = [];
    for (let i = 0; i <= 24; i++) {
      const x = from + ((to - from) * i) / 24,
        u = Math.abs(x);
      const z = 2.171 - 0.066 * u * u - 0.086 * u ** 5 + offset;
      const y = 0.676 + 0.045 * u ** 4;
      pts.push([x, y + lo, z], [x, y + hi, z - 0.015]);
      const n = i * 2;
      if (i) ix.push(n - 2, n, n + 1, n - 2, n + 1, n - 1);
    }
    place(body, shape(pts, ix), mat);
  }
  ribbon(dark, -0.957, 0.957, -0.069, 0.078, 0.024);
  ribbon(tail, -0.89, 0.89, 0.012, 0.046, 0.038);
  for (let side of [-1, 1]) {
    const left = side < 0;
    ribbon(
      tail,
      left ? -0.89 : 0.41,
      left ? -0.41 : 0.89,
      -0.032,
      -0.008,
      0.041,
    );
    ribbon(
      signal[+!left],
      left ? -0.945 : 0.788,
      left ? -0.788 : 0.945,
      -0.056,
      -0.031,
      0.045,
    );
  }
  const plate = new T.Group();
  plate.name = "plateMount";
  plate.position.set(0, 0.452, 2.172);
  body.add(plate);
  box(plate, dark, 0, 0, 0, 0.565, 0.151, 0.035);
  decal(
    plate,
    "RJ 14  AA  0001",
    0.52,
    0.118,
    0,
    0,
    0.02,
    "#f4f1e7",
    "#13141a",
    83,
  );
  decal(
    body,
    "A N A N T A",
    0.375,
    0.074,
    0,
    0.665,
    2.217,
    "#13141a",
    "#f4f1e7",
  );
  return outer as T.Mesh;
}
