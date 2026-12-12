"use strict";

// HTTP real pe loopback. Telefoanele, operatorul și releele sunt simulate.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const http = require("node:http");
const path = require("node:path");
const { createInterface } = require("node:readline");
require("../../../web/mesh.js");
require("../../desk.js");

const rounds = Number(process.argv[2] ?? 8);
const widths = (process.argv[3] ?? "1,16,32").split(",").map(Number);
const timeout = 3000;
const host = "127.0.0.1";

function post(port, route, body, headers) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host, port, path: route, method: "POST", agent: false, signal: AbortSignal.timeout(timeout),
      headers: { ...headers, "Content-Length": Buffer.byteLength(body) }
    }, res => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", chunk => { text += chunk; });
      res.on("error", reject);
      res.on("end", () => resolve({ status: res.statusCode, text }));
    });
    req.on("error", reject);
    req.end(body);
  });
}

async function exercise(port, desk, width, taken) {
  const exchange = async (action, answers) => {
    const reply = await post(desk, "/v1/desk", JSON.stringify({ action, answers }),
      { "Content-Type": "application/json", Origin: `http://${host}:${desk}` });
    assert.equal(reply.status, 200);
    return JSON.parse(reply.text);
  };
  const station = new Station(null, () => {}, exchange);
  await station.reset();
  const phones = station.codes.map(code => new Mesh.Phone(code));
  await Promise.all(phones.map(phone => phone.send(2, 1)));
  const packets = phones.map(phone => phone.outgoing());

  async function submit(slot) {
    return post(port, "/v1/alert/" + slot, packets[slot], { "Content-Type": "text/plain" });
  }

  // Încălzim ambele rute. Păstrăm pachetele ca să simulăm și copiile aflate în tranzit.
  for (const slot of [0, 1]) assert.deepEqual(await submit(slot), { status: 202, text: "" });
  const pending = await exchange("poll", {});
  assert.equal(pending.length, 2);

  async function measure(phase, expected) {
    const samples = [];
    const errors = {};
    let longestFailure = 0;
    for (let i = 0; i < rounds; ++i) {
      await Promise.all(Array.from({ length: width }, async (_, j) => {
        const slot = (i + j) % 2;
        const start = performance.now();
        let reply;
        try {
          reply = await submit(slot);
        } catch (error) {
          if (!error.code) throw error;
          longestFailure = Math.max(longestFailure, performance.now() - start);
          errors[error.code] = (errors[error.code] ?? 0) + 1;
          return;
        }
        samples.push(performance.now() - start);
        assert.deepEqual(reply, expected[slot]);
      }));
    }
    samples.sort((a, b) => a - b);
    const ms = q => samples.length ? +samples[Math.ceil(q * samples.length) - 1].toFixed(2) : null;
    const lost = rounds * width - samples.length;
    console.log(JSON.stringify({ width, phase, taken: phase === "taken" ? "AB"[taken] : null,
      ok: samples.length, lost, errors, timeout_ms: timeout, max_lost_ms: lost ? +longestFailure.toFixed(2) : null,
      p50_ms: ms(0.5), p95_ms: ms(0.95), max_ms: ms(1) }));
    if (lost) process.exitCode = 1;
  }

  await measure("202", phones.map(() => ({ status: 202, text: "" })));
  assert.deepEqual(await exchange("poll", {}), pending);
  await station.sync();
  assert.equal(station.desk.state.length, 2);

  for (const phase of ["received", "taken"]) {
    if (phase === "taken") {
      assert.ok(station.take(station.desk.state.find(entry => entry.slot === taken)));
      await station.sync();
    }
    const replies = await Promise.all([submit(0), submit(1)]);
    for (const [slot, phone] of phones.entries()) {
      const reply = replies[slot];
      assert.equal(reply.status, 200);
      const shouldChange = phase === "received" || slot === taken;
      let authenticated = false;
      assert.equal(await phone.confirm(reply.text, () => { authenticated = true; }), shouldChange);
      assert.ok(authenticated);
      assert.notEqual(phone.state.received, null);
      assert.equal(phone.state.taken !== null, phase === "taken" && slot === taken);
    }
    await measure(phase, replies);
    assert.deepEqual(await exchange("poll", {}), []);
  }
  assert.equal(station.desk.state.length, 2);
  assert.equal(station.desk.state.filter(entry => entry.taken !== null).length, 1);
}

async function main() {
  assert.ok(Number.isInteger(rounds) && rounds > 0);
  assert.ok(widths.every(n => Number.isInteger(n) && n > 0 && n <= 64));
  assert.ok(process.argv[4] === undefined || process.argv[4] === "-");
  const script = process.argv[4] ?? path.join(__dirname, "../../server.py");
  const server = spawn("python3", ["-B", script, "--port", "0", "--console-port", "0"],
    { stdio: ["inherit", "pipe", "inherit"] });
  try {
    const ports = [];
    for await (const line of createInterface({ input: server.stdout })) {
      const match = /http:\/\/127\.0\.0\.1:(\d+)/.exec(line);
      assert.ok(match);
      ports.push(Number(match[1]));
      if (ports.length === 2) break;
    }
    assert.equal(ports.length, 2);
    for (const [i, width] of widths.entries()) await exercise(ports[1], ports[0], width, i % 2);
  } finally {
    server.kill();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
