import { registerBatch } from "./visibility";
import { T } from "./mesh";
import {
  abs,
  normalLocal,
  positionLocal,
  select,
  vec2,
  vec3,
  texture,
  normalMap,
  materialColor,
  materialRoughness,
} from "three/tsl";

// Project the same metre-scale stone textures after applying each instance
// transform, so a large wall and a small pillar have matching grain.
const mapped = new WeakMap<T.Material, T.Material>();
function sharedMaterial(source) {
  if (!source.map) return source;
  if (mapped.has(source)) return mapped.get(source);
  const m = new T.MeshStandardNodeMaterial({
    side: source.side,
    roughness: source.roughness,
  });
  const p = positionLocal,
    n = abs(normalLocal),
    top = n.y.greaterThan(0.72);
  const coord = vec2(
    select(top, p.x, select(n.x.greaterThan(n.z), p.z, p.x)),
    select(top, p.z, p.y),
  ).div(source.userData.unit || 8);
  const arm = texture(source.aoMap, coord);
  m.colorNode = texture(source.map, coord).rgb.mul(materialColor.rgb);
  // The lit temple has a warm stone wash, dark in carved recesses.
  // Keep the natural colour variation of the sandstone under the light.
  if (source.userData.uplight) {
    m.emissiveNode = texture(source.map, coord)
      .rgb.mul(arm.r)
      .mul(vec3(0.52, 0.29, 0.14));
  }
  m.aoNode = arm.r;
  m.roughnessNode = arm.g.mul(materialRoughness);
  m.normalNode = normalMap(
    texture(source.normalMap, coord),
    vec2(source.normalScale.x),
  );
  m.userData.keep = true;
  mapped.set(source, m);
  return m;
}
export class Instances {
  batches = new Map<T.BufferGeometry, number[]>();
  add(g: T.BufferGeometry, x, y, z, w, h, d, col, ang, lean) {
    let data = this.batches.get(g);
    if (!data) this.batches.set(g, (data = []));
    data.push(x, y, z, w, h, d, col, ang, lean);
  }
  build(parent, source, shadow) {
    const matrix = new T.Matrix4(),
      color = new T.Color();
    for (const [geo, items] of this.batches) {
      geo.userData.keep = true;
      const mesh = new T.InstancedMesh(
        geo,
        sharedMaterial(source),
        items.length / 9,
      );
      // Sort fine relief after silhouettes. Prefix draws preserve the exact
      // colour, size and position of retained parts. Never trim lane markings.
      const architectural = parent.userData.city && items.length > 90 && shadow;
      if (architectural) {
        const parts = [];
        for (let k = 0; k < items.length; k += 9)
          parts.push(items.slice(k, k + 9));
        const area = (q) => q[3] * q[4] + q[3] * q[5] + q[4] * q[5];
        parts.sort((a, b) => area(b) - area(a));
        for (let k = 0; k < parts.length; k++)
          for (let j = 0; j < 9; j++) items[9 * k + j] = parts[k][j];
        const full = mesh.count,
          mid = Math.max(
            Math.ceil(full * 0.26),
            parts.filter((q) => area(q) > 12).length,
          );
        const far = Math.min(
          mid,
          Math.max(
            Math.ceil(full * 0.085),
            parts.filter((q) => area(q) > 62).length,
          ),
        );
        let lod = 0;
        (parent.userData.lods ??= []).push((d) => {
          lod =
            d > (lod === 2 ? 201 : 222)
              ? 2
              : d > (lod === 0 ? 150 : 133)
                ? 1
                : 0;
          mesh.userData.detailCount = mesh.count = [full, mid, far][lod];
        });
      }
      for (let i = 0; i < items.length; i += 9) {
        const a = items[i + 7],
          u = Math.cos(a),
          v = Math.sin(a),
          w = items[i + 3],
          h = items[i + 4],
          d = items[i + 5],
          lean = items[i + 8];
        matrix.set(
          w * u,
          lean * u,
          -d * v,
          items[i],
          0,
          h,
          0,
          items[i + 1],
          w * v,
          lean * v,
          d * u,
          items[i + 2],
          0,
          0,
          0,
          1,
        );
        mesh.setMatrixAt(i / 9, matrix);
        mesh.setColorAt(i / 9, color.set(items[i + 6]));
      }
      mesh.receiveShadow = mesh.castShadow = shadow;
      mesh.computeBoundingSphere();
      parent.add(mesh);
      if (parent.userData.city) registerBatch(parent, mesh);
    }
  }
}
