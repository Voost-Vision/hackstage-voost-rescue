"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { existsSync, mkdtempSync, readdirSync, rmSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const { createInterface } = require("node:readline");
const { after, before, test } = require("node:test");
require("../../../web/mesh.js");

const javaHome = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
function tool(name) {
  const full = join(javaHome, "bin", name);
  return existsSync(full) ? full : name;
}

let classes;
before(() => {
  classes = mkdtempSync(join(__dirname, ".classes-"));
  const doubles = ["android", "doubles"].flatMap(dir =>
    readdirSync(join(__dirname, dir), { recursive: true })
      .filter(file => file.endsWith(".java")).map(file => join(dir, file)));
  execFileSync(tool("javac"), ["--release", "8", "-encoding", "UTF-8", "-d", classes,
    "../../src/ChainService.java", "../../../android/src/Frame.java", "../../../android/src/Radio.java",
    "ServiceProbe.java", ...doubles], { cwd: __dirname, stdio: "inherit" });
});
after(() => { if (classes) rmSync(classes, { recursive: true, force: true }); });

// ChainService keeps a static current service. Give each simulated tablet its own JVM.
function tablet(t) {
  const child = spawn(tool("java"), ["-cp", classes, "ro.voost.mesh.ServiceProbe"],
    { stdio: ["pipe", "pipe", "inherit"], timeout: 30000 });
  const closed = once(child, "close");
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    child.stdin.end();
    assert.deepEqual(await closed, [0, null]);
  });
  return async command => {
    child.stdin.write(command + "\n");
    const events = [];
    while (true) {
      const line = await lines.next();
      assert.ok(!line.done, "Serviciul s-a închis în timpul comenzii " + command.split(" ")[0]);
      if (line.value === ".") return events;
      events.push(line.value);
    }
  };
}

const select = (events, prefix) => events.filter(event => event.startsWith(prefix + " "));
const links = events => events.filter(event => /^(open|close|central|net) /.test(event));
const packet = "q".repeat(61) + "A==";

for (const position of [1, 2]) {
  test(`T${position} așteaptă ready înainte de prima pornire`, async t => {
    const run = tablet(t);
    const start = await run(`start ${position}`);
    assert.deepEqual(links(start), ["central start"]);
    assert.deepEqual(select(start, "report"), [`report true ${position}/3 pending dial 0 0`]);
    for (const status of ["dial", "retry", "dial"]) {
      assert.deepEqual(links(await run("status " + status)), []);
    }
    assert.deepEqual(links(await run("status ready")), ["open 1"]);
    await run("released");
  });

  test(`T${position} ignoră ready repetat`, async t => {
    const run = tablet(t);
    await run(`start ${position}`);
    assert.deepEqual(links(await run("status ready,status ready")), ["open 1"]);
  });

  for (const loss of ["retry", "disabled"]) {
    test(`T${position} închide intrarea la ${loss} și deschide una nouă la revenire`, async t => {
      const run = tablet(t);
      await run(`start ${position}`);
      await run("status ready");
      await run("local 1 ready");
      const lost = await run("status " + loss);
      assert.deepEqual(links(lost), ["close 1"]);
      assert.deepEqual(select(lost, "report"), [`report true ${position}/3 pending ${loss} 0 0`]);
      assert.deepEqual(links(await run("status retry,status dial")), []);
      await run("advance 1000");
      assert.deepEqual(links(await run("status ready")), ["open 2"]);
      await run("released");
      assert.deepEqual(links(await run("stop")).sort(), ["central close", "close 2"]);
    });
  }
}

test("În pauză nu se trimit cadre în niciun sens", async t => {
  const run = tablet(t);
  await run("start 1");
  await run("status ready");
  const events = await run(`status retry,incoming 1 0 0 ${packet},packet 2 0 ${packet}`);
  assert.deepEqual(events.filter(e => /^(send|return) /.test(e)), []);
});

