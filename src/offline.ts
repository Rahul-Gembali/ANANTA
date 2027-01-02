// Registration is enabled only by the hosted single-file build, never in Vite
// development or when opening the portable HTML from disk.
let status = "Offline-ready build not active";
let started = false;
function setStatus(value: string) {
  status = value;
  const node = document.querySelector("#offline-status");
  if (node) node.textContent = status;
}
export const offlineStatus = () => status;
export async function prepareOffline() {
  if (started) return;
  started = true;
  if (!document.querySelector('meta[name="ananta-offline"]')) return;
  if (!("serviceWorker" in navigator) || !window.isSecureContext) {
    setStatus("Offline caching is unavailable in this browser");
    return;
  }
  setStatus("Preparing offline play…");
  try {
    const url = new URL("./sw.js", document.baseURI);
    const existing = await navigator.serviceWorker.getRegistration(document.baseURI);
    if (existing?.active) {
      setStatus("Ready to play offline");
      if (!navigator.onLine) return;
    }
    const reg = await navigator.serviceWorker.register(url, { updateViaCache: "none" });
    const installing = reg.installing;
    installing?.addEventListener("statechange", () => {
      if (installing.state === "redundant" && !reg.active)
        setStatus("Offline download incomplete. Reopen while connected to retry.");
    });
    // ready only resolves after the worker successfully pre-caches its game.
    await navigator.serviceWorker.ready;
    if (reg.active) setStatus("Ready to play offline");
  } catch {
    const existing = await navigator.serviceWorker.getRegistration(document.baseURI).catch(() => undefined);
    setStatus(existing?.active ? "Ready to play offline" :
      "Offline download unavailable. Reopen while connected to retry.");
  }
}
