"use strict";

// No radios or sockets. Both the four-device exercise and the crowd use these hops.
globalThis.LabNetwork = (() => {
  const sources = ["A", "B"];
  const relays = ["R1", "R2"];
  const station = "O";
  const pairs = ["A-R1", "A-R2", "A-O", "B-R1", "B-R2", "B-O", "R1-R2", "R1-O", "R2-O"];
  const scenarios = {
    demo: "Releu oprit",
    chain: "Două relee",
    direct: "Internet direct",
    bridge: "Internet prin releu",
    local: "Wi-Fi local",
    parallel: "Rute concurente",
  };

  function configuration(name = "demo") {
    const devices = {};
    for (const id of [...sources, ...relays, station]) {
      devices[id] = { internet: false, wifi: false, bt: false, group: "Verde", enabled: true };
    }
    const config = { devices, neighbors: [], endpoint: true, desk: true };
    function enable(ids, channel) {
      for (const id of ids) devices[id][channel] = true;
    }
    if (name === "direct" || name === "parallel") enable(["A", "B", "O"], "internet");
    if (name === "local" || name === "parallel") enable(["A", "B", "O"], "wifi");
    if (name === "demo" || name === "parallel") {
      enable(["A", "B", "R1", "O"], "bt");
      devices.R1.enabled = name !== "demo";
      config.neighbors = ["A-R1", "B-R1", "R1-O"];
    }
    if (name === "chain") {
      enable(["A", "B", "R1", "R2", "O"], "bt");
      config.neighbors = ["A-R1", "B-R1", "R1-R2", "R2-O"];
    }
    if (name === "bridge") {
      enable(["A", "B", "R1"], "bt");
      enable(["R1", "O"], "internet");
      config.neighbors = ["A-R1", "B-R1"];
    }
    return config;
  }

  // The participant and desk are endpoints. The other participant never forwards.
  function network(config, source) {
    const graph = {};
    const nodes = [source, ...relays, station];
    for (const id of nodes) graph[id] = [];
    for (let i = 0; i < nodes.length; i++) {
      const from = nodes[i];
      const a = config.devices[from];
      for (const to of nodes.slice(i + 1)) {
        const b = config.devices[to];
        if (!a.enabled || !b.enabled || (to === station && !config.desk)) continue;
        function link(via) {
          graph[from].push({ from, to, via });
          graph[to].push({ from: to, to: from, via });
        }
        if (to === station && a.internet && b.internet && config.endpoint) link("Internet");
        if (a.wifi && b.wifi && a.group === b.group) link("Wi-Fi " + a.group);
        if (a.bt && b.bt && config.neighbors.includes(from + "-" + to)) link("Bluetooth");
      }
    }
    return graph;
  }

  function options(graph, origin, path, target) {
    const node = path.length ? path.at(-1).to : origin;
    return graph[node].filter(edge =>
      edge.to !== origin && !path.some(hop => hop.to === edge.to) &&
      (edge.to === target || path.length < 2)
    );
  }

  function routes(graph, origin, target) {
    const complete = [];
    function extend(path) {
      for (const edge of options(graph, origin, path, target)) {
        const next = [...path, edge];
        if (edge.to === target) complete.push(next);
        else extend(next);
      }
    }
    extend([]);
    return complete.sort((a, b) => a.length - b.length);
  }

  function wave(origin, packet) {
    return { origin, packet, copies: [{ path: [], sent: [] }] };
  }

  // One tick per hop. Only copies already held at its start may transmit.
  // Keep failed or disconnected branches available on the next tick.
  function advance(batch, graph, target, attempt) {
    const events = [];
    for (const copy of batch.copies.slice()) {
      for (const edge of options(graph, batch.origin, copy.path, target)) {
        if (copy.sent.some(hop => hop.to === edge.to && hop.via === edge.via)) continue;
        const outcome = attempt(edge);
        if (outcome === "deferred") continue;
        const path = [...copy.path, edge];
        if (outcome === "lost") {
          events.push({ path, result: "lost" });
          continue;
        }
        copy.sent.push(edge);
        if (edge.to === target) {
          events.push({ path, result: "arrived" });
        } else {
          batch.copies.push({ path, sent: [] });
          events.push({ path, result: "forwarded" });
        }
      }
    }
    return events;
  }

  // A repeatable 32-bit stream for fictional links, independent of Mesh's Web Crypto.
  function random(stream) {
    stream.seed = (Math.imul(stream.seed, 22695477) + 1) >>> 0;
    return stream.seed / 4294967296;
  }

  return { sources, relays, station, pairs, scenarios, configuration, network, routes, wave, advance, random };
})();