test("După reconectare, cadrele vechi rămân izolate, chiar dacă așteptau în coadă", async t => {
  const run = tablet(t);
  await run("start 1");
  await run("status ready");
  const late = await run(`status retry,status ready,incoming 1 1 1 ${packet}`);
  assert.deepEqual(select(late, "send"), []);
  assert.deepEqual(select(await run(`incoming 1 1 1 ${packet}`), "send"), []);
  assert.deepEqual(select(await run(`incoming 2 0 0 ${packet}`), "send"), [`send 0 0 ${packet}`]);
  const count = await run("local 2 ready");
  assert.deepEqual(select(count, "report"), ["report true 1/3 ready ready 1 0"]);
});

test("Perifericul retras nu mai schimbă starea observată", async t => {
  const run = tablet(t);
  await run("start 2");
  await run("status ready");
  await run("status retry,status ready");
  assert.deepEqual(await run("local 1 disabled"), []);
  assert.deepEqual(select(await run("local 2 listen"), "report"), ["report true 2/3 listen ready 0 0"]);
});

test("Jurnalul acceptă notificările exclusiv de la perifericul curent", async t => {
  const run = tablet(t);
  await run("start 1");
  await run("status ready");
  await run("status retry,status ready");
  assert.deepEqual(await run(`notify 1 0 ${packet}`), []);
  assert.deepEqual(await run(`notify 2 0 ${packet}`), ["log in notify notify_0"]);
});

test("Central raportează semnalul legăturii active", async t => {
  const run = tablet(t);
  await run("start 2");
  await run("status ready");
  assert.deepEqual(select(await run("signal -62"), "log out signal"), ["log out signal rssi_-62"]);
});

test("Oprirea închide legăturile și anulează lucrările în așteptare", async t => {
  const run = tablet(t);
  await run("start 1");
  await run("status ready");
  await run(`incoming 1 0 0 ${packet}`);
  const stopped = await run(`packet 2 0 ${packet},stop`);
  assert.deepEqual(links(stopped).sort(), ["central close", "close 1"]);
  assert.deepEqual(select(stopped, "return"), []);
  assert.ok(stopped.includes("log app stop service"));
  assert.deepEqual(select(stopped, "report"), ["report false 1/3 pending ready 1 0"]);
  const late = await run(`status ready,incoming 1 0 0 ${packet},packet 2 0 ${packet},advance 60000`);
  assert.deepEqual(late.filter(e => !e.startsWith("log ")), []);
});

test("Oprirea în timpul reconectării eliberează resursele", async t => {
  const run = tablet(t);
  await run("start 2");
  await run("status ready");
  const events = [...await run("status retry"), ...await run("stop")];
  assert.deepEqual(links(events).sort(), ["central close", "close 1"]);
});

test("După șase reîncercări în 60 de secunde nu rămâne niciun WakeLock activ", async t => {
  const run = tablet(t);
  await run("start 1");
  await run("status ready");
  await run("status retry");
  for (let i = 0; i < 6; i++) {
    await run("advance 10000");
    await run("status retry");
  }
  await run("released");
  await run("stop");
});

test("T3 în ecou pornește imediat și întoarce cadrul la destinație", async t => {
  const run = tablet(t);
  const start = await run("start 3");
  assert.deepEqual(links(start), ["open 1"]);
  assert.deepEqual(select(start, "report"), ["report true 3/3 dial loop 0 0"]);
  assert.deepEqual(select(await run(`incoming 1 2 1 ${packet}`), "return"), [`return 1 1 1 ${packet}`]);
  assert.deepEqual(select(await run("local 1 ready"), "report"), ["report true 3/3 ready loop 1 1"]);
  assert.deepEqual(links(await run("stop")), ["close 1"]);
});

test("T3 închide și ruta către stație la oprire", async t => {
  const run = tablet(t);
  assert.deepEqual(links(await run("start 3 usb")).sort(), ["net start", "open 1"]);
  assert.deepEqual(links(await run("stop")).sort(), ["close 1", "net close"]);
});

