import { T, V, place } from "./mesh.ts";
// Index original vertex attributes BEFORE quantizing. Include every attribute in the key,
// so two coincident positions across a hard edge or UV seam stay distinct.
export const cornerCounts = { before: 0, after: 0 };
export function indexCorners(g: T.BufferGeometry) {
  const fields = Object.entries(g.attributes);
  const seen = new Map<string, number>(),
    src: number[] = [],
    ix = [];
  const total = g.attributes.position.count;
  for (let i = 0; i < total; i++) {
    let key = "";
    for (const [, a] of fields)
      for (let k = 0; k < a.itemSize; k++)
        key += a.array[i * a.itemSize + k] + ",";
    let slot = seen.get(key);
    if (slot === undefined) {
      slot = seen.size;
      seen.set(key, slot);
      src.push(i);
    }
    ix.push(slot);
  }
  const indices = g.index ? Array.from(g.index.array, (j) => ix[j]) : ix;
  if (src.length !== total)
    for (const [name, a] of fields) {
      const data = new (a.array.constructor as any)(src.length * a.itemSize);
      src.forEach((j, i) =>
        data.set(
          a.array.subarray(j * a.itemSize, (j + 1) * a.itemSize),
          i * a.itemSize,
        ),
      );
      g.setAttribute(
        name,
        new T.BufferAttribute(data, a.itemSize, a.normalized),
      );
    }
  g.setIndex(indices);
  cornerCounts.before += total;
  cornerCounts.after += seen.size;
  return g;
}
// Rounding to a shared power-of-two grid gives identical border vertices
// for adjacent 80 m road tiles even though their local origins differ.
export function compact(m: T.Mesh, road = false) {
  const g = m.geometry;
  const p = g.attributes.position;
  g.computeBoundingBox();
  const center = g.boundingBox.getCenter(V()).round();
  const ext = g.boundingBox.getSize(V());
  const step = road
    ? 1 / 512
    : 2 **
      Math.ceil(
        Math.log2(Math.max(1, ext.x + 1, ext.y + 1, ext.z + 1) / 65530),
      );
  const raw = new Int16Array(p.count * 3);
  const base = center.toArray();
  for (let i = 0; i < raw.length; i++) {
    const a = Math.round((p.array[i] - base[i % 3]) / step);
    if (Math.abs(a) > 32767) throw Error("Geometry exceeds quantization range");
    raw[i] = a;
  }
  g.setAttribute("position", new T.Int16BufferAttribute(raw, 3, true));
  m.scale.setScalar(32767 * step);
  m.position.copy(center);
  for (const key of ["normal", "color"]) {
    const a = g.attributes[key];
    if (!a) continue;
    const signed = key === "normal";
    const data = signed
      ? new Int8Array(a.array.length)
      : new Uint8Array(a.array.length);
    for (let k = 0; k < data.length; k++)
      data[k] = Math.round(
        Math.min(1, Math.max(signed ? -1 : 0, a.array[k])) *
          (signed ? 127 : 255),
      );
    g.setAttribute(key, new T.BufferAttribute(data, 3, true));
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
}

import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
// @vehicle/batch — collapse fixed details sharing a material into one draw call
export function batch(root: T.Group) {
  let groups = new Map<T.Material, T.Mesh[]>();
  for (let m of root.children as T.Mesh[])
    if (m.isMesh && !m.userData.dynamic && !Array.isArray(m.material)) {
      let arr = groups.get(m.material) || [];
      arr.push(m);
      groups.set(m.material, arr);
    }
  for (let [mat, items] of groups)
    if (items.length > 1) {
      let meshes = items.map((m) => {
        m.updateMatrix();
        let g = m.geometry.index
          ? m.geometry.toNonIndexed()
          : m.geometry.clone();
        g.deleteAttribute("uv");
        return g.applyMatrix4(m.matrix);
      });
      root.remove(...items);
      place(root, indexCorners(mergeGeometries(meshes)), mat);
      meshes.forEach((g) => g.dispose());
    }
}
