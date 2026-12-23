import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { projects, architectureUrl } from "../portfolio/projects.mjs";
import { examples } from "../portfolio/examples.mjs";

const root = new URL("../portfolio/", import.meta.url);
const html = readFileSync(new URL("index.html", root), "utf8");

test("each tab has a distinct interactive example, a working local image and a public destination", () => {
  assert.equal(projects.length, 6);
  assert.deepEqual(
    projects.map((p) => p.id),
    ["settle", "guide", "roomedit", "motorlist", "copilot", "planner"],
  );
  const order = [...html.matchAll(/id="tab-([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(
    order,
    projects.map((p) => p.id),
  );
  assert.deepEqual(
    Object.keys(examples),
    projects.map((p) => p.id),
  );
  for (const p of projects) {
    assert.ok(html.includes('id="tab-' + p.id + '"'));
    assert.equal(typeof examples[p.id], "function");
    assert.match(p.repo, /^[a-z-]+$/);
    assert.match(p.notes, /^[\w-]+\.md$/);
    if (p.id === "guide") assert.equal(p.demo, "#lab/eval");
    else if (p.id === "roomedit") assert.equal(p.demo, "");
    else assert.match(p.demo, /^\?(tour=1|fees=1000#DEMO-001)$/);
    const bytes = readFileSync(new URL("assets/" + p.image, root));
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.ok(bytes.length > 10000);
  }
});
test("the shared preview and local font remain part of the static build", () => {
  assert.match(
    html,
    /amit-dommeti\.github\.io\/amit-dommeti\/assets\/portfolio\.jpg/,
  );
  for (const path of [
    "assets/portfolio.jpg",
    "assets/dm-sans.ttf",
    "assets/OFL.txt",
    "assets/mark.svg",
    "assets/settle.svg",
    "assets/guide.svg",
    "assets/roomedit.svg",
    "assets/rav4.svg",
  ]) {
    assert.ok(readFileSync(new URL(path, root)).length > 0);
  }
});

test("Roomedit includes the studio, the interactive nook and all nine local images", () => {
  const readme = readFileSync(new URL("../README.md", root), "utf8");
  const card = readFileSync(new URL("card.html", root), "utf8");
  const room = projects.find((p) => p.id === "roomedit");
  assert.ok(
    readme.includes("https://amit-dommeti.github.io/" + room.repo + "/"),
  );
  assert.ok(
    readme.includes("https://amit-dommeti.github.io/amit-dommeti/#" + room.id),
  );
  assert.ok(readme.includes("/" + room.repo + "/main/docs/images/studio.jpg"));
  assert.ok(card.includes(room.name));
  const images = ["study"];
  for (let i = 1; i <= 4; i++) images.push("chair-" + i, "lamp-" + i);
  for (const image of images) {
    const bytes = readFileSync(new URL("assets/" + image + ".webp", root));
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    assert.ok(bytes.length > 10000);
  }
});

test("Settle is selected before hydration and links to the demo, film and mix lab", () => {
  const [music] = projects;
  const demo = "https://amit-dommeti.github.io/settle/";
  assert.match(html, /aria-labelledby="tab-settle"/);
  assert.match(html, /<body data-project="settle">/);
  assert.match(html, /id="tab-settle"[^>]*aria-selected="true"/);
  assert.equal(html.match(/aria-selected="true"/g).length, 1);
  assert.ok(html.replace(/\s+/g, " ").includes(music.story));
  assert.ok(html.includes(music.question));
  assert.equal(music.notes, "model.md");
  for (const path of [music.demo, "film.html", "film.html#lab"]) {
    assert.ok(html.includes('href="' + demo + path + '"'));
  }
  const client = readFileSync(new URL("app.mjs", root), "utf8");
  assert.ok(client.includes('$("film").hidden = $("lab").hidden = !music'));
});

test("the guide remains one tab away with its original evaluation lab", () => {
  const readme = readFileSync(new URL("../README.md", root), "utf8");
  const card = readFileSync(new URL("card.html", root), "utf8");
  const guide = projects[1];
  const url = "https://amit-dommeti.github.io/" + guide.repo + "/" + guide.demo;
  assert.ok(readme.includes(url));
  for (const page of [html, readme, card]) assert.ok(page.includes(guide.name));
  assert.match(html, /id="tab-guide"[^>]*aria-selected="false"/);
});

test("the sync script includes all three Settle analysis modules", () => {
  const sync = readFileSync(
    new URL("../scripts/sync-projects.mjs", root),
    "utf8",
  );
  for (const file of ["analysis.mjs", "model.mjs", "weights.mjs"]) {
    assert.ok(sync.includes('"settle/src/' + file + '": "lib/' + file + '"'));
    assert.ok(readFileSync(new URL("lib/" + file, root)).length > 0);
  }
});

test("every product has a changelog link on both portfolio surfaces", () => {
  const readme = readFileSync(new URL("../README.md", root), "utf8");
  const client = readFileSync(new URL("app.mjs", root), "utf8");
  assert.ok(html.includes('id="changes"'));
  assert.ok(
    client.includes(
      '$("changes")' + '.href = repo + "/blob/main/CHANGELOG.md"',
    ),
  );
  for (const { repo } of projects)
    assert.ok(
      readme.includes(
        "https://github.com/amit-dommeti/" + repo + "/blob/main/CHANGELOG.md",
      ),
    );
});

test("every project's architecture link matches the public GitHub index", () => {
  const readme = readFileSync(new URL("../README.md", root), "utf8");
  const client = readFileSync(new URL("app.mjs", root), "utf8");
  assert.ok(html.includes('id="architecture"'));
  assert.ok(client.includes('$("architecture").href = architectureUrl(p)'));
  assert.equal(new Set(projects.map(architectureUrl)).size, projects.length);
  for (const project of projects) {
    assert.ok(readme.includes("(" + architectureUrl(project) + ")"));
    assert.ok(
      architectureUrl(project).includes(
        "/" + project.repo + "/blob/main/docs/",
      ),
    );
  }
});

test("a new project count refreshes the tab list, examples and layout together", () => {
  const client = readFileSync(new URL("app.mjs", root), "utf8");
  const version = html.match(/app\.mjs(\?v=\d+\.\d+)"/)[1];
  assert.ok(version.startsWith("?v=" + projects.length + "."));
  const examples = readFileSync(new URL("examples.mjs", root), "utf8");
  const instrument = readFileSync(new URL("instrument.mjs", root), "utf8");
  assert.ok(examples.includes("./instrument.mjs" + version));
  assert.ok(instrument.includes("./lib/analysis.mjs" + version));
  for (const file of ["./app.mjs", "./styles.css"])
    assert.ok(html.includes(file + version));
  for (const file of ["./projects.mjs", "./examples.mjs"])
    assert.ok(client.includes(file + version));
});