test("A/B prin trei servicii, cu preluarea lui A în timpul opririi lui T2", async t => {
  const first = tablet(t), last = tablet(t);
  let middle = tablet(t);
  await first("start 1");
  await middle("start 2");
  await last("start 3");
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const phones = codes.map(code => new Mesh.Phone(code));
  const desk = new Mesh.Desk(codes);
  const DESK = 2;

  // Pipe exactly one real send/return to the next service. No automatic replies in the doubles.
  async function single(run, command, direction) {
    const rows = select(await run(command), direction);
    assert.equal(rows.length, 1, `Un singur cadru pentru ${direction}`);
    return rows[0].slice(direction.length + 1);
  }
  let firstId;
  async function connect() {
    assert.deepEqual(links(await middle("status ready")), ["open 1"]);
    firstId = await single(first, "status ready", "open");
  }
  async function route(port, slot, body) {
    const expected = `${port} ${slot} ${body}`;
    const toMiddle = await single(first, `incoming ${firstId} ${expected}`, "send");
    const toLast = await single(middle, "incoming 1 " + toMiddle, "send");
    assert.equal(toMiddle, expected);
    assert.equal(toLast, expected);
    async function back(run, command, peripheral) {
      const [actual, destination, channel, packet] = (await single(run, command, "return")).split(" ");
      assert.equal(actual, peripheral);
      assert.equal(Number(destination), port === DESK ? slot : DESK);
      assert.equal(Number(channel), slot);
      assert.equal(packet, body);
      return `${destination} ${channel} ${packet}`;
    }
    const fromLast = await back(last, "incoming 1 " + toLast, "1");
    const fromMiddle = await back(middle, "packet " + fromLast, "1");
    return (await back(first, "packet " + fromMiddle, firstId)).split(" ");
  }
  async function exchange(phone) {
    const [, slot, body] = await route(phone.slot, phone.slot, phone.outgoing());
    const reply = await desk.receive(Number(slot), body);
    assert.ok(reply);
    const [target, , confirmation] = await route(DESK, Number(slot), reply);
    let verified = false;
    await phones[Number(target)].confirm(confirmation, () => { verified = true; });
    assert.ok(verified);
  }

  await connect();
  for (const phone of phones) {
    assert.ok(await phone.send(2, 1));
    await exchange(phone);
  }
  const state = () => phones.map(p => [p.state.received !== null, p.state.taken !== null]);
  assert.deepEqual(state(), [[true, false], [true, false]]);
  assert.equal(desk.state.length, 2);

  await middle("stop");
  await first("status retry");
  assert.ok(desk.take(phones[0].state.id, 0));
  assert.deepEqual(state(), [[true, false], [true, false]]);

  middle = tablet(t);
  await middle("start 2");
  await connect();
  await exchange(phones[1]);
  assert.deepEqual(state(), [[true, false], [true, false]]);
  await exchange(phones[0]);
  assert.deepEqual(state(), [[true, true], [true, false]]);
  assert.equal(desk.state.length, 2);
  for (const run of [first, middle, last]) await run("stop");
});

test("Mod automat · capătul poate avea orice etichetă", async t => {
  for (const n of [1, 2, 3]) {
    const run = tablet(t);
    const started = await run("auto " + n + " 3");
    assert.deepEqual(links(started), ["open 1"]);
    assert.deepEqual(select(started, "path"), ["path 113 1"]);
    assert.deepEqual(select(await run(`incoming 1 1 1 ${packet}`), "return"), [`return 1 2 1 ${packet}`]);
    await run("stop");
    const desk = await run("auto " + n + " 3 usb");
    assert.deepEqual(links(desk), ["net start", "open 2"]);
    assert.deepEqual(select(desk, "path"), ["path 114 1"]);
    assert.deepEqual(select(await run(`incoming 2 1 1 ${packet}`), "net"), [`net send 1 ${packet}`]);
    await run("stop");
  }
});

