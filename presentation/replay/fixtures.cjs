"use strict";

// Artificial clocks deliberately disagree. Neither digest encodes a person or a case.
const up = "aabbccdd11223344";
const back = "5533442211ccbbaa";
function sample(node) {
  const root = node === 1;
  const rows = [];
  function add(event, side, code, ref = "", port = -1, ms = -1) {
    const seq = rows.length + 1;
    rows.push({
      v: 1, session: "aa000000-00" + node, node, size: 3, mode: root ? "auto_ble" : "auto_hop",
      seq, wall: 1700000000000 + node * 43200000 + seq * 11, t: 10000 * node + seq * 11,
      event, side, code, ms, ref, port, slot: ref ? 0 : -1, battery: 95
    });
  }
  add("start", "app", "ok");
  if (root) add("status", "app", "desk_ready");
  else add("route", "app", "depth_" + node);
  add("receive", "in", "ok", up, 0);
  if (root) {
    add("send", "in", "queued", up, 2);
    add("notify", "in", "notify_0", up, -1, 11);
    add("reply", "in", "ok", back, 2);
  } else {
    add("send", "out", "offer", up, 0);
    add("write", "out", "ok", up, -1, 11);
    add("reply", "out", "ok", back, 0);
  }
  add("return", "in", "queued", back, 0);
  add("notify", "in", "notify_0", back, -1, 11);
  return rows;
}
const encode = rows => rows.map(row => JSON.stringify(row) + "\n").join("");
module.exports = { sample, encode };
if (require.main === module) {
  for (const n of [1, 2, 3]) {
    require("node:fs").writeFileSync(__dirname + "/fictiv-t" + n + ".jsonl", encode(sample(n)), { flag: "wx" });
  }
}
