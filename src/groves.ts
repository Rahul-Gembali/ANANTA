import { botany, transmit } from "./botany";
import { T } from "./mesh";

// One persistent crown and trunk per tree. Only low ground cover is culled,
// after the vertex shader has already shrunk it below the terrain.
export function groveKit() {
  let current = -1,
    detailed: ReturnType<typeof botany>;
  function plant(group, trees, seed) {
    if (current !== seed) {
      detailed = botany(seed);
      current = seed;
    }
    if (!trees.length) return;
    const ground = new T.Group();
    group.add(ground);
    detailed(group, ground, trees);
    group.userData.setTrees = (distance: number) => {
      ground.visible = distance < 140;
    };
  }
  return { light: (_cam, atm, o) => transmit(atm, o, _cam), plant };
}
