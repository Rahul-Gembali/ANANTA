// Use the navigation payload rather than adding every embedded data URL twice.
export function meter() {
  const el = document.querySelector<HTMLElement>("#meter");
  const nav = performance.getEntriesByType(
    "navigation",
  )[0] as PerformanceNavigationTiming;
  const packed = Number(
    document.querySelector("meta[name=game-bytes]")?.getAttribute("content"),
  );
  const download = nav?.encodedBodySize || packed;
  const label = import.meta.env.DEV
    ? "DEV"
    : (download / 1e6).toFixed(2) +
      " MB" +
      (nav?.encodedBodySize ? " ↓" : " file");
  let start = 0,
    frames = 0;
  return (now: number, driving: boolean, visible: boolean) => {
    el.hidden = !visible;
    if (!driving || !start || now <= start) {
      start = driving ? now : 0;
      frames = 0;
      el.textContent = "— FPS · — ms · " + label;
      return;
    }
    frames++;
    if (now - start >= 700) {
      const ms = (now - start) / frames;
      el.textContent =
        (1000 / ms).toFixed(1) + " FPS · " + ms.toFixed(1) + " ms · " + label;
      start = now;
      frames = 0;
    }
  };
}
