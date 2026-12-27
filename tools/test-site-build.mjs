import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("unchanged content is reproducible across checkouts; new notes reach all indexes", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "site-build-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = (name) => path.join(root, name);
  await mkdir(file("notes"));
  await writeFile(file("index.html"), "<title>Home</title>");
  await writeFile(file("CNAME"), "example.org\n");
  const addNote = (date) => writeFile(file(`notes/${date}-note.html`),
    `<title>Test</title><meta name="note-date" content="${date}">`);
  const build = async (tz) => {
    for (const name of ["build-notes-index.mjs", "build-sitemap.mjs"]) {
      execFileSync(process.execPath, [fileURLToPath(new URL(name, import.meta.url))],
        { cwd: root, env: { ...process.env, TZ: tz } });
    }
    return Promise.all(["notes/notes-index.json", "notes/notes-index.js", "sitemap.xml", "robots.txt"]
      .map((name) => readFile(file(name), "utf8")));
  };
  await addNote("2024-01-01");
  const before = await build("Asia/Shanghai");
  await utimes(file("index.html"), 1, 1);
  await utimes(file("notes/2024-01-01-note.html"), 1, 1);
  assert.deepEqual(await build("America/Los_Angeles"), before);
  await addNote("2025-01-01");
  const [json, script, sitemap] = await build("UTC");
  assert.deepEqual(JSON.parse(json).items.map((item) => item.date), ["2025-01-01", "2024-01-01"]);
  assert.equal(script, `window.NOTES_INDEX = ${json.trimEnd()};\n`);
  assert.match(sitemap, /https:\/\/example\.org\/notes\/2025-01-01-note\.html/);
});

test("static pages follow shared data and notes without a browser or network", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "static-pages-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = (name) => path.join(root, name);
  const read = (name) => readFile(file(name), "utf8");
  const pages = [
    "index.html", "selected/index.html", "ongoing/index.html", "projects/index.html",
    "notes/index.html", "2024/index.html", "2024/404.html", "2025/index.html", "2025/404.html",
  ];
  const scripts = ["build-site", "validate-notes", "build-notes-index", "build-pages", "build-sitemap", "github-activity"];
  for (const name of [...pages, "styles.css", ...scripts.map((s) => `tools/${s}.mjs`)]) {
    await mkdir(path.dirname(file(name)), { recursive: true });
    await copyFile(new URL(`../${name}`, import.meta.url), file(name));
  }
  await mkdir(file("assets/data"), { recursive: true });
  const setCalendar = (level) => writeFile(file("assets/data/github-activity.json"),
    JSON.stringify({ through: "2026-08-09", levels: "0".repeat(364) + level }));
  await setCalendar(0);
  const data = {
    editorialDate: "2026-01-01",
    selectedResearch: [{
      title: "A & B", authors: ["A", "B"], image: "assets/beam.png", alt: "Beam",
      venue: "Journal", summary: "Summary", actions: [{ label: "Demo", icon: "play", href: "2024/#demo" }],
    }],
    ongoingResearch: [],
    projectItems: [],
  };
  const setData = () => writeFile(file("assets/data/site-data.js"), `module.exports = ${JSON.stringify(data)};`);
  await setData();
  const build = () => execFileSync(process.execPath, ["tools/build-site.mjs"], { cwd: root, stdio: "pipe" });
  build();
  const initial = await read("index.html");
  assert.match(initial, /<style>.*@font-face/);
  assert.match(initial, /datetime="2026-01-01"/);
  assert.match(initial, /0 active days in the past year/);
  assert.match(initial, /No notes available yet/);
  assert.match(initial, /A &amp; B/);
  assert.match(initial, /href="2024\/#demo"/);
  assert.match(await read("selected/index.html"), /href="\.\.\/2024\/#demo"/);

  data.selectedResearch[0].title = "Revised";
  await setData();
  await setCalendar(4);
  for (let i = 1; i <= 7; i++) {
    const name = `note-${i}.html`;
    await writeFile(file("notes/" + name), `<title>Note ${i} & test</title>
      <meta name="note-date" content="2026-04-0${i}">
      <meta name="note-tags" content="beams, simulation">
      <link rel="canonical" href="https://5imcs.com/notes/${name}">
      ${i === 1 ? '<meta name="note-pinned" content="1"><meta name="note-pin-order" content="1">' : ""}`);
  }
  build();
  const result = await Promise.all(pages.map(read));
  const [home, selected, , projects, listing] = result;
  for (const page of result) {
    assert.match(page, /class="nav-links"/);
    assert.doesNotMatch(page, /src="[^"]*(?:site-data|site-render|notes-index)\.js"/);
  }
  for (const page of [home, selected]) assert.match(page, /<h3>Revised /);
  for (const page of [home, projects]) {
    assert.match(page, /1 active day in the past year/);
    assert.doesNotMatch(page, /ghchart\.rshah\.org/);
  }
  assert.match(home, /datetime="2026-04-07"/);
  assert.equal(home.match(/class="note-row"/g).length, 6);
  assert.match(home, /note-1\.html[\s\S]*note-7\.html/);
  assert.match(home, /Note 7 &amp; test/);
  assert.doesNotMatch(home, /note-2\.html/);
  assert.equal(listing.match(/class="note-row"/g).length, 7);
  assert.match(listing, /data-tags="beams simulation"/);
  assert.match(listing, /href="\.\.\/notes\/note-2\.html"/);
  build();
  assert.deepEqual(await Promise.all(pages.map(read)), result);
  await writeFile(file("index.html"), home.replace("<!-- /build:notes -->", ""));
  assert.throws(build, /expected one pair of notes markers/);
});
