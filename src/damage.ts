// Coordinates in the car's frame, positive right and towards the boot.
// A bounded set of overlapping dents is evaluated from the undamaged mesh.
import * as T from "three/webgpu";
export type Dent = {
  side: boolean;
  sign: number;
  along: number;
  depth: number;
};
export function addDent(list: Dent[], x: number, z: number, force: number) {
  const side = Math.abs(x) > Math.abs(z),
    sign = Math.sign(side ? x : z) || 1;
  const along = Math.max(-1, Math.min(1, side ? z : x));
  const depth = Math.min(1, Math.max(0, (force - 1.4) / 20));
  if (!depth) return;
  const old = list.find(
    (d) =>
      d.side === side && d.sign === sign && Math.abs(d.along - along) < 0.45,
  );
  if (old) {
    old.along += ((along - old.along) * depth) / (old.depth + depth);
    old.depth = Math.min(1, old.depth + depth * 0.72);
  } else list.push({ side, sign, along, depth });
}
function fade(v: number) {
  const a = Math.min(1, Math.max(0, v));
  return a * a * (3 - 2 * a);
}
export function deform(v: T.Vector3, dents: Dent[], halfLength: number) {
  const { x, y, z } = v;
  const height = fade((y + 0.02) / 0.34) * fade((1.35 - y) / 0.53);
  if (!height) return;
  let dx = 0,
    dz = 0;
  for (const d of dents) {
    const along = d.side ? z / halfLength : x;
    const range = d.side ? 0.59 : 0.99;
    const weight =
      fade(1 - Math.abs(along - d.along) / range) * height * d.depth;
    if (d.side) {
      const sill = fade((Math.abs(z) - 0.78) / 0.42) * fade((0.82 - y) / 0.28);
      dx -=
        d.sign * weight * fade((x * d.sign - 0.53) / 0.49) * (1 - sill) * 0.115;
    } else {
      // Keep the axle, tyres and cabin fixed. Bend the whole bumper stack together.
      const limit = halfLength - 0.57;
      dz -= d.sign * weight * fade((z * d.sign - limit) / 0.56) * 0.205;
    }
  }
  dx = Math.max(-0.135, Math.min(0.135, dx));
  dz = Math.max(-0.235, Math.min(0.235, dz));
  v.set(x + dx, y + (Math.abs(dz) + Math.abs(dx)) * (y - 0.47) * 0.43, z + dz);
}
// Convert each part to the same body coordinates, including lamp ribbons,
// bumper inserts and plates. Shared library meshes remain immutable.
export function panels(body: T.Group, halfLength: number) {
  const rest = new Map<
    T.Mesh,
    {
      positions: Float32Array;
      normals?: Float32Array;
      local: T.Matrix4;
      inverse: T.Matrix4;
    }
  >();
  const point = new T.Vector3();
  let previous: Dent[] = [];
  return (dents: Dent[]) => {
    if (
      previous.length === dents.length &&
      dents.every((d, i) => {
        const last = previous[i];
        return (
          last.depth === d.depth &&
          last.side === d.side &&
          last.sign === d.sign &&
          last.along === d.along
        );
      })
    )
      return;
    previous = dents.map((d) => ({ ...d }));
    if (!rest.size) {
      body.updateWorldMatrix(true, true);
      const inv = body.matrixWorld.clone().invert();
      body.traverse((obj) => {
        if (!(obj instanceof T.Mesh)) return;
        const local = inv.clone().multiply(obj.matrixWorld);
        const g = obj.geometry;
        if (
          g.userData.keep ||
          g.type === "BoxGeometry" ||
          g.type === "CylinderGeometry"
        ) {
          obj.geometry = g.clone();
          obj.geometry.userData = {};
        }
        rest.set(obj, {
          positions: g.attributes.position.array.slice(),
          normals: g.attributes.normal?.array.slice(),
          local,
          inverse: local.clone().invert(),
        });
      });
    }
    for (const [m, r] of rest) {
      const g = m.geometry,
        p = g.attributes.position;
      let changed = false;
      p.array.set(r.positions);
      if (dents.length) {
        for (let i = 0; i < p.count; i++) {
          point.fromBufferAttribute(p, i).applyMatrix4(r.local);
          const { x, z } = point;
          deform(point, dents, halfLength);
          if (point.x === x && point.z === z) continue;
          changed = true;
          point.applyMatrix4(r.inverse);
          p.setXYZ(i, point.x, point.y, point.z);
        }
      }
      p.needsUpdate = true;
      if (r.normals) {
        if (changed) g.computeVertexNormals();
        else {
          g.attributes.normal.array.set(r.normals);
          g.attributes.normal.needsUpdate = true;
        }
      }
      g.computeBoundingSphere();
      if (g.boundingBox) g.computeBoundingBox();
    }
  };
}
