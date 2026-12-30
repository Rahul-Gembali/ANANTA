const icons = {
  flag: "M4 21V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0 M9 3v9m6-6v9M4 9q4-3 8 0t8 0",
  cupWin:
    "M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2v2a5 5 0 0 0 5 5M18 5h4v2a5 5 0 0 1-5 5M12 15v5M7 21h10",
  weave: "M6 22q14-6 5-10T16 2M3 15l2-5 2 5zM17 19l2-5 2 5z",
  drift: "M2 17C2 8 22 16 18 4M6 21c0-8 18 0 16-13M3 9l6-6m-5 0h5v5",
  cup: "M3 9h14v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM17 10h2a3 3 0 0 1 0 6h-2M6 2v3m4-3v3m4-3v3",
  calendar: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5",
  left: "m15 5-7 7 7 7",
  right: "m9 5 7 7-7 7",
  up: "m5 15 7-7 7 7",
  down: "m5 9 7 7 7-7",
  arrow: "M3 12h18m-8-8 8 8-8 8",
  mute: "M2 9h4l5-4v14l-5-4H2z M16 9l6 6m0-6-6 6",
  sound: "M2 9h4l5-4v14l-5-4H2z M15 8q4 4 0 8m3-11q7 7 0 14",
  settings:
    "M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10M8 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0M14 12a2 2 0 1 1 4 0 2 2 0 1 1-4 0M7 18a2 2 0 1 1 4 0 2 2 0 1 1-4 0",
  keys: "M2 5h20v14H2z M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8",
  full: "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6",
  close: "m6 6 12 12M6 18 18 6",
  pause: "M8 5v14M16 5v14",
  camera: "M3 7h4l2-3h6l2 3h4v13H3z M8 13a4 4 0 1 1 8 0 4 4 0 1 1-8 0",
  sunset:
    "M2 17h20M6 21h12M6 14a6 6 0 0 1 12 0M12 2v2M3 5l2 2m14 0 2-2M1 12h2m18 0h2",
  coast:
    "M2 15q2-2 5 0t5 0 5 0 5 0M2 20q2-2 5 0t5 0 5 0 5 0M6 11a6 6 0 0 1 12 0M12 1v1",
  mountain: "M2 20 10 4l8 16z M13 10l3-4 7 14h-5 M7 10l3 2 3-2",
  city: "M2 21h20M4 21V8h6v13m0-17h9v17M14 8h1m-1 4h1m-1 4h1M7 12v4",
  cameraBack: "M2 9h20v8H2z M6 13h12",
  reset: "M3 5v6h6M3 11a9 9 0 1 1 3 8",
  map: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zm6-2v16m6-14v16",
  lights: "M12 5q14 0 9 12-3 3-9 2zM3 8l6-2m-6 7 6-2m-6 7 6-2",
};
export const icon = (k) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  icons[k] +
  '"/></svg>';
