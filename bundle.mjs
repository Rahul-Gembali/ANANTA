import fs from "node:fs";
const read = (p) => fs.readFileSync("dist/" + p, "utf8");
let modulePath;
let doc = read("index.html")
  .replace(
    /<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/,
    (_, path) => "<style>" + read(path) + "</style>",
  )
  // Let the splash paint as the rest of the single-file game streams in.
  .replace(
    /<script type="module"[^>]+src="([^"]+)"[^>]*><\/script>/,
    (_, path) => {
      modulePath = path;
      return "";
    },
  );
if (!modulePath) throw Error("Game entry missing");
doc = doc.replace(
  "</body>",
  () =>
    '<script type="module">' +
    read(modulePath).replaceAll("</script", "<\\/script") +
    "</script>\n</body>",
);
if (doc.includes('src="./assets') || doc.includes('href="./assets'))
  throw Error("Unexpected external dependency");
for (let pkg of [
  "meshoptimizer",
  "three",
  "fflate",
  "@fontsource/barlow-condensed",
  "@fontsource/space-grotesk",
  "@fontsource/noto-sans-devanagari",
])
  doc +=
    "\n<!-- " +
    pkg +
    "\n" +
    fs
      .readFileSync(
        "node_modules/" +
          pkg +
          (pkg === "meshoptimizer" ? "/LICENSE.md" : "/LICENSE"),
        "utf8",
      )
      .replaceAll("--", "—") +
    " -->";
doc +=
  "\n<!-- " +
  fs.readFileSync("ASSETS.md", "utf8").replaceAll("--", "—") +
  " -->";
const withSize = (html) => html.replace(
  'name="game-bytes" content="0000000000"',
  'name="game-bytes" content="' +
    String(Buffer.byteLength(html)).padStart(10, "0") +
    '"',
);
// The hosted game uses public icon files and a manifest for home-screen
// installation. The downloadable HTML stays self-contained without a manifest
// or relative icon requests.
const portable = doc
  .replace(/<link rel="manifest"[^>]*>/, "")
  .replace(/href="(?:\.\/|\/)?branding\/([^"]+)"/g, (_, name) => {
    const mime = name.endsWith(".svg") ? "image/svg+xml" : "image/png";
    return 'href="data:' + mime + ';base64,' +
      fs.readFileSync("dist/branding/" + name).toString("base64") + '"';
  });
fs.writeFileSync("dist/ananta-arcade.html", withSize(portable));
fs.mkdirSync("docs", { recursive: true });
fs.writeFileSync("docs/index.html", withSize(doc));
fs.cpSync("dist/branding", "docs/branding", { recursive: true });
fs.copyFileSync("dist/manifest.webmanifest", "docs/manifest.webmanifest");
fs.writeFileSync("docs/.nojekyll", "");
