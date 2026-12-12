"use strict";

// TraceLog v1. Keep file names, raw input, session IDs, wall clocks and packet
// digests out of the presentation. Only validated technical fields reach the UI.
const Trace = (() => {
  const maxBytes = 2 * (4 * 1024 * 1024 + 65536);
  const fields = "v session node size mode seq wall t event side code ms ref port slot battery".split(" ");
  const codes = new Map(Object.entries({
    "app/start": "ok", "app/stop": "service", "app/route": "depth_[23]",
    "app/status": "loop|desk_ready|desk_wait",
    "in/status": "listen|ready|pending|permission|unsupported|disabled|retry",
    "out/status": "dial|ready|permission|unsupported|disabled|retry",
    "net/status": "wait|ready|retry", "out/signal": "rssi_-(?:[1-9][0-9]?|1[01][0-9]|12[0-7])",
    "in/receive": "ok", "in/send": "queued", "in/reply": "ok", "in/return": "queued",
    "in/release": "freed", "out/release": "ok", "in/connect": "ok", "in/disconnect": "gatt_N",
    "in/drop": "no_peer_or_full|notify_rejected", "in/notify": "notify_0",
    "in/error": "(?:advertise|notify)_(?:N|timeout)|fragment_rejected|response_lost",
    "out/scan": "start", "out/found": "service", "out/connect": "ok", "out/disconnect": "gatt_N",
    "out/discover": "discover_0", "out/subscribe": "subscribe_0", "out/register": "ok",
    "out/write": "ok", "out/error": "gatt_timeout|scan_timeout|service_missing|(?:scan|discover|subscribe|write)_N",
    "out/drop": "offline|queue_full", "out/send": "offer", "out/reply": "ok",
    "net/send": "offer", "net/reply": "ok", "net/drop": "wrong_port"
  }).map(([k, v]) => [k, new RegExp("^(?:" + v.replace("N", "(?:0|-?[1-9][0-9]{0,9})") + ")$")]));
  const integer = (x, min, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x) && x >= min && x <= max;

  function parse(line) {
    // The writer only emits flat records, integers and plain ASCII tokens.
    if (line.length >= 65536 || !/^[ a-zA-Z0-9_{}":,\t-]+$/.test(line) ||
        line.split(":").length !== fields.length + 1) return;
    const r = JSON.parse(line);
    if (!fields.every(k => Object.hasOwn(r, k)) || r.v !== 1 ||
        !integer(r.size, 1, 3) || !integer(r.node, 1, r.size) || !integer(r.seq, 1, 2147483647) ||
        !integer(r.t, 0) || !integer(r.wall, 0) || !integer(r.ms, -1, r.t) ||
        !integer(r.slot, -1, 1) || !integer(r.port, -1, 2) || !integer(r.battery, -1, 100) ||
        ![r.ref, r.session, r.event, r.side, r.mode, r.code].every(x => typeof x === "string") ||
        !/^[0-9a-f]{8}-[0-9a-f]{3}$/.test(r.session) || !/^(?:[0-9a-f]{16})?$/.test(r.ref) ||
        !/^(?:(?:auto_)?(?:hop|loop|ip|usb)|auto_ble)$/.test(r.mode)) return;
    const key = r.side + "/" + r.event;
    const automatic = r.mode.startsWith("auto_");
    const hop = r.mode.endsWith("hop");
    const desk = r.mode === "auto_ble";
    const network = /(?:ip|usb)$/.test(r.mode);
    const step = ["send", "receive", "return", "reply"].includes(r.event);
    const port = step || ["no_peer_or_full", "wrong_port"].includes(r.code);
    const packet = step || ["drop", "write", "notify"].includes(r.event);
    const optional = key === "out/disconnect" || /^(write_|notify_|gatt_timeout)/.test(r.code);
    if (!codes.get(key)?.test(r.code) || (r.seq === 1) !== (r.event === "start") ||
        (automatic ? r.size !== 3 : hop !== (r.node < r.size)) ||
        (r.side === "out" && !hop) || (r.side === "net" && !network) ||
        (r.event === "route" && r.mode !== "auto_hop") || (r.event === "release" && !automatic) ||
        (r.code.startsWith("desk_") && !desk) || (r.code === "loop" && !r.mode.endsWith("loop")) ||
        (!!r.ref !== (r.slot !== -1)) || (packet ? !r.ref : r.ref && !optional) ||
        (port !== (r.port !== -1)) || (step && r.port !== r.slot && r.port !== 2) ||
        (["in/send", "in/reply"].includes(key) && (!desk || r.port !== 2)) ||
        (desk && ["receive", "return"].includes(r.event) && r.port === 2) ||
        (network && step && r.port !== r.slot)) return;
    return r;
  }

  function read(files) {
    if (!files.length || files.length > 3) throw Error("Alege între unul și trei jurnale.");
    const sessions = new Map();
    const nodes = new Set();
    const groups = new Map();
    let gaps = 0, duplicates = 0, blanks = 0;
    files.forEach((text, i) => {
      if (!text || text.length > maxBytes || !text.endsWith("\n"))
        throw Error("Export gol, prea mare sau neterminat. Repetă exportul complet.");
      const lines = text.slice(0, -1).split(/\r?\n/);
      let valid = false;
      lines.forEach((line, j) => {
        if (!line.trim()) { blanks++; return; }
        const source = "F" + (i + 1) + " · L" + (j + 1);
        let row;
        try { row = parse(line.trim()); } catch { /* never expose JSON errors */ }
        if (!row) throw Error(source + " — rând incompatibil cu TraceLog v1.");
        valid = true;
        nodes.add(row.node);
        const id = row.node + "/" + row.session;
        if (!sessions.has(id)) sessions.set(id, {
          number: sessions.size + 1, mode: row.mode, size: row.size, rows: new Map()
        });
        const s = sessions.get(id);
        const prev = s.rows.get(row.seq);
        if (row.mode !== s.mode || row.size !== s.size || (prev && fields.some(k => prev[k] !== row[k])))
          throw Error(source + " — date contradictorii în aceeași sesiune.");
        if (prev) duplicates++;
        else s.rows.set(row.seq, { ...row, source });
      });
      if (!valid) throw Error("Un fișier nu conține evenimente.");
    });

    for (const s of sessions.values()) {
      let last = 0, previousTime = 0, depth = 0, block = 0, routeSource;
      for (const r of [...s.rows.values()].sort((a, b) => a.seq - b.seq)) {
        const auto = r.mode.startsWith("auto_");
        const broken = last + 1 !== r.seq || r.t < previousTime;
        if (broken) gaps++;
        if (broken || ["scan", "error", "disconnect"].includes(r.event) ||
            (r.side === "out" && r.event === "status" && r.code !== "ready") ||
            ["route", "release", "stop"].includes(r.event) || r.code === "pending") {
          block++;
          depth = 0;
          routeSource = undefined;
        }
        if (r.event === "route") {
          depth = Number(r.code.at(-1));
          routeSource = r.source;
        }
        last = r.seq;
        previousTime = r.t;
        if (!r.ref) continue;
        const key = [auto, r.size, r.slot, r.ref].join("/");
        if (!groups.has(key)) groups.set(key, { auto, size: r.size, slot: r.slot, rows: [] });
        groups.get(key).rows.push({
          node: r.node, session: s.number, seq: r.seq, source: r.source, event: r.event, routeSource,
          side: r.side, code: r.code, port: r.port, mode: r.mode, t: r.t, ms: r.ms, block,
          depth: auto ? (r.mode === "auto_hop" ? depth : 1) : r.size + 1 - r.node
        });
      }
    }
    return { frames: [...groups.values()], nodes, gaps, blanks, duplicates };
  }

  // A line on stage means a matched frame at both ends, never a duration.
  // Missing route, retries or competing sessions leave separate observations.
  function project(frame) {
    const rows = frame?.rows || [];
    const order = frame && !frame.auto ? [1, 2, 3] : [3, 2, 1];
    const byNode = new Map(order.map(n => [n, rows.filter(r => r.node === n)]));
    const ranks = new Map();
    let ambiguous = false;
    for (const [node, local] of byNode) {
      if (!local.length) continue;
      const first = local[0];
      if (!first.depth || ranks.has(first.depth) ||
          local.some(r => r.session !== first.session || r.block !== first.block ||
            ["drop", "error", "disconnect"].includes(r.event)) ||
          new Set(local.map(r => r.event)).size !== local.length) ambiguous = true;
      ranks.set(first.depth, node);
    }
    if (frame?.auto && !ambiguous) {
      const unused = order.filter(n => !byNode.get(n).length);
      [3, 2, 1].forEach((depth, i) => { order[i] = ranks.get(depth) || unused.shift(); });
    }
    const arrivals = rows.filter(r => r.event === "receive" || r.event === "reply");
    const steps = arrivals.map(r => {
      const inbound = r.event === "receive";
      const blue = inbound || r.side === "in" ? r.port === 2 : r.port !== 2;
      const neighbor = ranks.get(r.depth + (inbound ? 1 : -1));
      const local = byNode.get(neighbor) || [];
      const start = local.find(e => e.event === (inbound ? "send" : "return") &&
        e.side === (inbound ? "out" : "in") && e.port === r.port);
      const end = local.find(e => e.event === (inbound ? "write" : "notify"));
      const linked = !ambiguous && (inbound || r.side === "out") && start && end && start.seq < end.seq;
      return { node: r.node, from: linked ? neighbor : null, sent: linked ? end : null, blue, r };
    });
    // Group by transport leg. Sequence numbers are only comparable locally.
    steps.sort((a, b) => {
      if (a.node === b.node) return a.r.session - b.r.session || a.r.seq - b.r.seq;
      if (ambiguous) return order.indexOf(a.node) - order.indexOf(b.node);
      const direction = step => step.r.event === "receive" ? 1 : -1;
      return direction(b) - direction(a) || direction(a) * (order.indexOf(a.node) - order.indexOf(b.node));
    });
    if (!steps.length) steps.push({ node: null, from: null, blue: false });
    return { steps, order, ambiguous };
  }
  return { maxBytes, read, project };
})();
if (typeof module !== "undefined") module.exports = Trace;
