import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import "../../web/mesh.js";

const script = new vm.Script(await readFile(new URL("../../web/trial-log.js", import.meta.url), "utf8"));
const key = "voost.trial-log.1";
const start = new Date(2026, 11, 12, 14, 20, 2).getTime();

// O sesiune și un ceas pentru fiecare pagină. Reîncărcarea înlocuiește tot
// contextul JS și păstrează doar stocarea sesiunii și starea salvată de gazdă.
function participant(code = Mesh.newCode(0), storage = {}) {
  const data = new Map();
  const sessionStorage = {
    getItem: name => data.get(name) ?? null,
    setItem: (name, value) => data.set(name, value),
    removeItem: name => data.delete(name),
    ...storage
  };
  let state = null, now = start;
  const page = {
    at(ms) { now = start + ms; },
    data, fix: {},
    rows: () => JSON.parse(data.get(key) ?? "[]"),
    reload(previous = state) {
      const context = { sessionStorage, SosFix: page.fix, Date: class extends Date { static now() { return now; } } };
      script.runInNewContext(context);
      page.log = context.TrialLog;
      state = previous;
      page.phone = new Mesh.Phone(code, state, value => {
        const event = state ? "sync" : "send";
        state = value;
        page.log.observe(value, event);
      }, () => now);
      page.log.observe(state);
    }
  };
  page.reload();
  return page;
}

test("Fiecare SOS are propriul rezultat, chiar în aceeași milisecundă. Se păstrează doar valori cunoscute", () => {
  const page = participant();
  const state = { sent: start, received: null, taken: null, until: start + 120000, stops: [], place: null, geo: null };
  page.log.observe({ ...state, place: 1 }, "send");
  const [legacy] = page.rows();
  const expected = [legacy];
  function send(outcome) {
    page.log.observe(state, "send");
    expected.push({ ...legacy, n: expected.length + 1, fixOutcome: outcome });
  }
  send("unknown"); // Gazdă fără lastOutcome.
  for (const reason of ["off", "cancelled", "preparing", "denied", "expired", "unavailable", "invalid"]) {
    page.fix.lastOutcome = () => reason;
    send(reason);
  }
  for (const value of ["included", "__proto__", "toString", "mesaj liber", ["off"], { lat: 12, lon: 34 }]) {
    page.fix.lastOutcome = () => value;
    send("unknown");
  }
  page.fix.lastOutcome = () => { throw Error("Diagnostic indisponibil"); };
  send("unknown");
  page.fix.lastOutcome = () => "denied";
  page.log.observe({ ...state, place: 1 }, "send");
  expected.push({ ...legacy, n: expected.length + 1 });
  page.reload();
  assert.deepEqual(page.rows(), expected);
  assert.deepEqual([...page.data.keys()], [key]);
  page.log.reset();
  page.reload();
  assert.equal(page.data.size, 0);
});

test("La sincronizare, jurnalul vechi rămâne lizibil și nicio alertă nu moștenește motivul curent", () => {
  const page = participant();
  const state = { sent: start, received: null, taken: null, until: start + 120000, stops: [] };
  page.log.observe(state, "send");
  const [legacy] = page.rows();
  let reads = 0;
  page.fix.lastOutcome = () => { reads++; return "expired"; };
  const geo = { ...state, place: null, geo: null };
  page.reload(geo);
  page.log.observe({ ...geo, received: start });
  assert.deepEqual(page.rows(), [{ ...legacy, received: start }]);
  // Sesiune nouă. Gazda a șters punctul din starea salvată pe disc.
  page.data.clear();
  page.reload({ ...geo, hadFix: true });
  assert.deepEqual(page.rows(), [{ ...legacy, fixOutcome: "included" }]);
  page.data.clear();
  page.reload(geo);
  assert.deepEqual(page.rows(), [{ ...legacy, fixOutcome: "unknown" }]);
  assert.equal(reads, 0);
});

