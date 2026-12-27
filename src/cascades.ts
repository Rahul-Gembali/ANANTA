import { CSMShadowNode } from "three/addons/csm/CSMShadowNode.js";
import { T } from "./mesh";
// @light/cascades — keep the split planes on the driving camera even when
// the car's cube camera or the ocean mirror draws the first frame.
export function sunCascades(
  sun: T.DirectionalLight,
  cam: T.PerspectiveCamera,
  renderer,
) {
  const node = new CSMShadowNode(sun, {
    cascades: 3,
    maxFar: 218,
    lightMargin: 130,
    mode: "custom",
    customSplitsCallback: (_n, _near, far, out) =>
      out.push(23 / far, 76 / far, 1),
  });
  node.fade = true;
  // Separate light identities give the node renderer distinct cache keys when
  // switching from a single sun map to cascades in the graphics panel.
  const single = new T.DirectionalLight();
  single.target = sun.target;
  sun.parent.add(single);
  sun.shadow.shadowNode = node;
  let signature = "";
  return (mode) => {
    const enabled = mode.cascades && mode.shadows;
    single.visible = !enabled && sun.castShadow;
    sun.visible = !single.visible;
    if (single.visible) {
      single.position.copy(sun.position);
      single.color.copy(sun.color);
      single.intensity = sun.intensity;
      single.castShadow = true;
      single.shadow.camera.copy(sun.shadow.camera);
      single.shadow.mapSize.copy(sun.shadow.mapSize);
      single.shadow.radius = sun.shadow.radius;
      single.shadow.bias = sun.shadow.bias;
      single.shadow.normalBias = sun.shadow.normalBias;
    }
    if (!enabled || !sun.castShadow) return;
    cam.coordinateSystem = renderer.coordinateSystem;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    if (node.camera === null) (node as any)._init({ camera: cam, renderer });
    const key = [cam.fov, cam.aspect, cam.view?.enabled, mode.quality].join();
    if (key !== signature) {
      const fine = mode.quality === "High" || mode.quality === "Ultra";
      node.lights.forEach((l, i) => {
        const size = fine ? [2048, 1024, 1024][i] : [1024, 1024, 512][i];
        l.shadow.mapSize.setScalar(size);
        l.shadow.normalBias = [0.018, 0.045, 0.11][i];
        l.shadow.radius = 1.8;
        l.shadow.autoUpdate = false;
      });
      node.updateFrustums();
      for (const l of node.lights) {
        const shadowCam = l.shadow.camera;
        shadowCam.far = node.lightMargin + 2 * shadowCam.right + 15;
        shadowCam.updateProjectionMatrix();
      }
      signature = key;
    }
    // Reuse the previous frame for the six reflection faces. Refresh after
    // restoring the player so the main camera always sees its shadow.
    return () => node.lights.forEach((l) => (l.shadow.needsUpdate = true));
  };
}
