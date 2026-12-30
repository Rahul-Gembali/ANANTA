import { wells } from "./arches.ts";
import { transport } from "./transport";
import { T, shade } from "./mesh";
import { surface } from "./assets";
import { playerHulls, trafficHulls } from "./contact.ts";
import { decodeModels } from "./codec";
import url from "./assets/traffic.bin?url";
import { trafficAuto } from "./heritage";

// @traffic/meshes — indexed, quantized Mint vehicles. Reuse each geometry,
// material and texture atlas for every instance, across streamed routes.
import sports from "./assets/sports.bin?url";
const library: T.Mesh[] = [];
export const vehicleLevels: T.BufferGeometry[][] = [[], [], []];
export async function loadFleet() {
  await Promise.all([loadModels(url, false), loadModels(sports, true)]);
}
async function loadModels(url, sport) {
  const data = await decodeModels(url);
  const d = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let offset = 0;
  for (let level = 0; level < (sport ? 1 : 3); level++)
    for (let k = 0; k < (sport ? 2 : 6); k++) {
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
        h = sport ? playerHulls[4 - k] : trafficHulls[k],
        scale = (h.halfLength * 2) / size.z;
      g.scale((2 * h.halfWidth) / size.x, scale, scale);
      g.translate(0, scale * size.y * 0.5 + 0.012, 0);
      g.userData.keep = true;
      if (sport) {
        const mesh = new T.Mesh(g);
        sportsBodies[4 - k] = {
          g: wells(g, 4 - k),
          lamps: [
            lens(mesh, 4 - k, true, true),
            lens(mesh, 4 - k, false, true),
          ],
        };
        continue;
      }
      if (level > 0) {
        const ref = vehicleLevels[0][k];
        ref.computeBoundingBox();
        g.computeBoundingBox();
        const factor =
          ref.boundingBox.getSize(new T.Vector3()).y /
          g.boundingBox.getSize(new T.Vector3()).y;
        g.scale(1, factor, 1);
      }
      g.computeBoundingSphere();
      vehicleLevels[level][k] = g;
      if (level > 0) continue;
      const mat = new T.MeshStandardMaterial({
        map: surface("traffic" + k),
        roughness: 0.32,
        metalness: 0.23,
      });
      mat.userData.keep = true;
      const mesh = new T.Mesh(g, mat);
      mesh.name = "coachwork";
      mesh.castShadow = mesh.receiveShadow = true;
      lamps.push([lens(mesh, k, true), lens(mesh, k, false)]);
      library.push(mesh);
    }
}
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const lightShapes = new Map<number, T.BufferGeometry>();
function pair(id: number) {
  if (!lightShapes.has(id)) {
    const a = new T.BoxGeometry(id === 9 ? 0.181 : 0.323, 0.146, 0.065);
    const g =
      id === 9
        ? a
        : mergeGeometries([
            a.clone().translate(0.909, 0, 0),
            a.translate(-0.909, 0, 0),
          ]);
    g.userData.keep = true;
    lightShapes.set(id, g);
  }
  return lightShapes.get(id);
}
export function fleetCar(id: number) {
  const root = new T.Group();
  if (id === 6) trafficAuto(root);
  else if (id > 6) {
    root.add(transport(id));
    const { halfLength: z } = trafficHulls[id];
    for (const front of [true, false]) {
      const m = new T.Mesh(
        pair(id),
        new T.MeshBasicMaterial({ toneMapped: false }),
      );
      m.name = front ? "head" : "tail";
      m.position.set(
        0,
        id === 9 ? (front ? 0.946 : 0.795) : 0.837,
        (front ? -1 : 1) * (id === 9 ? (front ? 0.742 : 0.91) : z + 0.05),
      );
      root.add(m);
    }
  } else {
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
function lens(body: T.Mesh, k: number, front: boolean, sport = false) {
  const h = sport ? playerHulls[k] : trafficHulls[k],
    sign = front ? -1 : 1;
  const y = sport
    ? front
      ? 0.51
      : 0.76
    : (front
        ? [0.57, 0.8, 0.62, 0.67, 0.62, 0.7]
        : [0.78, 0.96, 0.86, 0.78, 0.78, 0.81])[k];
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
      // The mirrored strip must also reverse its winding to face outward.
      if (i > 0) {
        if (side === sign) indices.push(a - 2, a, a - 1, a, a + 1, a - 1);
        else indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  if (sport && !front) {
    // Reserve the outboard third of each tail ribbon for the turn signal.
    for (let i = 0; i < 2; i++) {
      geometry.addGroup(i * 36, 24, 0);
      geometry.addGroup(i * 36 + 24, 12, i + 1);
    }
  }
  geometry.userData.keep = true;
  return geometry;
}
const lamps: T.BufferGeometry[][] = [];

import {
  texture,
  materialColor,
  vec3,
  mix,
  materialRoughness,
} from "three/tsl";
const sportsBodies = {};
export function sportsCar(id, body, paint, led, tail, signal) {
  const { g, lamps } = sportsBodies[id];
  const rgb = texture(surface("sport" + (4 - id))).rgb;
  const mask =
    id === 3
      ? rgb.r.sub(rgb.b).smoothstep(0.038, 0.25)
      : rgb.r.smoothstep(0.16, 0.46);
  const base = rgb.r.mul(1.18).add(0.08);
  paint.colorNode = mix(rgb, materialColor.rgb.mul(base), mask);
  paint.roughnessNode = mix(
    rgb.r.mul(-0.35).add(0.48),
    materialRoughness,
    mask,
  );
  paint.metalnessNode = mask.mul(0.48).add(0.12);
  const mesh = new T.Mesh(g, paint);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  body.add(
    mesh,
    new T.Mesh(lamps[0], led),
    new T.Mesh(lamps[1], [tail, ...signal]),
  );
  return mesh;
}