for (const chosen of [0, 1]) {
  test("Preluare exclusiv pe " + (chosen ? "B" : "A") + ", după revenirea legăturii", async () => {
    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    let deskTime = start + 1050;
    const desk = new Mesh.Desk(codes, [], undefined, () => deskTime);
    const pages = codes.map(code => participant(code));
    const [a, b] = pages;
    for (const [i, page] of pages.entries()) {
      await page.phone.send(1, 2, { x: 19, y: 7, quality: 2 });
      const receipt = await desk.receive(i, page.phone.outgoing());
      assert.equal(page.rows()[0].received, null);
      page.at(1200);
      assert.equal(await page.phone.confirm(receipt), true);
      page.at(1300);
      page.log.observe(page.phone.state, "down");
      page.log.observe(page.phone.state, "down");
    }
    const selected = pages[chosen], other = pages[1 - chosen];
    deskTime = start + 3000;
    assert.equal(desk.take(desk.state[chosen].id, chosen), true);
    const reply = await desk.receive(chosen, selected.phone.outgoing());
    for (const page of [a, b]) {
      assert.equal(page.rows()[0].taken, null);
      page.reload();
      page.at(4800);
      page.log.observe(page.phone.state, "up");
      page.at(5000);
    }
    assert.equal(await other.phone.confirm(reply), false);
    assert.equal(await selected.phone.confirm(reply), true);
    selected.at(7000);
    assert.equal(await selected.phone.confirm(reply), false);
    for (const [i, page] of pages.entries()) {
      page.reload();
      const [row] = page.rows();
      assert.equal(page.rows().length, 1);
      assert.equal(row.sent, start);
      assert.equal(row.received, start + 1200);
      assert.equal(row.taken, i === chosen ? start + 5000 : null);
      assert.deepEqual(row.events, [["down", start + 1300], ["up", start + 4800]]);
      assert.deepEqual([...page.data.keys()], [key]);
      assert.deepEqual(Object.keys(row).sort(), [
        "events", "lateReceipt", "lateTake", "n", "received", "sent", "stopCount", "taken", "trimmed", "until"
      ]);
    }
    assert.equal(desk.state.length, 2);
    selected.reload(null);
    selected.at(8000);
    await selected.phone.send(1, 2);
    assert.equal(await selected.phone.confirm(reply), false);
    assert.deepEqual(selected.rows().map(r => r.taken), [start + 5000, null]);
    assert.equal(selected.rows()[1].received, null);
  });
}

test("Înapoi la SOS, reîncărcare, reluare, apoi o altă alertă", async () => {
  const code = Mesh.newCode(0);
  const desk = new Mesh.Desk([code]);
  const page = participant(code);
  await page.phone.send(0, 1);
  page.at(1000);
  await page.phone.confirm(await desk.receive(0, page.phone.outgoing()));
  page.at(2000);
  const previous = { ...page.phone.state, until: null };
  page.log.observe(previous);
  page.at(3000);
  page.reload(previous);
  page.log.observe(previous);
  page.at(4500);
  page.phone.resume();
  page.reload();
  page.at(5000);
  page.log.observe({ ...page.phone.state, until: null });
  page.reload(null);
  page.at(7000);
  await page.phone.send(0, 1);
  page.log.observe(previous);
  const [first, second] = page.rows();
  assert.equal(first.received, start + 1000);
  assert.equal(first.taken, null);
  assert.deepEqual(first.events, [
    ["pause", start + 2000], ["retry", start + 4500], ["pause", start + 5000]
  ]);
  assert.equal(second.sent, start + 7000);
  assert.equal(second.received, null);
  assert.deepEqual(second.events, []);
});

test("Oprire fără confirmare, reluare, expirare după primire și confirmarea târzie a preluării", async () => {
  const code = Mesh.newCode(0);
  const desk = new Mesh.Desk([code]);
  const page = participant(code);
  await page.phone.send(2, 0);
  const receipt = await desk.receive(0, page.phone.outgoing());
  page.at(12500);
  page.phone.stop();
  page.reload();
  page.at(17000);
  page.phone.resume();
  page.at(18000);
  await page.phone.confirm(receipt);
  desk.take(desk.state[0].id, 0);
  const reply = await desk.receive(0, page.phone.outgoing());
  page.at(137001);
  assert.equal(page.phone.outgoing(), null);
  page.reload();
  assert.equal(page.rows()[0].taken, null);
  page.at(140000);
  await page.phone.confirm(reply);
  page.reload();
  const [row] = page.rows();
  assert.equal(page.rows().length, 1);
  assert.equal(row.received, start + 18000);
  assert.equal(row.taken, start + 140000);
  assert.equal(row.lateReceipt, false);
  assert.equal(row.lateTake, true);
  assert.deepEqual(row.events, [
    ["stop", start + 12500], ["retry", start + 17000], ["timeoutReceived", start + 137000]
  ]);
  assert.equal(desk.state.length, 1);
});

