"use strict";

const assert = require("node:assert/strict");
const { execFile, spawn } = require("node:child_process");
const { once } = require("node:events");
const http = require("node:http");
const path = require("node:path");
const { createInterface } = require("node:readline");
require("../../../web/mesh.js");

const binary = process.argv[2];
const serverOnly = binary === "--server-only";
assert.ok(binary, "Folosește run.sh sau alege explicit --server-only.");

function runClient(origin, packets, mode) {
  return new Promise((resolve, reject) => {
    const child = execFile(binary, [mode], { timeout: 15000 }, (error, output) => {
      if (error) return reject(error);
      resolve(output);
    });
    child.stdin.end([origin, ...packets, ""].join("\n"));
  });
}

async function exchange(origin, packets) {
  if (!serverOnly) return JSON.parse(await runClient(origin, packets, "exchange"));
  // Exercise the real station independently on hosts without a Swift compiler.
  return Promise.all(packets.map(async (packet, slot) => {
    const response = await fetch(origin + "/v1/alert/" + slot, {
      method: "POST", body: packet, headers: { "Content-Type": "text/plain" },
      redirect: "error", signal: AbortSignal.timeout(4000)
    });
    assert.ok([200, 202].includes(response.status));
    return (await response.text()) || null;
  }));
}

async function station(phones, desk, packets) {
  const service = spawn("python3", ["-B", path.resolve(__dirname, "../../../network/server.py"),
    "--port", "0", "--console-port", "0"], { timeout: 30000 });
  const lines = createInterface({ input: service.stdout });
  try {
    const origins = [];
    for await (const line of lines) {
      origins.push(line.match(/http:\/\/127\.0\.0\.1:[0-9]+/)[0]);
      if (origins.length === 2) break;
    }
    assert.equal(origins.length, 2);
    const [consoleURL, clientURL] = origins;
    async function sync(action, answers = {}) {
      const response = await fetch(consoleURL + "/v1/desk", {
        method: "POST", headers: { "Content-Type": "application/json", Origin: consoleURL },
        body: JSON.stringify({ action, answers }), redirect: "error", signal: AbortSignal.timeout(4000)
      });
      assert.equal(response.status, 200);
      return response.json();
    }

    async function operator(action) {
      const work = await sync(action);
      assert.equal(work.length, 2);
      const answers = {};
      for (const { slot, packet, ticket } of work) {
        assert.ok(packet === packets[slot]);
        answers[ticket] = await desk.receive(slot, packet);
        assert.ok(answers[ticket]);
      }
      assert.equal((await sync("poll", answers)).length, 0);
      assert.equal(desk.state.length, 2);
    }

    async function receive(taken) {
      const responses = await exchange(clientURL, packets);
      for (const slot of [1, 0]) {
        assert.ok(responses[slot]);
        assert.equal(await phones[1 - slot].confirm(responses[slot]), false);
        assert.equal(await phones[slot].confirm(responses[slot]), !taken || slot === 0);
      }
      assert.ok(phones.every(p => p.state.received !== null));
      assert.equal(phones[0].state.taken !== null, taken);
      assert.equal(phones[1].state.taken, null);
    }

    const initial = await exchange(clientURL, packets);
    assert.ok(initial.length === 2 && initial.every(x => x === null));
    assert.ok(phones.every(p => p.state.received === null));
    await operator("poll");
    await receive(false);

    phones[0].stop();
    assert.ok(desk.take(phones[0].state.id, 0));
    await operator("refresh");
    assert.ok(phones.every(p => p.state.taken === null));
    phones[0].resume();
    assert.ok(phones.every((phone, slot) => phone.outgoing() === packets[slot]));
    await receive(true);
    assert.equal((await sync("poll")).length, 0);
    assert.equal(desk.state.length, 2);
    console.log("Loopback · două cazuri, primire A și B, preluare numai pe A după reconectare.");
  } finally {
    lines.close();
    service.kill();
  }
}

async function faults(packets) {
  const waiting = new Map();
  let step = 0;
  const server = http.createServer(async (req, res) => {
    assert.equal(req.method, "POST");
    assert.match(req.url, /^\/v1\/alert\/[01]$/);
    assert.equal(req.headers["content-type"], "text/plain");
    assert.equal(req.headers["content-length"], "64");
    assert.ok(!req.headers.cookie);
    const slot = Number(req.url.at(-1));
    let body = "";
    for await (const part of req) body += part;
    assert.ok(body === packets[slot]);
    res.setHeader("Content-Type", "text/plain");

    if (waiting.size < 2) {
      assert.ok(!waiting.has(slot));
      waiting.set(slot, res);
      // Hold both HTTP requests until both have arrived, then answer B first.
      if (waiting.size === 2) {
        waiting.get(1).writeHead(202, { "Set-Cookie": "probe=1; Path=/" }).end();
        setTimeout(() => waiting.get(0).writeHead(202).end(), 40);
      }
      return;
    }
    step++;
    assert.equal(slot, step === 11 ? 1 : 0);
    switch (step) {
      case 1: return res.writeHead(307, { Location: "/forbidden" }).end();
      case 2: return res.writeHead(200, { "Content-Type": "text/html" }).end(body);
      case 3: return res.end("!".repeat(62) + "==");
      case 4: res.write(body); return res.end("x");
      case 5: return res.end(body.slice(1));
      case 6: return res.writeHead(400).end(body);
      case 7: return res.writeHead(202).end(body);
      case 8: res.removeHeader("Content-Type"); return res.end(body);
      case 9: return; // Force the resource timeout.
      case 10: return res.end(body);
      case 11: return setTimeout(() => res.end(body), 400);
      default: assert.fail("Cerere suplimentară");
    }
  });
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    await runClient("http://127.0.0.1:" + server.address().port, packets, "faults");
    assert.equal(step, 11);
    console.log("Swift · sloturi simultane, erori, expirare, revenire și închidere verificate.");
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

async function main() {
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const phones = codes.map(code => new Mesh.Phone(code));
  await Promise.all(phones.map(phone => phone.send(1, 0)));
  const packets = phones.map(phone => phone.outgoing());
  if (serverOnly) console.log("Probă a stației cu Node.js, fără clientul Swift.");
  await station(phones, new Mesh.Desk(codes), packets);
  if (!serverOnly) await faults(packets);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
