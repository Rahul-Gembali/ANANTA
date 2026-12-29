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
doc = doc.replace(
  'name="game-bytes" content="0000000000"',
  'name="game-bytes" content="' +
    String(Buffer.byteLength(doc)).padStart(10, "0") +
    '"',
);
fs.writeFileSync("dist/ananta-arcade.html", doc);
fs.mkdirSync("docs", { recursive: true });
fs.writeFileSync("docs/index.html", doc);
fs.writeFileSync("docs/.nojekyll", "");
