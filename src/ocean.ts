import { T, V, canvas, tex, place } from "./mesh";
import { clamp, random } from "./drive.ts";

// A periodic Voronoi ridge field approximates light focused by wave crests.
function lightField() {
  const r = random(4893),
    points = Array.from({ length: 64 }, () => [r(), r()]);
  return tex(
    canvas(256, 256, (c) => {
      const image = c.createImageData(256, 256);
      for (let i = 0; i < 65536; i++) {
        const x = (i % 256) / 32,
          y = Math.floor(i / 256) / 32;
        let a = 10,
          b = 10;
        for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++)
          for (let k = Math.floor(x) - 1; k <= Math.floor(x) + 1; k++) {
            const [u, v] = points[(j & 7) * 8 + (k & 7)],
              d = (k + u - x) ** 2 + (j + v - y) ** 2;
            if (d < a) {
              b = a;
              a = d;
            } else b = Math.min(b, d);
          }
        const lum = Math.exp(-(Math.sqrt(b) - Math.sqrt(a)) * 13);
        image.data.set([lum * 189, lum * 255, lum * 246, 255], 4 * i);
      }
      c.putImageData(image, 0, 0);
    }),
  );
}

export function ocean(scene: T.Scene, renderer, water, atm) {
  const rt = new T.RenderTarget(384, 216);
  const mirror = new T.PerspectiveCamera();
  const surface = -9;
  const cols = 40,
    rows = 44;
  const grid = new T.PlaneGeometry(1, 1, cols, rows);
  const { position, uv } = grid.attributes;
  const mat = new T.MeshBasicMaterial({
    map: rt.texture,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
  });
  mat.forceSinglePass = true;
  const reflection = place(scene, grid, mat);
  reflection.layers.set(1);
  reflection.frustumCulled = true;
  reflection.renderOrder = 2;
  const causticMap = lightField();
  const bed = new T.PlaneGeometry(1, 1, 1, 64);
  const shelf = place(
    scene,
    bed,
    new T.MeshBasicMaterial({
      map: causticMap,
      blending: T.AdditiveBlending,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  shelf.frustumCulled = true;
  shelf.renderOrder = -1;
  causticMap.repeat.set(2, 16);
  let last = -Infinity,
    lastSky = "",
    lastView = new T.Quaternion();
  const dir = V(),
    point = V(),
    projected = V();
  return function update(
    cam: T.PerspectiveCamera,
    pos,
    road,
    s,
    ox,
    os,
    t,
    o,
    low,
    garage,
  ) {
    reflection.visible = shelf.visible = false;
    if (!water.visible) {
      last = -Infinity;
      return;
    }
    const width =
      o.quality === "Ultra"
        ? 1024
        : o.quality === "High"
          ? 768
          : low
            ? 320
            : 512;
    if (rt.width !== width) {
      rt.setSize(width, (width * 9) / 16);
      last = -Infinity;
    }
    const now = t * 1000;
    const sky = [
      road.id,
      road.seed,
      Math.floor(o.time * 6),
      o.weather,
      o.solo,
      cam.aspect,
    ].join();

    if (o.planar) {
      if (
        now < last ||
        sky !== lastSky ||
        lastView.angleTo(cam.quaternion) > 0.096 ||
        now - last > (low ? 175 : 85) ||
        garage ||
        cam.position.distanceToSquared(point) > 16
      ) {
        last = now;
        lastSky = sky;
        lastView.copy(cam.quaternion);
        point.copy(cam.position);
        mirror.copy(cam);
        mirror.position.y = 2 * surface - cam.position.y;
        cam.getWorldDirection(dir);
        dir.y *= -1;
        mirror.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
        mirror.up.y *= -1;
        mirror.lookAt(dir.add(mirror.position));
        if (cam.view?.enabled)
          mirror.setViewOffset(
            cam.view.fullWidth,
            cam.view.fullHeight,
            -cam.view.offsetX,
            cam.view.offsetY,
            cam.view.width,
            cam.view.height,
          );
        mirror.updateMatrixWorld();
        const original = renderer.getRenderTarget();
        water.visible = false;
        atm.follow(mirror, pos);
        try {
          renderer.setRenderTarget(rt);
          renderer.render(scene, mirror);
        } finally {
          renderer.setRenderTarget(original);
          atm.follow(cam, pos);
          water.visible = true;
        }
      }
      // Perspective projection of a sea grid, with denser sampling near the car.
      cam.getWorldDirection(dir);
      dir.y = 0;
      dir.normalize();
      for (let j = 0; j <= rows; j++) {
        const d = 2 * Math.pow(330, j / rows);
        for (let i = 0; i <= cols; i++) {
          const f = ((2 * i) / cols - 1) * (14 + 3 * d);
          const k = j * (cols + 1) + i;
          const x = cam.position.x + dir.x * d - dir.z * f,
            z = cam.position.z + dir.z * d + dir.x * f;
          position.setXYZ(k, x, surface + 0.04, z);
          projected.set(x, surface, z).project(mirror);
          uv.setXY(
            k,
            clamp(projected.x * 0.5 + 0.5 + 0.003 * Math.sin(z * 2 + t)),
            clamp(
              0.5 +
                projected.y * 0.5 +
                0.008 * Math.sin((x + ox) * 3 + (z - os) * 0.72 + t * 1.4),
            ),
          );
        }
      }
      position.needsUpdate = uv.needsUpdate = true;
      grid.computeBoundingSphere();
      reflection.visible = true;
    }
    if (o.caustics && atm.sun.intensity > 0.5) {
      const a = bed.attributes.position;
      for (let j = 0; j <= 64; j++) {
        const q = s - 128 + 4 * j,
          x = garage ? 0 : road.x(q),
          y = garage ? 0 : road.y(q);
        for (let k = 0; k < 2; k++)
          a.setXYZ(
            j * 2 + k,
            x - ox - 16 - (y + 10) / 0.88 - k * 21,
            surface - 0.53 - k * 0.54,
            os - q,
          );
      }
      a.needsUpdate = true;
      causticMap.offset.set(
        0.04 * Math.sin(t * 1.31),
        -s / 16 + 0.06 * Math.cos(t),
      );
      (shelf.material as T.MeshBasicMaterial).opacity = clamp(
        atm.sun.intensity * 0.23,
      );
      bed.computeBoundingSphere();
      shelf.visible = true;
    }
  };
}
