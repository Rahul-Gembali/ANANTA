import * as T from "three/webgpu";
export { T };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const boxGeo = new T.BoxGeometry(),
  rodGeo = new T.CylinderGeometry(1, 1, 1, 10),
  leafGeo = new T.IcosahedronGeometry(1, 0);
export const basic = (color: any, extra = {}) =>
  new T.MeshBasicMaterial({ color, ...extra });
export const metal = (color: any, r = 0.4, m = 0.3) =>
  new T.MeshStandardMaterial({
    color,
    roughness: r,
    metalness: m,
    side: T.DoubleSide,
  });
export function place(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  mat: T.Material,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = 1,
  sz = 1,
) {
  let m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}
export const box = (p, m, x, y, z, w, h, d) =>
  place(p, boxGeo, m, x, y, z, w, h, d);
export const rod = (p, m, x, y, z, r, h) =>
  place(p, rodGeo, m, x, y, z, r, h, r);
export function shape(points: number[][], indices?: number[], uv?: number[]) {
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points.flat(), 3));
  if (indices) g.setIndex(indices);
  if (uv) g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
export function sheet(rows: number[][][]) {
  let ix = [],
    n = rows[0].length;
  for (let j = 1; j < rows.length; j++)
    for (let i = 1; i < n; i++) {
      let k = j * n + i;
      ix.push(k - n - 1, k - n, k, k - n - 1, k, k - 1);
    }
  return shape(rows.flat(), ix);
}
export function line(p, m, pts: number[][], r = 0.012, curve = false) {
  let path = curve
    ? new T.CatmullRomCurve3(pts.map((q) => V(...q)))
    : new T.LineCurve3(V(...pts[0]), V(...pts[1]));
  return place(
    p,
    new T.TubeGeometry(path, curve ? pts.length * 4 : 1, r, 6, false),
    m,
  );
}
export function canvas(w, h, draw: (c: CanvasRenderingContext2D) => void) {
  let el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d", { willReadFrequently: true }));
  return el;
}
export function tex(el: HTMLCanvasElement) {
  let t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
export function decal(
  p,
  str,
  w,
  h,
  x,
  y,
  z,
  bg = "#f6eddd",
  ink = "#111928",
  size = 78,
) {
  let t = tex(
    canvas(512, 128, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 512, 128);
      c.font = "bold " + size + 'px "Noto Sans Devanagari", sans-serif';
      c.textAlign = "center";
      c.fillStyle = ink;
      c.fillText(str, 256, 92, 495);
    }),
  );
  return place(
    p,
    new T.PlaneGeometry(w, h),
    basic(0xffffff, { map: t, transparent: true, side: T.DoubleSide }),
    x,
    y,
    z,
  );
}
const patch = new T.PlaneGeometry(1, 1);
patch.userData.keep = true;
let shadowMat: T.MeshBasicMaterial;
export function shade(p, w, h, y = 0.018) {
  if (!shadowMat) {
    let map = tex(
      canvas(128, 128, (c) => {
        let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, "#000f");
        g.addColorStop(0.55, "#000c");
        g.addColorStop(1, "#0000");
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
      }),
    );
    shadowMat = basic(0x15121e, { map, transparent: true, depthWrite: false });
    shadowMat.userData.keep = true;
  }
  const m = place(p, patch, shadowMat, 0, y, 0, w, h, 1);
  m.rotation.x = -Math.PI / 2;
  return m;
}
export function clean(root: T.Object3D) {
  let mats = new Set<T.Material>(),
    geos = new Set<T.BufferGeometry>();
  root.traverse((m: any) => {
    if (!m.isMesh) return;
    if ((m as any).isInstancedMesh) (m as any).dispose();
    if (
      !m.geometry.userData.keep &&
      ![boxGeo, rodGeo, leafGeo].includes(m.geometry as any)
    )
      geos.add(m.geometry);
    for (let mat of [m.material].flat()) if (!mat.userData.keep) mats.add(mat);
  });
  for (let g of geos) g.dispose();
  for (let m of mats) {
    if (!(m as any).map?.userData.keep) (m as any).map?.dispose();
    m.dispose();
  }
  root.removeFromParent();
}
