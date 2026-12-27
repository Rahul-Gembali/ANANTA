import { T, shade } from "./mesh";
import { surface } from "./assets";
import { trafficHulls } from "./contact.ts";
import { gunzipSync } from "fflate";
import url from "./assets/traffic.bin?url";
import { trafficAuto } from "./heritage";

// @traffic/meshes — indexed, quantized Mint vehicles. Reuse each geometry,
// material and texture atlas for every instance, across streamed routes.
const library: T.Mesh[] = [];
export async function loadFleet() {
  const response = await fetch(url);
  if (!response.ok) throw Error("Traffic data unavailable");
  const data = gunzipSync(new Uint8Array(await response.arrayBuffer()));
  const d = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let offset = 0;
  for (let k = 0; k < 6; k++) {
    const vertices = d.getUint16(offset, true),
      len = d.getUint16(offset + 2, true);
    offset += 4;
    const position = new Float32Array(vertices * 3),
      normal = new Float32Array(vertices * 3),
      uv = new Float32Array(vertices * 2);
    for (let i = 0; i < vertices; i++, offset += 13) {
      for (let j = 0; j < 3; j++) {
        position[3 * i + j] = d.getInt16(offset + j * 2, true) / 25000;
        normal[3 * i + j] = d.getInt8(offset + j + 6) / 126;
      }
      uv[2 * i] = d.getUint16(offset + 9, true) / 32000;
      uv[2 * i + 1] = d.getUint16(offset + 11, true) / 32000;
    }
    const index = new Uint16Array(len);
    for (let i = 0; i < len; i++, offset += 2)
      index[i] = d.getUint16(offset, true);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(position, 3));
    g.setAttribute("normal", new T.BufferAttribute(normal, 3));
    g.setAttribute("uv", new T.BufferAttribute(uv, 2));
    g.setIndex(new T.BufferAttribute(index, 1));
    g.center();
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(new T.Vector3()),
      h = trafficHulls[k],
      scale = (h.halfLength * 2) / size.z;
    g.scale((2 * h.halfWidth) / size.x, scale, scale);
    g.translate(0, scale * size.y * 0.5 + 0.012, 0);
    g.userData.keep = true;
    const mat = new T.MeshStandardMaterial({
      map: surface("traffic" + k),
      roughness: 0.32,
      metalness: 0.23,
    });
    mat.userData.keep = true;
    const mesh = new T.Mesh(g, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    lamps.push([lens(mesh, k, true), lens(mesh, k, false)]);
    library.push(mesh);
  }
}
export function fleetCar(id: number) {
  const root = new T.Group();
  if (id === 6) trafficAuto(root);
  else {
    root.add(library[id].clone());
    for (let i = 0; i < 2; i++) {
      const lamp = new T.Mesh(
        lamps[id][i],
        new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }),
      );
      lamp.name = i ? "tail" : "head";
      root.add(lamp);
    }
  }
  const h = trafficHulls[id];
  shade(root, h.halfWidth * 3.45, h.halfLength * 2.86, 0.025);
  return root;
}

// Position each lamp against the actual curved body. Ray tests only run
// once per model, not while driving. A single draw call covers each pair.
function lens(body: T.Mesh, k: number, front: boolean) {
  const h = trafficHulls[k],
    sign = front ? -1 : 1;
  const y = (
    front
      ? [0.57, 0.8, 0.62, 0.67, 0.62, 0.7]
      : [0.78, 0.96, 0.86, 0.78, 0.78, 0.81]
  )[k];
  const ray = new T.Raycaster();
  const points = [],
    indices = [];
  const direction = new T.Vector3(0, 0, -sign);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 6; i++) {
      const x = side * h.halfWidth * (0.47 + i * 0.053);
      const center = y + (i / 6) ** 2 * 0.043;
      for (let j = 0; j < 2; j++) {
        const level =
          center + (j - 0.5) * (front ? 0.067 : 0.08) * (1 - i * 0.067);
        ray.set(new T.Vector3(x, level, 3 * sign), direction);
        const hit = ray.intersectObject(body, false)[0];
        points.push(
          x,
          level,
          hit ? hit.point.z + sign * 0.015 : sign * h.halfLength * 0.95,
        );
      }
      const a = points.length / 3 - 2;
      if (i > 0) indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.userData.keep = true;
  return geometry;
}
const lamps: T.BufferGeometry[][] = [];
