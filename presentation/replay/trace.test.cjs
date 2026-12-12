"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { sample, encode } = require("./fixtures.cjs");
const { read, project } = require("./trace.js");
const logs = (...rows) => read(rows.map(encode));
const edges = frame => project(frame).steps.filter(s => s.from).map(s => [s.from, s.node]);
const forward = [[3, 2], [2, 1]];

test("three automatic labels, two distinct frames, no claims at either endpoint", () => {
  const { frames, gaps } = logs(sample(1), sample(3), sample(2));
  assert.equal(gaps, 0);
  assert.equal(frames.length, 2);
  assert.deepEqual(edges(frames[0]), forward);
  assert.deepEqual(edges(frames[1]), [[1, 2], [2, 3]]);
  assert.ok(project(frames[1]).steps.every(s => s.blue));
  assert.deepEqual(project(frames[0]).steps.map(s => s.r.t), [30033, 20033, 10033]);
  assert.ok(!JSON.stringify(frames).includes("aabbccdd"));
  assert.ok(!JSON.stringify(frames).includes("1700000000000"));
});

test("one log, two logs, missing middle, actual shortcut and relabeled root", () => {
  assert.deepEqual(edges(logs(sample(2)).frames[0]), []);
  assert.deepEqual(edges(logs(sample(1), sample(2)).frames[0]), [[2, 1]]);
  assert.deepEqual(edges(logs(sample(1), sample(3)).frames[0]), []);
  const short = sample(3);
  short[1].code = "depth_2";
  assert.deepEqual(edges(logs(sample(1), short).frames[0]), [[3, 1]]);
  const alternate = sample(1).map(r => ({ ...r, node: 2 }));
  assert.deepEqual(edges(logs(alternate, short).frames[0]), [[3, 2]]);
});

test("offers and queue acceptance do not stand in for delivery", () => {
  const sender = sample(2).slice(0, 4);
  assert.deepEqual(edges(logs(sender, sample(1)).frames[0]), []);
  const receiver = sample(1).slice(0, -1);
  assert.deepEqual(edges(logs(sample(2), receiver).frames[1]), []);
  const onlyQueue = logs([sample(1)[6]]);
  assert.equal(project(onlyQueue.frames[0]).steps[0].node, null);
  assert.equal(onlyQueue.gaps, 1);
  assert.equal(logs(sample(2).slice(0, 2)).frames.length, 0);
});

test("lost GATT response clears route evidence, without adding a frame", () => {
  const hop = sample(2);
  hop.splice(2, 0, { ...hop[1], side: "in", event: "error", code: "response_lost" });
  hop.forEach((r, i) => { r.seq = i + 1; });
  const result = logs(hop, sample(1));
  assert.equal(result.frames.length, 2);
  assert.deepEqual(edges(result.frames[0]), []);
});

test("sequence break, missing depth, time regression and retransmission leave the line dark", () => {
  for (const change of [
    rows => rows.splice(1, 1),
    rows => rows[4].seq++,
    rows => rows[4].t = 50,
    rows => rows.push({ ...rows[2], seq: 6, t: 50000 })
  ]) {
    const rows = sample(2).slice(0, 5);
    change(rows);
    assert.deepEqual(edges(logs(sample(1), rows).frames[0]), []);
  }
});

test("duplicate exports, collisions, separate slots, modes and restarts", () => {
  const a = sample(2);
  const b = sample(1);
  const same = logs(a, b, b);
  assert.equal(same.duplicates, b.length);
  assert.deepEqual(edges(same.frames[0]), [[2, 1]]);
  assert.throws(() => logs(a, [{ ...a[0], t: 0 }]), /contradictorii/);
  const otherSession = a.map(r => ({ ...r, session: "aa222222-333" }));
  assert.deepEqual(edges(logs(a, otherSession, b).frames[0]), []);
  const otherSlot = a.map(r => ({ ...r, slot: r.ref ? 1 : -1, port: r.port === 0 ? 1 : -1 }));
  assert.equal(logs(b, otherSlot).frames.length, 4);
  const fixed = a.filter(r => r.event !== "route").map(r => ({ ...r, mode: "hop" }));
  assert.equal(logs(b, fixed).frames.length, 4);
});

test("fixed numbering and echo legs use the actual ports", () => {
  const hop = sample(2).filter(r => r.event !== "route")
    .map(r => ({ ...r, node: 1, size: 2, mode: "hop" }));
  const loop = sample(1).slice(0, 5).filter(r => r.event !== "status")
    .map(r => ({ ...r, node: 2, size: 2, mode: "loop", event: r.event === "send" ? "return" : r.event }));
  for (const r of hop.slice(4)) {
    r.ref = hop[1].ref;
    if (r.port !== -1) r.port = 2;
  }
  const f = logs(loop, hop).frames[0];
  assert.deepEqual(project(f).order, [1, 2, 3]);
  assert.deepEqual(edges(f), [[1, 2], [2, 1]]);
  assert.ok(project(f).steps.every(s => !s.blue));
});

test("strict technical vocabulary, truncated records, duplicate keys and size bounds", () => {
  const line = encode(sample(1).slice(0, 1));
  assert.throws(() => read([]));
  assert.throws(() => read(Array(4).fill(line)));
  assert.throws(() => read([line.trim()]));
  assert.throws(() => read([line.replace("{", '{"v":1,')]));
  for (const patch of [{ name: "test" }, { session: "test" }, { event: "alert" },
    { t: null }, { v: 2 }, { side: "out" }, { ref: "bad" }, { seq: 3 }]) {
    assert.throws(() => logs([{ ...sample(1)[0], ...patch }]), /F1 · L1/);
  }
  assert.throws(() => logs([{ ...sample(1)[5], port: 0 }]));
});
