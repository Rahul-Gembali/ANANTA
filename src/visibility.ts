import { T } from "./mesh";

// Secondary views see the full batches. On single-view frames compact the
// visible prefix from immutable transforms, never last frame's filtered list.
const projection = new T.Matrix4(),
  frustum = new T.Frustum();
const local = new T.Matrix4(),
  sphere = new T.Sphere();
export function batchView(camera: T.PerspectiveCamera) {
  camera.updateMatrixWorld();
  projection.multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  );
  frustum.setFromProjectionMatrix(projection, camera.coordinateSystem);
  return frustum;
}
export function registerBatch(
  group: T.Group,
  m: T.InstancedMesh,
  cover = false,
) {
  if (m.count < (cover ? 1 : 16)) return;
  const cap = m.count;
  let data: Float32Array,
    colors: Float32Array,
    bounds: Float32Array,
    indices: Int32Array;
  let original = cap,
    filtered = false;
  (group.userData.compact ??= []).push(
    (eye: T.Vector3, view: T.Frustum | null, enabled: boolean) => {
      const matrix = m.instanceMatrix.array,
        color = m.instanceColor?.array;
      if (!enabled) {
        if (filtered) {
          matrix.set(data);
          m.instanceMatrix.needsUpdate = true;
          if (color) {
            color.set(colors);
            m.instanceColor.needsUpdate = true;
          }
          m.count = m.userData.detailCount ?? original;
          filtered = false;
        }
        return;
      }
      if (!data) {
        data = new Float32Array(matrix);
        if (color) colors = new Float32Array(color);
        indices = new Int32Array(cap);
        bounds = new Float32Array(cap * 4);
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        for (let i = 0; i < cap; i++) {
          local.fromArray(data, i * 16);
          sphere.copy(m.geometry.boundingSphere).applyMatrix4(local);
          sphere.center.toArray(bounds, 4 * i);
          // Account for sheared architecture and the shader's ground-cover fade.
          bounds[i * 4 + 3] = sphere.radius * 1.26 + (cover ? 2.35 : 0.18);
        }
      }
      const max = m.userData.detailCount ?? cap;
      let count = 0,
        dirty = false;
      for (let i = 0; i < max; i++) {
        sphere.center.fromArray(bounds, i * 4).add(group.position);
        sphere.radius = bounds[i * 4 + 3];
        if (
          cover &&
          sphere.center.distanceToSquared(eye) > (97 + sphere.radius) ** 2
        )
          continue;
        if (view && !view.intersectsSphere(sphere)) continue;
        if (!filtered || indices[count] !== i) {
          for (let k = 0; k < 16; k++)
            matrix[count * 16 + k] = data[i * 16 + k];
          if (color)
            for (let k = 0; k < 3; k++)
              color[count * 3 + k] = colors[i * 3 + k];
          indices[count] = i;
          dirty = true;
        }
        count++;
      }
      filtered = true;
      m.count = count;
      if (dirty) {
        m.instanceMatrix.needsUpdate = true;
        if (color) m.instanceColor.needsUpdate = true;
      }
    },
  );
}