test("Primul răspuns vine la termen, înaintea verificării periodice", async () => {
  const code = Mesh.newCode(0);
  const desk = new Mesh.Desk([code]);
  const page = participant(code);
  await page.phone.send(2, 2);
  await desk.receive(0, page.phone.outgoing());
  desk.take(desk.state[0].id, 0);
  const reply = await desk.receive(0, page.phone.outgoing());
  page.at(120000);
  await page.phone.confirm(reply);
  page.reload();
  const [row] = page.rows();
  assert.deepEqual(row.events, [["timeout", start + 120000]]);
  assert.equal(row.received, start + 120000);
  assert.equal(row.taken, start + 120000);
  assert.equal(row.lateReceipt, true);
  assert.equal(row.lateTake, true);
});

test("20 de alerte, inclusiv trimiteri în aceeași milisecundă. Schimbările și resetarea au limite proprii", () => {
  const page = participant();
  const state = { sent: start, received: null, taken: null, until: start + 120000, stops: [] };
  Object.defineProperty(state, "id", { get() { throw new Error("Nu trebuie citit"); } });
  for (let i = 0; i < 23; i++) {
    page.log.observe(state, "send");
    page.log.observe({ ...state, received: start, taken: start }, "up");
    for (let j = 0; j < 11; j++) {
      page.at(1000 + j);
      page.log.observe(state, "down");
      page.log.observe(state, "up");
    }
  }
  page.reload();
  const rows = page.rows();
  assert.equal(rows.length, 20);
  assert.equal(rows[0].n, 4);
  assert.equal(rows[19].n, 23);
  assert.ok(rows.every(r => r.events.length === 16 && r.trimmed && r.received === null && r.taken === null));
  page.data.set("altă-cheie", "păstrată");
  page.log.reset();
  page.reload();
  assert.deepEqual([...page.data], [["altă-cheie", "păstrată"]]);
});

test("Date deteriorate, câmpuri străine sau evenimente inventate nu se propagă", () => {
  const page = participant();
  const state = { sent: start, received: null, taken: null, until: start + 120000, stops: [] };
  page.log.observe(state, "send");
  const [row] = page.rows();
  for (const raw of ["{", "x".repeat(40000), JSON.stringify([{ ...row, taken: start }]),
    JSON.stringify([{ ...row, fixOutcome: "constructor" }]), JSON.stringify([{ ...row, fixOutcome: ["denied"] }]),
    JSON.stringify([{ ...row, fixOutcome: "expired", geo: {} }]),
    JSON.stringify([{ ...row, note: "conținut" }]), JSON.stringify([{ ...row, events: [["text", start]] }])]) {
    page.data.set(key, raw);
    page.reload();
    assert.deepEqual(page.rows(), []);
    page.log.observe({ ...state, sent: "text" });
    page.log.observe(state, "unknown");
    page.log.observe({ ...state, until: null, taken: start });
    assert.deepEqual(page.rows(), []);
    page.log.observe({ ...state, note: "conținut", address: "fictivă" });
    assert.deepEqual(page.rows(), [row]);
  }
});

test("SOS, primirea și preluarea continuă când stocarea jurnalului refuză operațiile", async () => {
  const fail = () => { throw new Error("Stocare indisponibilă"); };
  const code = Mesh.newCode(0);
  const page = participant(code, { getItem: fail, setItem: fail, removeItem: fail });
  const desk = new Mesh.Desk([code]);
  assert.equal(await page.phone.send(0, 2), true);
  page.at(1500);
  assert.equal(await page.phone.confirm(await desk.receive(0, page.phone.outgoing())), true);
  page.at(2200);
  desk.take(desk.state[0].id, 0);
  assert.equal(await page.phone.confirm(await desk.receive(0, page.phone.outgoing())), true);
  assert.equal(page.phone.state.received, start + 1500);
  assert.equal(page.phone.state.taken, start + 2200);
  page.log.reset();
  assert.equal(page.phone.state.taken, start + 2200);
});
