import { T, V, shape, tex, canvas } from "./mesh";
import { img, surface } from "./assets";
import { random, rand } from "./drive.ts";
import {
  positionWorld,
  normalWorld,
  cameraPosition,
  uniform,
  texture,
  vec3,
} from "three/tsl";
import { gunzipSync } from "fflate";
import groveUrl from "./assets/grove.bin?url";

// Compression stores simplified trunks, canopy cluster positions sampled from
// the original foliage, and complete small plant meshes in unit-height space.
let bytes: DataView;
export async function loadBotany() {
  const res = await fetch(groveUrl);
  if (!res.ok) throw Error("Plant data unavailable");
  const data = gunzipSync(new Uint8Array(await res.arrayBuffer()));
  bytes = new DataView(data.buffer, data.byteOffset, data.byteLength);
}
const light = uniform(V()),
  power = uniform(0);
export function transmit(atm, o) {
  light.value.subVectors(atm.sun.position, atm.sun.target.position).normalize();
  power.value =
    o.transmission && o.time > 5.8 && o.time < 18.8
      ? atm.sun.intensity * 0.67
      : 0;
}
export function foliageMaterial(map: T.Texture, vertexColors = false) {
  const m = new T.MeshLambertNodeMaterial({
    map,
    alphaTest: 0.32,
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
export function botany() {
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
  function crown(pine: boolean) {
    const r = random(702),
      p = [],
      ix = [],
      uv = [];
    const clusters = count();
    for (let j = 0; j < clusters; j++, n += 12) {
      const center = V(
        bytes.getFloat32(n, true),
        bytes.getFloat32(n + 4, true),
        bytes.getFloat32(n + 8, true),
      );
      const a = j * 2.4 + r() * 0.74;
      const u = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(
        (pine ? 0.085 : 0.123) * (0.8 + r() * 0.5),
      );
      const v = V(
        -Math.sin(a) * 0.32,
        0.6 + r() * 0.65,
        Math.cos(a) * 0.32,
      ).multiplyScalar(0.098);
      const start = p.length;
      for (const [i, k] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        p.push(
          center.clone().addScaledVector(u, i).addScaledVector(v, k).toArray(),
        );
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      ix.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    return shape(p, ix, uv);
  }
  const trunk = readMesh(),
    broad = crown(false),
    fir = readMesh(),
    needles = crown(true),
    fern = readMesh(),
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
  const frond = foliageMaterial(surface("fern_02")),
    small = foliageMaterial(surface("shrub_03"));
  function set(parent, geo, material, trees, cast = true) {
    if (!trees.length) return;
    geo.userData.keep = true;
    const mesh = new T.InstancedMesh(geo, material, trees.length),
      dummy = new T.Object3D();
    trees.forEach(([x, y, z, h], i) => {
      const k = rand(x * 31 + z * 9);
      dummy.position.set(x, y, z);
      dummy.rotation.y = k * 6.283;
      dummy.scale.setScalar(h);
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
  }
  return (parent, trees) => {
    const woods = trees.filter((q) => q[4] === 0),
      pines = trees.filter((q) => q[4] === 2);
    const border = trees.filter((q) => q[4] === 1);
    set(parent, trunk, bark, woods);
    set(parent, broad, leaves, woods);
    set(parent, fir, bark, pines);
    set(parent, needles, pine, pines);
    set(
      parent,
      fern,
      frond,
      border.filter((_, i) => i % 2 === 0),
      false,
    );
    set(
      parent,
      bush,
      small,
      border.filter((_, i) => i % 2 !== 0),
      false,
    );
  };
}
