// @controls/gamepad — standard mappings use triggers and left stick
import { clamp } from "./drive.ts";
const latch = new Set<number>();
export function pollPad(
  act: (a: string) => void,
  playing: boolean,
  menu: boolean,
) {
  let pad: Gamepad;
  try {
    pad = Array.from(navigator.getGamepads?.() || []).find(Boolean);
  } catch {}
  if (!pad || pad.mapping !== "standard")
    return { turn: 0, gas: 0, brake: 0, hand: false };
  const pressed = (i) => pad.buttons[i]?.pressed;
  const hot = (i, a) => {
    if (pressed(i)) {
      if (!latch.has(i) && a) act(a);
      latch.add(i);
    } else latch.delete(i);
  };
  hot(9, menu ? "close" : playing ? "pause" : "drive");
  hot(0, menu ? "" : playing ? "camera" : "drive");
  hot(1, menu ? "close" : playing ? "recover" : "");
  hot(4, menu ? "" : playing ? "left" : "prev");
  hot(5, menu ? "" : playing ? "right" : "next");
  const v = pad.axes[0] || 0;
  return {
    turn: Math.sign(v) * clamp((Math.abs(v) - 0.14) / 0.86),
    gas: pad.buttons[7]?.value || 0,
    brake: pad.buttons[6]?.value || 0,
    hand: !!pressed(2),
  };
}
