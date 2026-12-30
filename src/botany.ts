import { registerBatch } from "./visibility";
import { treeMeshes } from "./trees";
import { T, V, shape, tex, canvas } from "./mesh";
import { plantWidth } from "./planting";
import { img, surface } from "./assets";
import { rand } from "./drive.ts";
import {
  positionWorld,
  positionLocal,
  modelWorldMatrix,
  vec4,
  normalWorld,
  mix,
  uv,
  cameraPosition,
  uniform,
  texture,
  vec3,
} from "three/tsl";
import { decodeModels } from "./codec";
import groveUrl from "./assets/grove.bin?url";

// The only imported meshes here are the two low plants.
let bytes: DataView;
export async function loadBotany() {
  const data = await decodeModels(groveUrl);
  bytes = new DataView(data.buffer, data.byteOffset, data.byteLength);
}
const eye = uniform(V()),
  light = uniform(V()),
  power = uniform(0);
export function transmit(atm, o, cam) {
  eye.value.copy(cam.position);
  light.value.subVectors(atm.sun.position, atm.sun.target.position).normalize();
  power.value =
    o.transmission && o.time > 5.8 && o.time < 18.8
      ? atm.sun.intensity * 0.67
      : 0;
}
export function foliageMaterial(map: T.Texture, vertexColors = false) {
  const m = new T.MeshLambertNodeMaterial({
    map,
    alphaTest: 0.27,
    alphaToCoverage: true,
    side: T.DoubleSide,
    vertexColors,
  });
  const scattered = positionWorld
    .sub(cameraPosition)
    .normalize()
    .dot(light)
    .clamp()
    .pow(3);
  const facing = normalWorld.dot(light).negate().clamp();
  m.emissiveNode = texture(map)
    .rgb.mul(vec3(0.93, 1.21, 0.48))
    .mul(facing.mul(0.55).add(0.45))
    .mul(scattered.add(0.12))
    .mul(power);
  m.userData.keep = true;
  return m;
}
export function botany(seed: number) {
  let n = 0;
  function count() {
    n += 2;
    return bytes.getUint16(n - 2, true);
  }
  function readMesh() {
    const nv = count(),
      ni = count(),
      positions = [],
      uv = [],
      indices = [];
    for (let i = 0; i < nv; i++, n += 10) {
      for (let j = 0; j < 3; j++)
        positions.push(bytes.getInt16(n + j * 2, true) / 20000);
      uv.push(
        bytes.getInt16(n + 6, true) / 20000,
        1 - bytes.getInt16(n + 8, true) / 20000,
      );
    }
    for (let i = 0; i < ni; i++) indices.push(count());
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  const woodsLevels = [0, 1, 2].map((k) => treeMeshes(seed, false, k)),
    pineLevels = [0, 1, 2].map((k) => treeMeshes(seed, true, k));
  const fern = readMesh(),
    bush = readMesh();
  const bark = new T.MeshStandardMaterial({
    color: 0x563d2a,
    roughness: 0.89,
    side: T.DoubleSide,
  });
  bark.userData.keep = true;
  const sprig = tex(
    canvas(256, 256, (c) => {
      const source = img("island_tree_01");
      c.drawImage(
        source,
        0,
        0,
        source.width,
        source.height * 0.68,
        0,
        0,
        256,
        256,
      );
      c.globalCompositeOperation = "destination-in";
      const gradient = c.createRadialGradient(128, 124, 74, 128, 124, 130);
      gradient.addColorStop(0, "#fff");
      gradient.addColorStop(1, "#fff0");
      c.fillStyle = gradient;
      c.fillRect(0, 0, 256, 256);
    }),
  );
  const leaves = foliageMaterial(sprig),
    pine = foliageMaterial(surface("pine_sapling_small"));
  // Frost gathers on upper needles. Preserve the source cutout for fine twigs.
  const needles = texture(surface("pine_sapling_small"));
  const coating = positionWorld.y
    .mul(0.013)
    .add(uv().y.mul(0.66))
    .add(needles.g.mul(1.4))
    .smoothstep(0.47, 1.05);
  pine.colorNode = vec4(
    mix(needles.rgb.mul(0.63), vec3(0.77, 0.86, 0.92), coating),
    needles.a,
  );
  const frond = foliageMaterial(surface("fern_02")),
    small = foliageMaterial(surface("shrub_03"));
  // Use distance from the driving camera even in a reflection pass.
  for (const mat of [small, frond]) {
    const p = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz;
    mat.positionNode = positionLocal.sub(
      vec3(0, p.sub(eye).length().smoothstep(52, 96).mul(2.2), 0),
    );
  }
  function set(parent, geo, material, trees, cast = true) {
    if (!trees.length) return;
    geo.userData.keep = true;
    const mesh = new T.InstancedMesh(geo, material, trees.length),
      dummy = new T.Object3D();
    trees.forEach(([x, y, z, h, kind], i) => {
      const k = rand(x * 31 + z * 9);
      dummy.position.set(x, y, z);
      dummy.rotation.y = k * 6.283;
      dummy.scale.set(h * plantWidth(kind), h, h * plantWidth(kind));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (material !== bark)
        mesh.setColorAt(
          i,
          new T.Color(0.76 + k * 0.36, 0.82 + k * 0.32, 0.64 + k * 0.28),
        );
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
    return mesh;
  }
  return (parent, ground, trees) => {
    const woods = trees.filter((q) => q[4] === 0),
      pines = trees.filter((q) => q[4] === 2);
    const border = trees.filter(
      (q, i) => q[4] === 1 && rand(q[0] + q[2] * 16 + seed) > 0.42,
    );
    const parts = [];
    for (const [list, variants, leaf] of [
      [woods, woodsLevels, leaves],
      [pines, pineLevels, pine],
    ] as const) {
      if (!list.length) continue;
      const stem = set(parent, variants[0][0], bark, list);
      const canopy = set(parent, variants[0][1], leaf, list);
      parts.push({ stem, canopy, variants });
    }
    let tier = 0;
    (parent.userData.lods ??= []).push((d) => {
      const next =
        d > (tier === 2 ? 211 : 238) ? 2 : d > (tier === 0 ? 130 : 113) ? 1 : 0;
      if (next === tier) return;
      tier = next;
      for (const { stem, canopy, variants } of parts) {
        [stem.geometry, canopy.geometry] = variants[tier];
        stem.computeBoundingSphere();
        canopy.computeBoundingSphere();
      }
    });
    const f = set(
      ground,
      fern,
      frond,
      border.filter((_, i) => i % 2 === 0),
      false,
    );
    const b = set(
      ground,
      bush,
      small,
      border.filter((_, i) => i % 2 !== 0),
      false,
    );
    if (f) registerBatch(parent, f, true);
    if (b) registerBatch(parent, b, true);
  };
}
