import { Recorder } from "./replay.ts";
import { clamp } from "./drive.ts";
import { $, notify } from "./ui";
export function studio() {
  const recorder = new Recorder();
  const el = document.createElement("section");
  el.id = "studio";
  el.hidden = true;
  el.innerHTML = `<div><strong id="studioName"></strong><button data-act="snap">Save photo</button><button data-act="leaveStudio">Resume</button></div>
 <div id="timeline"><button data-act="playClip">Play</button><input aria-label="Replay position" type="range" min="0" max="1000" value="0"><button data-act="rate">1×</button></div>
 <div><button data-act="angle">Cinematic</button><button aria-label="Zoom out" data-act="wide">−</button><span>Drag to orbit</span><button aria-label="Zoom in" data-act="tight">+</button></div>`;
  document.body.appendChild(el);
  const slider = el.querySelector("input"),
    run = $("[data-act=playClip]");
  let position = 0,
    playing = false,
    rate = 1,
    save = false;
  const pause = () => {
    playing = false;
    run.textContent = "Play";
  };
  slider.oninput = () => {
    pause();
    position = (recorder.duration * +slider.value) / 1000;
  };
  return {
    recorder,
    get open() {
      return !el.hidden;
    },
    start(replay: boolean) {
      el.hidden = false;
      document.body.classList.add("studio");
      $("#studioName").textContent = replay ? "REPLAY" : "PHOTO";
      $("#timeline").hidden = !replay;
      playing = replay;
      rate = 1;
      $("[data-act=rate]").textContent = "1×";
      run.textContent = replay ? "Pause" : "Play";
      position = replay ? 0 : recorder.duration;
    },
    stop() {
      el.hidden = true;
      document.body.classList.remove("studio");
      pause();
      save = false;
    },
    act(a: string) {
      if (a === "playClip") {
        if (playing) pause();
        else {
          if (position >= recorder.duration) position = 0;
          playing = true;
          run.textContent = "Pause";
        }
      }
      if (a === "rate") {
        rate = rate === 1 ? 0.5 : rate === 0.5 ? 0.25 : 1;
        $("[data-act=rate]").textContent = rate + "×";
      }
      if (a === "snap") {
        save = true;
        pause();
      }
    },
    sample(dt: number) {
      if (playing) {
        position = clamp(position + dt * rate, 0, recorder.duration);
        if (position >= recorder.duration) pause();
      }
      slider.value = String(
        Math.round((1000 * position) / Math.max(0.001, recorder.duration)),
      );
      return recorder.sample(position);
    },
    export(canvas: HTMLCanvasElement) {
      if (!save) return;
      save = false;
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            notify("Photo unavailable");
            return;
          }
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "Ananta-" + Date.now() + ".jpg";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        },
        "image/jpeg",
        0.96,
      );
    },
  };
}
