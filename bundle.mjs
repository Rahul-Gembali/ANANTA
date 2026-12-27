import fs from "node:fs";
const read = (p) => fs.readFileSync("dist/" + p, "utf8");
let doc = read("index.html")
  .replace(
    /<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/,
    (_, path) => "<style>" + read(path) + "</style>",
  )
  .replace(
    /<script type="module"[^>]+src="([^"]+)"[^>]*><\/script>/,
    (_, path) =>
      '<script type="module">' +
      read(path).replaceAll("</script", "<\\/script") +
      "</script>",
  );
if (doc.includes('src="./assets') || doc.includes('href="./assets'))
  throw Error("Unexpected external dependency");
for (let pkg of [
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
      .readFileSync("node_modules/" + pkg + "/LICENSE", "utf8")
      .replaceAll("--", "—") +
    " -->";
doc +=
  "\n<!-- " +
  fs.readFileSync("ASSETS.md", "utf8").replaceAll("--", "—") +
  " -->";
fs.writeFileSync("dist/ananta-arcade.html", doc);
fs.mkdirSync("docs", { recursive: true });
fs.writeFileSync("docs/index.html", doc);
fs.writeFileSync("docs/.nojekyll", "");
