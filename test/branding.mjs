import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const live = "https://rahul-gembali.github.io/ananta-arcade/";
const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
function sizes(name) {
  const data = readFileSync(join("public/branding", name));
  assert.equal(data.subarray(1, 4).toString(), "PNG");
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
}
function jpegSize(data) {
  assert.equal(data.readUInt16BE(0), 0xffd8);
  let i = 2;
  while (i < data.length) {
    assert.equal(data[i++], 0xff);
    const kind = data[i++];
    const length = data.readUInt16BE(i);
    if ([0xc0, 0xc1, 0xc2].includes(kind)) {
      return [data.readUInt16BE(i + 5), data.readUInt16BE(i + 3)];
    }
    i += length;
  }
  throw Error("No JPEG size marker");
}

test("app manifest loads under a GitHub Pages repository path and launcher icons are square", () => {
  const url = new URL("manifest.webmanifest", live);
  for (const key of ["id", "start_url", "scope"]) assert.equal(new URL(manifest[key], url).href, live);
  assert.equal(manifest.name, "Ananta Arcade");
  assert.equal(manifest.short_name, "Ananta");
  assert.equal(manifest.display, "standalone");
  for (const icon of manifest.icons) {
    const size = Number(icon.sizes.split("x")[0]);
    assert.equal(new URL(icon.src, url).href, live + "branding/" + icon.src.split("/").pop());
    assert.deepEqual(sizes(icon.src.split("/").pop()), [size, size]);
  }
  assert.ok(manifest.icons.some((x) => x.sizes === "512x512" && x.purpose.includes("maskable")));
  assert.deepEqual(sizes("favicon-32.png"), [32, 32]);
  assert.deepEqual(sizes("apple-touch-icon.png"), [180, 180]);
});

test("hosted share image uses a public absolute URL, correct JPEG size and static metadata", () => {
  const image = readFileSync("public/branding/share-card.jpg");
  assert.deepEqual(jpegSize(image), [1200, 630]);
  assert.ok(image.length < 300_000);
  for (const path of ["index.html", "docs/index.html"]) {
    const head = readFileSync(path, "utf8").split("</head>")[0];
    assert.ok(head.includes('<meta property="og:image" content="' + live + 'branding/share-card.jpg"'));
    assert.ok(head.includes('<meta property="og:image:width" content="1200"'));
    assert.ok(head.includes('<meta property="og:image:height" content="630"'));
    assert.ok(head.includes('<meta name="twitter:card" content="summary_large_image"'));
    assert.match(head, /rel="manifest" href="(?:\.\/|\/)manifest\.webmanifest"/);
  }
  assert.deepEqual(image, readFileSync("docs/branding/share-card.jpg"));
  for (const file of ["favicon.svg", "favicon-32.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png"]) {
    assert.deepEqual(readFileSync("public/branding/" + file), readFileSync("docs/branding/" + file));
  }
  assert.deepEqual(readFileSync("public/manifest.webmanifest"), readFileSync("docs/manifest.webmanifest"));
});
