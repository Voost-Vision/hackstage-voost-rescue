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
