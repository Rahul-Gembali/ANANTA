import { WebGLRenderer, WebGLCubeRenderTarget } from "three";
import { T, V } from "./mesh";

// @vehicle/reflections — capture surroundings without drawing the car into
// itself. Lower tiers use a shared prefiltered sky to avoid six extra views.
export function paintProbe(renderer, scene: T.Scene) {
  const target =
    renderer instanceof WebGLRenderer
      ? new WebGLCubeRenderTarget(128)
      : new T.CubeRenderTarget(128);
  const probe = new T.CubeCamera(0.45, 920, target as any);
  const last = V(1e5, 0, 0);
  let time = -10,
    key = "",
    available = true;
  return (player, mode, atmosphere, play, t, low, route) => {
    const use =
      available &&
      mode.reflect &&
      !low &&
      (mode.quality === "Ultra" ||
        mode.quality === "High" ||
        (!play && mode.quality === "Auto" && innerWidth >= 1000));
    const state = [
      mode.weather,
      Math.floor(mode.time * 3),
      route,
      play,
      mode.shadows,
    ].join();
    const origin = player.root.position;
    if (
      use &&
      (state !== key ||
        time > t ||
        (t - time > 0.25 && last.distanceToSquared(origin) > 9) ||
        t - time > 1.3)
    ) {
      const previous = renderer.getRenderTarget(),
        visible = player.root.visible;
      player.root.visible = false;
      probe.position.copy(origin);
      probe.position.y += 1.29;
      try {
        probe.update(renderer, scene);
        last.copy(origin);
        time = t;
        key = state;
      } catch (e) {
        available = false;
        console.warn("Using sky reflections", e);
      } finally {
        player.root.visible = visible;
        renderer.setRenderTarget(previous);
      }
    }
    const texture = use && available ? target.texture : null;
    for (const m of [player.paint, player.glass]) {
      if (m.envMap !== texture) {
        m.envMap = texture;
        m.needsUpdate = true;
      }
      m.envMapIntensity = texture ? 1.42 : 1;
    }
  };
}
