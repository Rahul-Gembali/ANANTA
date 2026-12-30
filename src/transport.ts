import { T, boxGeo, rodGeo, leafGeo } from "./mesh";
import { trafficHulls } from "./contact.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Combine painted panels, glazing, striping and wheels into one shared mesh per model.
const library = new Map<number, T.Mesh>();
export function transport(id: number) {
  if (library.has(id)) return library.get(id).clone();
  const parts: T.BufferGeometry[] = [];
  function piece(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    geo: T.BufferGeometry = boxGeo,
    rx = 0,
    rz = 0,
  ) {
    const g = geo.clone();
    if (!g.index)
      g.setIndex(
        Array.from({ length: g.attributes.position.count }, (_, i) => i),
      );
    g.deleteAttribute("uv");
    g.scale(w, h, d);
    g.rotateX(rx);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const data = new Float32Array(g.attributes.position.count * 3),
      c = new T.Color(color);
    for (let i = 0; i < data.length; i += 3) c.toArray(data, i);
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    parts.push(g);
  }
  const black = 0x171d24,
    metal = 0xb8c0c1,
    white = 0xffefce,
    glass = 0x203949,
    yellow = 0xffbf28,
    red = 0xc82a21,
    teal = 0x117a76;
  const bus = id === 7,
    bike = id === 9,
    h = trafficHulls[id],
    z = h.halfLength,
    w = h.halfWidth;
  const tire = (y: number, a: number, x: number, r: number, d: number) => {
    piece(black, x, y, a, r, d, r, rodGeo, 0, Math.PI / 2);
    piece(metal, x, y, a, r * 0.58, d + 0.02, r * 0.58, rodGeo, 0, Math.PI / 2);
    piece(
      0x465362,
      x,
      y,
      a,
      r * 0.34,
      d + 0.035,
      r * 0.34,
      rodGeo,
      0,
      Math.PI / 2,
    );
  };
  if (bike) {
    for (const s of [-1, 1]) {
      tire(0.302, s * 0.735, 0, 0.296, 0.157);
      piece(metal, s * 0.105, 0.64, -0.59, 0.042, 0.78, 0.046, boxGeo, 0.34);
      piece(black, s * 0.177, 0.669, -0.1, 0.128, 0.54, 0.16, boxGeo, -0.63);
      piece(0x314766, s * 0.194, 0.89, 0.05, 0.158, 0.54, 0.19, boxGeo, 0.65);
      piece(
        0x273951,
        s * 0.205,
        1.19,
        -0.275,
        0.12,
        0.62,
        0.132,
        boxGeo,
        -1.06,
      );
      piece(black, s * 0.33, 1.17, -0.5, 0.12, 0.088, 0.09);
    }
    piece(black, 0, 0.46, 0, 0.344, 0.4, 0.83);
    piece(metal, 0.18, 0.34, 0.39, 0.13, 0.13, 0.76, boxGeo, -0.2);
    piece(red, 0, 0.74, -0.22, 0.245, 0.22, 0.44, leafGeo);
    piece(black, 0, 0.81, 0.34, 0.386, 0.138, 0.86, boxGeo, -0.16);
    piece(red, 0, 0.769, 0.65, 0.35, 0.13, 0.46);
    piece(black, 0, 0.99, -0.55, 0.716, 0.04, 0.07);
    piece(white, 0, 0.953, -0.65, 0.22, 0.2, 0.13);
    piece(0x24334b, 0, 1.187, -0.05, 0.411, 0.644, 0.251, boxGeo, -0.23);
    piece(yellow, 0, 1.638, -0.178, 0.21, 0.22, 0.227, leafGeo);
    piece(glass, 0, 1.658, -0.292, 0.348, 0.141, 0.192);
  } else {
    const body = bus ? teal : 0xce4720;
    piece(black, 0, 0.496, 0, 1.98, 0.32, z * 2);
    piece(body, 0, 1, -z + 1, w * 2, 0.91, 2);
    piece(glass, 0, 1.96, -z + 1, w * 2 - 0.11, 1.05, 1.94);
    piece(white, 0, 2.612, -z + 1, w * 2, 0.28, 2);
    piece(black, 0, 2.584, -z - 0.01, 1.59, 0.23, 0.05);
    for (let i = -4; i <= 4; i++)
      piece(yellow, i * 0.142, 2.58, -z - 0.041, 0.086, 0.085, 0.026);
    piece(metal, 0, 0.49, -z, 2.31, 0.21, 0.16);
    for (let i = 0; i < 4; i++)
      piece(black, 0, 0.73 + i * 0.094, -z - 0.018, 1.21, 0.055, 0.055);
    if (bus) {
      piece(teal, 0, 1.09, 0.91, w * 2, 0.94, 2 * z - 1.82);
      piece(white, 0, 2, 0.91, w * 2 - 0.08, 1.14, 2 * z - 1.82);
      piece(glass, 0, 2.04, z, 1.94, 0.84, 0.05);
      piece(white, 0, 2.785, 0, 2 * w, 0.23, z * 2);
      piece(metal, 0, 2.99, 1.35, 1.62, 0.2, 2.9);
    } else {
      piece(0x8e4028, 0, 1.69, 1.035, w * 2, 1.94, 2 * z - 2.07);
      piece(0x36627c, 0, 2.779, 1.035, w * 2, 0.39, 2 * z - 2.07);
      for (let i = -3; i <= 3; i++)
        piece(0xed9e30, i * 0.325, 1.77, z, 0.091, 1.82, 0.043);
      piece(teal, 0, 1.55, z + 0.025, 1.99, 0.46, 0.04);
      for (let i = -3; i <= 3; i++)
        piece(white, i * 0.246, 1.55, z + 0.06, 0.132, 0.16, 0.032);
    }
    piece(yellow, 0, 0.63, z + 0.06, 0.56, 0.156, 0.031);
    piece(metal, 0, 0.42, z, 2.29, 0.145, 0.14);
    for (const s of [-1, 1]) {
      for (const a of [-z + 1.35, z - 1.51])
        tire(0.447, a, s * (w - 0.145), 0.446, 0.327);
      piece(body, s * (w - 0.055), 2, -z + 0.049, 0.11, 1.09, 0.11);
      piece(black, s * (w + 0.056), 2.041, -z, 0.154, 0.324, 0.133);
      piece(yellow, s * w, 1.147, 0, 0.038, 0.122, z * 2);
      for (let j = 0; j < (bus ? 7 : 11); j++) {
        const a = -z + (bus ? 1.464 + j * 1.02 : 2.25 + j * 0.46);
        if (bus) {
          piece(glass, s * (w - 0.018), 2.042, a, 0.054, 0.918, 0.954);
          piece(0x527481, s * (w + 0.014), 2.294, a, 0.026, 0.054, 0.948);
        } else piece(yellow, s * w, 1.847, a, 0.071, 1.827, 0.066);
      }
      piece(white, s * w, 1.32, 0, 0.04, 0.084, z * 2);
      piece(red, s * 0.96, 0.87, z, 0.24, 0.39, 0.056);
    }
  }
  const g = mergeGeometries(parts),
    mat = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.49,
      metalness: 0.19,
    });
  mat.userData.keep = g.userData.keep = true;
  const mesh = new T.Mesh(g, mat);
  mesh.receiveShadow = true;
  library.set(id, mesh);
  return mesh.clone();
}
