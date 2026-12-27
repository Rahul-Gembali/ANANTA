import { MeshoptDecoder } from "meshoptimizer";
import { gunzipSync } from "fflate";
export async function decodeModels(url: string) {
  const [res] = await Promise.all([fetch(url), MeshoptDecoder.ready]);
  if (!res.ok) throw Error("Missing vehicle or plant data");
  const input = gunzipSync(new Uint8Array(await res.arrayBuffer()));
  const d = new DataView(input.buffer, input.byteOffset, input.length);
  let i = 0,
    j = 0;
  function word() {
    i += 4;
    return d.getUint32(i - 4, true);
  }
  if (word() !== 0x31304d41) throw Error("Invalid model format");
  const output = new Uint8Array(word());
  while (i < input.length) {
    const h = word(),
      size = word(),
      v = word(),
      c = word(),
      nv = word(),
      ni = word();
    const stride = Math.ceil(size / 4) * 4,
      vertices = new Uint8Array(v * stride);
    output.set(input.subarray(i, i + h), j);
    i += h;
    j += h;
    MeshoptDecoder.decodeVertexBuffer(
      vertices,
      v,
      stride,
      input.subarray(i, i + nv),
    );
    i += nv;
    for (let k = 0; k < v; k++, j += size)
      output.set(vertices.subarray(k * stride, k * stride + size), j);
    MeshoptDecoder.decodeIndexBuffer(
      output.subarray(j, j + 2 * c),
      c,
      2,
      input.subarray(i, i + ni),
    );
    i += ni;
    j += 2 * c;
  }
  if (i !== input.length || j !== output.length)
    throw Error("Incomplete model");
  return output;
}
