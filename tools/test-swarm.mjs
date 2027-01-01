import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = (file) => readFile(new URL("../notes/" + file, import.meta.url), "utf8");
const source = await read("media/swarm/trajectories.js");
const example = await read("media/swarm/example.js");
const note = await read("2026-12-31-cooperative-encirclement.html");
const initial = note.match(/id="initial-state">(.+?)<\/script>/)[1];
const loader = new URL(note.match(/src="(media\/swarm\/trajectories\.js[^"]*)"/)[1], "https://example.org/notes/");

function client(fetch) {
  const window = { ReadableStream };
  const document = {
    currentScript: { src: loader.href },
    getElementById: () => ({ textContent: initial }),
    createElement: () => ({ remove() {} }),
    head: { append(script) {
      const replay = new URL(script.src);
      assert.ok(loader.searchParams.get("v"));
      assert.equal(replay.searchParams.get("v"), loader.searchParams.get("v"));
      const {mode, seed} = JSON.parse(initial);
      assert.equal(replay.searchParams.get("scene"), `${mode}-${seed}`);
      runInNewContext(example, { window });
      script.onload();
    } },
  };
  runInNewContext(source, { window, document, URL, TextDecoder, fetch, setTimeout, clearTimeout });
  return window.SwarmData;
}

test("the bundled example plays offline with only poses, outcome and sampled thrust", async () => {
  const api = client(() => assert.fail("Unexpected API call"));
  const sample = await api.prefetch();
  assert.deepEqual(Object.keys(sample).sort(), ["duration", "frames", "ok", "thrust"]);
  assert.equal(sample.frames.length, api.duration * api.rate + 1);
  assert.equal(api.initial.boats.length, 12);
  assert.equal(api.initial.mode, "scatter");
  assert.match(note, /<option value="scatter" selected>Random<\/option>/);
  // The public replay rounds coordinates to 0.2 m and headings to whole degrees.
  const first = sample.frames[0];
  const near = (a, b) => assert.ok(Math.abs(a - b) <= 0.101, `${a} does not match ${b}`);
  near(first[0], api.initial.target.x);
  near(first[1], api.initial.target.y);
  api.initial.boats.forEach(({ x, y, psi }, i) => {
    near(first[2 + 3 * i], x);
    near(first[3 + 3 * i], y);
    const angle = first[4 + 3 * i] - psi * 180 / Math.PI;
    assert.ok(Math.abs((angle + 540) % 360 - 180) <= 0.5);
  });
  assert.equal(sample.thrust.length, api.duration * api.thrustRate + 1);
  assert.ok(sample.thrust[0].every(v => v === 0));
  assert.ok(sample.thrust.some(row => row.some(v => v < 0)));
  for (const row of sample.thrust) {
    assert.equal(row.length, api.initial.boats.length * 2);
    assert.ok(row.every(v => Number.isInteger(v) && Math.abs(v) <= 24));
  }
  for (const frame of sample.frames) {
    assert.equal(frame.length, 38);
    assert.ok(frame.every(Number.isFinite));
  }
  let result;
  await api.run(api.initial, new AbortController().signal, clip => { result = clip; });
  assert.ok(result.complete && result.ok);
  assert.equal(result.release, "fleet-1");
});

test("target track markers match the bundled replay at all four times", async () => {
  const api = client(() => assert.fail("Unexpected API call"));
  const { frames } = await api.prefetch();
  const svg = await read("media/swarm/fleet-target.svg");
  const markers = [...svg.matchAll(/data-time="(\d+)" cx="([\d.]+)" cy="([\d.]+)"/g)];
  assert.deepEqual(markers.map(m => +m[1]), [0, 30, 90, 180]);
  // All panels use 42 SVG units for 30 m. SVG y increases southward.
  for (const [, seconds, cx, cy] of markers) {
    const [x, y] = frames[seconds * api.rate];
    assert.ok(Math.abs(cx - markers[0][2] - 1.4 * (x - frames[0][0])) < 0.101);
    assert.ok(Math.abs(cy - markers[0][3] + 1.4 * (y - frames[0][1])) < 0.101);
  }
});

test("split NDJSON, truncation, retry, cached replay and the legacy JSON response", async () => {
  const frames = Array.from({length: 901}, () => Array(17).fill(0));
  const first = JSON.stringify({ start: 0, duration: 180, frames: frames.slice(0, 21) });
  const last = JSON.stringify({ start: 21, duration: 180, frames: frames.slice(21), ok: false, release: "fleet-test" });
  let calls = 0;
  const api = client(async (_url, options) => {
    calls++;
    assert.equal(options.cache, "no-store");
    assert.equal(JSON.parse(options.body).stream, true);
    assert.equal(JSON.parse(options.body).release, true);
    if (calls > 2) return Response.json({ frames, duration: 180, ok: true });
    const bytes = new TextEncoder();
    const stream = new ReadableStream({ start(controller) {
      controller.enqueue(bytes.encode(first.slice(0, 47)));
      controller.enqueue(bytes.encode(first.slice(47) + "\n" + (calls === 1 ? "" : last)));
      controller.close();
    } });
    return new Response(stream, { headers: { "content-type": "application/x-ndjson" } });
  });
  const cfg = { ...api.initial, boats: api.initial.boats.slice(0, 5) };
  const run = async (settings) => {
    const updates = [];
    await api.run(settings, new AbortController().signal, clip => updates.push([clip.frames.length, clip.ok]));
    return updates;
  };
  await assert.rejects(run(cfg), /interrupted/);
  assert.deepEqual(await run(cfg), [[21, undefined], [901, false]]);
  assert.deepEqual(await run(cfg), [[901, false]]);
  await api.run(cfg, new AbortController().signal, clip => assert.equal(clip.release, "fleet-test"));
  assert.equal(calls, 2);
  assert.deepEqual(await run({ ...cfg, seed: cfg.seed + 1 }), [[901, true]]);
  assert.equal(calls, 3);
});

test("thrust follows its own sample clock and missing batches cannot enter the cache", async () => {
  const row = (n) => Array(n).fill(0);
  const frames = Array(901).fill(row(17));
  const thrust = Array(361).fill(row(10));
  let calls = 0;
  const api = client(async (_, { body }) => {
    calls++;
    assert.equal(JSON.parse(body).thrust, true);
    const first = { start: 0, duration: 180, frames: frames.slice(0, 21), thrust: thrust.slice(0, 9) };
    const end = { start: 21, duration: 180, frames: frames.slice(21), ok: true };
    if (calls === 2) end.thrust = thrust.slice(9);
    return new Response([first, end].map(b => JSON.stringify(b)).join("\n"), {
      headers: { "content-type": "application/x-ndjson" },
    });
  });
  const cfg = { ...api.initial, boats: api.initial.boats.slice(0, 5) };
  const updates = [];
  const run = () => api.run(cfg, new AbortController().signal, clip => {
    updates.push([clip.frames.length, clip.thrust.length]);
  });
  await assert.rejects(run(), /thrust/);
  await run();
  await run();
  assert.equal(calls, 2);
  assert.deepEqual(updates, [[21, 9], [21, 9], [901, 361], [901, 361]]);
});