test("Prin releu · cere un intermediar, inclusiv după întrerupere", async t => {
  const run = tablet(t);
  const boot = await run("auto 3 5");
  assert.deepEqual(links(boot), ["central start"]);
  assert.deepEqual(select(boot, "depth"), ["depth 2"]);
  for (const round of [1, 2]) {
    assert.deepEqual(links(await run("path one,status ready")), []);
    await run("status retry");
    const branch = await run("path two,status ready");
    assert.deepEqual(links(branch), ["open " + round]);
    assert.deepEqual(select(branch, "path"), ["path 114 3"]);
    assert.deepEqual(select(branch, "log app route"), ["log app route depth_3"]);
    assert.deepEqual(links(await run("status retry")), ["close " + round]);
  }
  await run("stop");
});

test("Mod automat · nu anunță o cale absentă, circulară sau din alt exercițiu", async t => {
  const run = tablet(t);
  assert.deepEqual(links(await run("auto 3 2")), ["central start"]);
  for (const cmd of ["", "path cycle,", "path wrong,", "path mismatch,"]) {
    assert.deepEqual(links(await run(cmd + "status ready")), []);
    await run("status retry");
  }
  assert.deepEqual(links(await run("path one,status ready")), ["open 1"]);
  assert.deepEqual(links(await run("status retry")), ["close 1"]);
  assert.deepEqual(links(await run("status ready")), []);
  const fresh = await run("path two,status ready");
  assert.deepEqual(select(fresh, "path"), ["path 114 3"]);
  assert.deepEqual(select(fresh, "log app route"), ["log app route depth_3"]);
  assert.deepEqual(select(await run(`incoming 1 1 1 ${packet}`), "send"), []);
  assert.deepEqual(select(await run(`incoming 2 1 1 ${packet}`), "send"), [`send 1 1 ${packet}`]);
  await run("stop");
  assert.deepEqual(links(await run("path one,status ready")), []);
});

for (const chosen of [0, 1]) {
  test("Mod automat · A și B după schimbarea ordinii, operator " + "AB"[chosen], async t => {
    const a = tablet(t), b = tablet(t), anchor = tablet(t);
    // Labels identify local logs only. Both orders attach to T2.
    await a("auto 3 1");
    await b("auto 1 1");
    await anchor("auto 2 3");
    const native = async (near, far) => {
      assert.deepEqual(select(await far("path one,status ready"), "path"), ["path 113 2"]);
      assert.deepEqual(select(await near("path two,status ready"), "path"), ["path 113 3"]);
    };
    const tokens = [Mesh.newCode(0), Mesh.newCode(1)];
    const phones = tokens.map(x => new Mesh.Phone(x)), station = new Mesh.Desk(tokens);
    const state = () => phones.map(p => [p.state.received !== null, p.state.taken !== null]);
    async function route(near, far, id, port, slot, body) {
      const expected = port + " " + slot + " " + body;
      for (const run of [near, far]) {
        assert.deepEqual(select(await run("incoming " + id + " " + expected), "send"), ["send " + expected]);
      }
      const target = (port === 2 ? slot : 2) + " " + slot + " " + body;
      assert.deepEqual(select(await anchor("incoming 1 " + expected), "return"), ["return 1 " + target]);
      for (const run of [far, near]) {
        assert.deepEqual(select(await run("packet " + target), "return"), ["return " + id + " " + target]);
      }
      return target.split(" ")[2];
    }
    async function exchange(near, far, id, slot) {
      const req = await route(near, far, id, slot, slot, phones[slot].outgoing());
      const ack = await station.receive(slot, req);
      const response = await route(near, far, id, 2, slot, ack);
      await phones[slot].confirm(response);
      await phones[1 - slot].confirm(response);
    }
    await native(a, b);
    for (const i of [0, 1]) {
      assert.ok(await phones[i].send(2, 1));
      await exchange(a, b, 1, i);
    }
    const before = [[true, false], [true, false]];
    assert.deepEqual(state(), before);
    for (const run of [a, b]) assert.deepEqual(links(await run("status retry")), ["close 1"]);
    assert.ok(station.take(phones[chosen].state.id, chosen));
    assert.deepEqual(state(), before);
    await native(b, a);
    await exchange(b, a, 2, 1 - chosen);
    assert.deepEqual(state(), before);
    await exchange(b, a, 2, chosen);
    await exchange(b, a, 2, 1 - chosen);
    assert.deepEqual(state(), [[true, chosen === 0], [true, chosen === 1]]);
    assert.equal(station.state.length, 2);
    for (const run of [a, b, anchor]) await run("stop");
  });
}

