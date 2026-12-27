// Input directory contains gzip-packed quantized records (see ASSETS.md).
// Prefix each stream with its length. Align vertices for Meshopt without
// changing attributes or welding UV seams. The decoder validates every mesh.
import { MeshoptEncoder as E, MeshoptDecoder as D } from "meshoptimizer";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
await Promise.all([E.ready, D.ready]);
function u32(...numbers) {
  const b = Buffer.alloc(numbers.length * 4);
  numbers.forEach((v, i) => b.writeUInt32LE(v, i * 4));
  return b;
}
for (const [name, size, count] of [
  ["traffic", 13, 18],
  ["vayu", 9, 0],
  ["grove", 10, 2],
  ["sports", 13, 2],
]) {
  const input = readFileSync(process.argv[2] + "/" + name + ".bin");
  const data = gunzipSync(input);
  let n = 0,
    meshes = 0;
  const parts = [Buffer.from("AM01"), u32(data.length)];
  while (n < data.length) {
    const h = size === 9 ? 9 : 4;
    const v = h === 9 ? data.readUInt32LE(n + 1) : data.readUInt16LE(n),
      c = h === 9 ? data.readUInt32LE(n + 5) : data.readUInt16LE(n + 2);
    const header = data.subarray(n, n + h);
    n += h;
    const stride = Math.ceil(size / 4) * 4;
    const padded = new Uint8Array(v * stride);
    for (let i = 0; i < v; i++, n += size)
      padded.set(data.subarray(n, n + size), i * stride);
    const indices = Uint8Array.from(data.subarray(n, n + c * 2));
    n += c * 2;
    const verts = E.encodeVertexBuffer(padded, v, stride);
    const tris = E.encodeIndexBuffer(indices, c, 2);
    const check = new Uint8Array(padded.length),
      idx = new Uint8Array(indices.length);
    D.decodeVertexBuffer(check, v, stride, verts);
    D.decodeIndexBuffer(idx, c, 2, tris);
    assert.deepEqual(check, padded);
    const before = new Uint16Array(indices.buffer),
      after = new Uint16Array(idx.buffer);
    for (let i = 0; i < c; i += 3)
      assert.ok(
        [0, 1, 2].some((k) =>
          [0, 1, 2].every((j) => after[i + j] === before[i + ((j + k) % 3)]),
        ),
      );
    parts.push(
      u32(h, size, v, c, verts.length, tris.length),
      header,
      verts,
      tris,
    );
    meshes++;
  }
  assert.equal(n, data.length);
  if (count) assert.equal(count, meshes);
  const packed = gzipSync(Buffer.concat(parts), { level: 9 });
  writeFileSync("src/assets/" + name + ".bin", packed);
  console.log(name, meshes, input.length, packed.length);
}
