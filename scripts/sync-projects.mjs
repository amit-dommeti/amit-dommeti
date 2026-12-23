// Run with the six project repositories cloned next to this repository.
// Only the listed public components are part of the standalone portfolio.
import { copyFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const root = new URL("../", import.meta.url);
const target = new URL("portfolio/", root);
const source = (path) => new URL("../" + path, root);
const modules = {
  "fintech-ai-native-pm-guide/docs/images/guide.jpg": "assets/guide.jpg",
  "fintech-ai-native-pm-guide/app/assets/mark.svg": "assets/guide.svg",
  "fintech-ai-native-pm-guide/app/core/eval.mjs": "lib/eval.mjs",
  "roomedit/docs/images/studio.jpg": "assets/roomedit.jpg",
  "roomedit/src/chairs.mjs": "lib/chairs.mjs",
  "roomedit/src/lamps.mjs": "lib/lamps.mjs",
  "roomedit/assets/mark.svg": "assets/roomedit.svg",
  "roomedit/assets/study.webp": "assets/study.webp",
  "motorlist/docs/images/shortlist.jpg": "assets/shortlist.jpg",
  "settle/docs/images/night-shift.jpg": "assets/night-shift.jpg",
  "relationship-copilot/docs/images/demo.jpg": "assets/demo.jpg",
  "idea-to-app-agent/docs/images/scope-cuts.jpg": "assets/scope-cuts.jpg",
  "settle/assets/mark.svg": "assets/settle.svg",
  "motorlist/src/market.js": "lib/market.mjs",
  "motorlist/src/fixtures.js": "lib/inventory.mjs",
  "settle/src/analysis.mjs": "lib/analysis.mjs",
  "settle/src/model.mjs": "lib/model.mjs",
  "settle/src/weights.mjs": "lib/weights.mjs",
  "settle/src/fixtures.mjs": "lib/loops.mjs",
  "settle/src/mapping.mjs": "lib/notes.mjs",
  "settle/src/graphics.mjs": "lib/graphics.mjs",
  "settle/assets/dm-sans.ttf": "assets/dm-sans.ttf",
  "settle/assets/OFL.txt": "assets/OFL.txt",
  "relationship-copilot/web/draft-check.js": "lib/review.mjs",
  "idea-to-app-agent/public/plan.js": "lib/plan.mjs",
  "idea-to-app-agent/public/example.js": "lib/example.mjs",
};
for (const piece of ["chair", "lamp"]) {
  for (let i = 1; i <= 4; i++) {
    const asset = `assets/${piece}-${i}.webp`;
    modules["roomedit/" + asset] = asset;
  }
}
for (const [src, dest] of Object.entries(modules)) {
  copyFileSync(source(src), new URL(dest, target));
}

// Reuse the car component, rendered at build time so no React runtime ships.
const require = createRequire(source("motorlist/package.json"));
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { code } = require("esbuild").transformSync(
  (await import("node:fs")).readFileSync(
    source("motorlist/src/Vehicle.jsx"),
    "utf8",
  ),
  { loader: "jsx", format: "cjs", jsx: "automatic" },
);
const output = { exports: {} };
const compile = new Function("module", "exports", "require", code);
compile(output, output.exports, require);
const art = renderToStaticMarkup(
  React.createElement(output.exports.default, {
    car: { model: "RAV4", paint: "Blue" },
  }),
);
const svg = art
  .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')
  .replace("0 0 640 390", "40 70 570 270")
  .replace(/<rect width="640" height="390"[^>]*><\/rect>/, "")
  .replace(/<path d="M0 255 H640[^>]*><\/path>/, "");
if (!svg.includes("Blue RAV4") || svg.includes("M0 255 H640"))
  throw Error("Review the source illustration.");
writeFileSync(new URL("assets/rav4.svg", target), svg + "\n");