test("Mod automat · plecarea unui participant eliberează doar calea lui", async t => {
  const run = tablet(t);
  await run("auto 2 1");
  await run("path one,status ready");
  const change = await run("free 1 1");
  assert.deepEqual(select(change, "free"), ["free 1"]);
  assert.deepEqual(select(change, "log in release"), ["log in release freed"]);
  assert.deepEqual(links(change), []);
  await run("status retry");
  await run("path two,status ready");
  assert.deepEqual(select(await run("free 1 0"), "free"), []);
  assert.deepEqual(select(await run("free 2 0"), "free"), ["free 0"]);
  await run("stop");
  await run("start 1");
  await run("status ready");
  assert.deepEqual(select(await run("free 3 0"), "free"), []);
  await run("stop");
  await run("auto 1 3");
  const end = await run("free 4 0");
  assert.deepEqual(select(end, "free"), []);
  assert.deepEqual(select(end, "log in release"), ["log in release freed"]);
  await run("stop");
});

test("Mac BLE · stația și intrarea sunt independente, fără IP, niciun ecou de probă", async t => {
  const run = tablet(t);
  const started = await run("auto 2 4");
  assert.deepEqual(links(started), ["open 1"]);
  assert.deepEqual(select(started,"path"), ["path 114 1"]);
  for (const [mask, state] of [[4,"listen ready"], [7,"ready ready"], [3,"ready listen"], [0,"listen listen"]]) {
    const rows = await run("mask 1 " + mask);
    assert.deepEqual(select(rows,"report"), ["report true 2/3 " + state + " 0 0"]);
    assert.deepEqual(select(rows,"light"), []);
  }
  await run("mask 1 7");
  for (const slot of [0,1]) {
    const request = await run("incoming 1 " + slot + " " + slot + " " + packet);
    assert.deepEqual(select(request,"light"), ["light 2 green"]);
    assert.deepEqual(select(request,"return"), ["return 1 2 " + slot + " " + packet]);
    assert.deepEqual(select(request,"log in send"), ["log in send queued"]);
    assert.deepEqual(select(request,"log in return"), []);
    const reply = await run("incoming 1 2 " + slot + " " + packet);
    assert.deepEqual(select(reply,"light"), ["light 2 blue"]);
    assert.deepEqual(select(reply,"return"), ["return 1 " + slot + " " + slot + " " + packet]);
    assert.deepEqual(select(reply,"log in reply"), ["log in reply ok"]);
    assert.deepEqual(select(reply,"log in return"), ["log in return queued"]);
  }
  const done = await run("stop");
  assert.deepEqual(links(done), ["close 1"]);
  assert.deepEqual(select(await run("incoming 1 0 0 " + packet),"light"), []);
});

test("Lumina urmărește cadrele complete la releu, inclusiv după refacerea căii", async t => {
  const run = tablet(t);
  await run("auto 3 2");
  assert.deepEqual(select(await run("path one,status ready"),"light"), []);
  assert.deepEqual(select(await run("signal -50,local 1 ready"),"light"), []);
  assert.deepEqual(select(await run("incoming 1 0 0 " + packet),"light"), ["light 3 green"]);
  assert.deepEqual(select(await run("packet 0 0 " + packet),"light"), ["light 3 blue"]);
  assert.deepEqual(select(await run("notify 1 0 " + packet),"light"), []);
  assert.deepEqual(select(await run("packet 0 1 " + packet),"light"), []);
  const paused = await run("status retry,incoming 1 0 0 " + packet + ",packet 0 0 " + packet);
  assert.deepEqual(select(paused,"light"), []);
  const moved = await run("path two,status ready,incoming 1 0 0 " + packet);
  assert.deepEqual(select(moved,"light"), []);
  assert.deepEqual(select(await run("incoming 2 1 1 " + packet),"light"), ["light 3 green"]);
  await run("stop");
});
