"use strict";
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
require("../../../web/mesh.js");

async function scenario(api, mode, route, total, selected) {
  const client = spawn("java", ["-ea", "-cp", process.argv[2], "ro.voost.lab.route.RouteTest", api, mode, route, total],
    { stdio: ["pipe", "pipe", "inherit"], timeout: 15000 });
  const result = once(client, "exit");
  const lines = createInterface({ input: client.stdout })[Symbol.asyncIterator]();
  async function send(command) {
    client.stdin.write(command + "\n");
    const line = await lines.next();
    assert.ok(!line.done, "Simulatorul s-a oprit");
    return line.value;
  }
  async function trip(header, packet) {
    const echo = await send(header + " " + packet);
    assert.equal(echo, packet, "Pachetul trebuie să parcurgă ambele sensuri neschimbat");
    return echo;
  }
  try {
    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    const desk = new Mesh.Desk(codes);
    const phones = codes.map(code => new Mesh.Phone(code));
    for (const phone of phones) await phone.send(0, 1);
    for (const round of [0, 1]) {
      for (const slot of [0, 1]) {
        const request = await trip(slot, phones[slot].outgoing());
        const reply = await desk.receive(slot, request);
        assert.ok(reply);
        const returned = await trip(slot | 2, reply);
        assert.equal(await phones[1 - slot].confirm(returned), false);
        assert.equal(await phones[slot].confirm(returned), !round || slot === selected);
      }
      assert.equal(desk.state.length, 2);
      if (!round) {
        assert.ok(phones.every(phone => phone.state.received !== null && phone.state.taken === null));
        assert.equal(await send("cut"), "offline");
        assert.ok(desk.take(phones[selected].state.id, selected));
        assert.ok(phones.every(phone => phone.state.taken === null));
        assert.equal(await send("resume"), "ready");
      }
    }
    assert.equal(desk.state.filter(c => c.taken !== null).length, 1);
    assert.notEqual(phones[selected].state.taken, null);
    assert.equal(phones[1 - selected].state.taken, null);
    client.stdin.end();
    assert.deepEqual(await result, [0, null]);
    console.log(`OK · API ${api} simulat · ${mode} ${route}/${total} · preluare numai ${"AB"[selected]}`);
  } finally {
    if (client.exitCode === null) client.kill();
  }
}

(async () => {
  for (const api of [25, 36, 37]) {
    for (const selected of [0, 1]) {
      for (const route of ["1", "12", "123"]) await scenario(api, "fixed", route, route.length, selected);
      for (const route of ["1", "21", "312", "31", "2"])
        await scenario(api, "auto", route, route === "31" || route === "2" ? 3 : route.length, selected);
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
