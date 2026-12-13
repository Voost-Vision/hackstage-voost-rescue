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

const point = { lat: 11.123456, lon: -37.654321, accuracy: 18, ageMs: 120 };
const initial = { sent: start, place: null, geo: null, received: null, taken: null, until: start + 120000, stops: [] };

test("Rezultatul căutării aparține unei singure probe, chiar la trimiteri în aceeași milisecundă", () => {
  const page = participant();
  const listeners = [];
  page.fix.lastOutcome = () => "preparing";
  page.fix.onSearchEnd = listener => listeners.push(listener);
  page.log.observe(initial, "send");
  page.log.observe(initial, "send");
  const [first, second] = page.rows();
  listeners[0]("denied");
  for (const reason of ["constructor", "__proto__", ["denied"], point, "mesaj liber", "included", "confirmed"]) {
    listeners[1](reason);
  }
  page.at(-1);
  listeners[1]("expired");
  assert.deepEqual(page.rows(), [first, second]);
  page.at(1200);
  listeners[1]("unavailable");
  page.at(1500);
  listeners[1]("denied");
  const received = start + 1500;
  const state = { ...initial, received };
  page.log.observe(state);
  for (let i = 0; i < 10; i++) {
    page.at(1600 + i);
    page.log.observe(state, "down");
    page.log.observe(state, "up");
  }
  const taken = { ...state, taken: start + 2000, until: null };
  page.log.observe(taken);
  page.reload(taken);
  const [old, current] = page.rows();
  assert.deepEqual(old, first);
  assert.equal(current.fixOutcome, "preparing");
  assert.deepEqual(current.searchEnd, ["unavailable", start + 1200]);
  assert.equal(current.taken, taken.taken);
  assert.equal(current.events.length, 16);
  assert.equal(current.trimmed, true);
  assert.equal(listeners.length, 2);
  assert.deepEqual([...page.data.keys()], [key]);
});

test("Închiderea căutării după preluare nu inventează un punct și nu ascunde o dovadă validă", () => {
  const page = participant();
  let finish;
  page.fix.lastOutcome = () => "preparing";
  page.fix.onSearchEnd = listener => { finish = listener; };
  page.log.observe(initial, "send");
  const taken = { ...initial, received: start, taken: start + 600, until: null };
  page.log.observe(taken);
  const [row] = page.rows();
  page.at(30001);
  finish("expired");
  page.reload(taken);
  assert.deepEqual(page.rows(), [{ ...row, searchEnd: ["expired", start + 30001] }]);
  const late = { ...taken, lateGeoReady: start + 800, lateGeoConfirmed: start + 40000 };
  page.log.observe(late);
  page.reload(late);
  assert.deepEqual(page.rows(), [{ ...row, lateGeoReady: late.lateGeoReady, lateGeoConfirmed: late.lateGeoConfirmed }]);
});

test("Jurnalul respinge rezultate străine, incomplete sau incompatibile cu poziția salvată", () => {
  const page = participant();
  page.fix.lastOutcome = () => "preparing";
  page.log.observe(initial, "send");
  const [row] = page.rows();
  const ended = { ...row, searchEnd: ["cancelled", start + 100] };
  for (const invalid of [
    { ...row, searchEnd: null }, { ...row, searchEnd: ["cancelled"] },
    { ...row, searchEnd: ["denied", start, point] }, { ...row, searchEnd: ["toString", start] },
    { ...row, searchEnd: [["denied"], start] }, { ...row, searchEnd: ["expired", start - 1] },
    { ...row, searchEnd: ["unavailable", "acum"] }, { ...ended, fixOutcome: "included" },
    { ...ended, lateGeoReady: start, lateGeoConfirmed: null }, { ...ended, token: 123 }
  ]) {
    page.data.set(key, JSON.stringify([invalid]));
    page.reload();
    assert.deepEqual(page.rows(), []);
  }
});

for (const chosen of [0, 1]) {
  test("Punct după preluare pe " + "AB"[chosen] + ", răspuns după oprire pe celălalt telefon", async () => {
    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    const desk = new Mesh.Desk(codes);
    const pages = codes.map(code => participant(code));
    const replies = [];
    for (const [i, page] of pages.entries()) {
      page.fix.lastOutcome = () => "preparing";
      const phone = page.phone;
      assert.ok(await phone.sendGeo(0, null, { allowLateGeo: true }));
      const receipt = await desk.receive(i, phone.outgoing());
      if (i !== chosen) {
        page.at(500);
        assert.ok(await phone.addLateGeo(point));
        assert.equal(page.rows()[0].received, null);
        assert.equal(page.rows()[0].lateGeoReady, start + 500);
      }
      page.at(1000);
      assert.ok(await phone.confirm(receipt));
      if (i === chosen) {
        assert.ok(desk.take(desk.state[i].id, i));
        page.at(2000);
        assert.ok(await phone.confirm(await desk.receive(i, phone.outgoing())));
        assert.equal(page.rows()[0].lateGeoConfirmed, undefined);
        page.at(3000);
        assert.ok(await phone.addLateGeo(point));
      }
      assert.equal(await phone.addLateGeo(point), false);
      replies[i] = await desk.receive(i, phone.outgoing());
      assert.ok(desk.state[i].lateGeo);
      page.at(4000);
      if (i !== chosen) phone.stop();
      page.reload();
      assert.equal(page.rows()[0].lateGeoConfirmed, null);
      assert.equal(page.rows()[0].lateGeoReady, start + (i === chosen ? 3000 : 500));
    }
    assert.equal(desk.state.length, 2);
    assert.deepEqual(desk.state.map(c => c.taken !== null), [chosen === 0, chosen === 1]);
    for (const [i, page] of pages.entries()) {
      page.at(35000);
      assert.equal(await page.phone.confirm(replies[1 - i]), false);
      assert.equal(page.rows()[0].lateGeoConfirmed, null);
      assert.ok(await page.phone.confirm(replies[i]));
      page.at(39000);
      assert.equal(await page.phone.confirm(replies[i]), false);
      page.reload();
      assert.deepEqual(page.rows(), [{
        n: 1, sent: start, received: start + 1000, taken: i === chosen ? start + 2000 : null,
        until: null, stopCount: i === chosen ? 0 : 1, trimmed: false, lateReceipt: false, lateTake: false,
        events: i === chosen ? [] : [["stopReceived", start + 4000]], fixOutcome: "preparing",
        lateGeoReady: start + (i === chosen ? 3000 : 500), lateGeoConfirmed: start + 35000
      }]);
      assert.deepEqual([...page.data.keys()], [key]);
      page.data.clear();
      page.reload();
      const [restored] = page.rows();
      assert.equal(restored.fixOutcome, "unknown");
      assert.equal(restored.lateGeoConfirmed, start + 35000);
      assert.equal(restored.taken, i === chosen ? start + 2000 : null);
    }
  });
}

test("La expirare același răspuns aduce preluarea și confirmarea punctului, chiar fără stocare", async () => {
  const fail = () => { throw Error("Fără stocare"); };
  for (const storage of [{}, { getItem: fail, setItem: fail, removeItem: fail }]) {
    const code = Mesh.newCode(0);
    const page = participant(code, storage);
    const desk = new Mesh.Desk([code]);
    const phone = page.phone;
    assert.ok(await phone.sendGeo(1, null, { allowLateGeo: true }));
    assert.ok(await phone.confirm(await desk.receive(0, phone.outgoing())));
    page.at(29999);
    assert.ok(await phone.addLateGeo(point));
    assert.ok(desk.take(desk.state[0].id, 0));
    const reply = await desk.receive(0, phone.outgoing());
    page.at(120001);
    assert.ok(await phone.confirm(reply));
    assert.equal(phone.state.lateGeoConfirmed, start + 120001);
    assert.equal(phone.state.taken, start + 120001);
    page.reload();
    if (storage.getItem) assert.deepEqual(page.rows(), []);
    else {
      const [row] = page.rows();
      assert.equal(row.lateGeoReady, start + 29999);
      assert.equal(row.lateGeoConfirmed, row.taken);
      assert.equal(row.lateTake, true);
      assert.deepEqual(row.events, [["timeoutReceived", start + 120000]]);
    }
  }
});

test("Fișă veche deja preluată, fără motiv. Dovezile noi rămân la prima oră și nu conțin amprenta", () => {
  const page = participant();
  const taken = { ...initial, received: start, taken: start, until: null };
  page.log.observe({ ...taken, place: 0 });
  const [legacy] = page.rows();
  const state = { ...taken, lateGeoReady: start, lateGeoConfirmed: start + 1 };
  Object.defineProperty(state, "lateGeoId", { get() { throw Error("Amprentă citită"); } });
  page.fix.lastOutcome = () => "denied";
  page.reload(state);
  page.log.observe(taken);
  page.log.observe({ ...state, lateGeoConfirmed: start + 2 });
  page.log.observe({ ...state, lateGeoReady: start + 1, lateGeoConfirmed: start + 3 });
  page.log.observe({ ...state, taken: start + 4 });
  page.reload();
  assert.deepEqual(page.rows(), [{ ...legacy, fixOutcome: "unknown", lateGeoReady: start, lateGeoConfirmed: start + 1 }]);
});

test("Ore invalide sau incompatibile nu confirmă punctul și nu blochează primirea SOS-ului", () => {
  const page = participant();
  page.log.observe(initial, "send");
  const [row] = page.rows();
  const ready = start + 500;
  const received = start + 1000;
  for (const lateGeoReady of [undefined, start - 1, start + 30000, "text", 0.1]) {
    page.log.observe({ ...initial, lateGeoReady, lateGeoConfirmed: received });
  }
  page.log.observe({ ...initial, hadFix: true, lateGeoReady: ready });
  assert.deepEqual(page.rows(), [row]);
  page.log.observe({ ...initial, lateGeoReady: ready, lateGeoConfirmed: received });
  assert.equal(page.rows()[0].lateGeoConfirmed, null);
  for (const lateGeoConfirmed of [ready - 1, received - 1, "texte", {}]) {
    page.log.observe({ ...initial, received, lateGeoReady: ready, lateGeoConfirmed });
  }
  const pending = { ...row, received, lateGeoReady: ready, lateGeoConfirmed: null };
  assert.deepEqual(page.rows(), [pending]);
  for (const invalid of [
    { ...row, lateGeoConfirmed: received }, { ...row, lateGeoReady: ready },
    { ...pending, lateGeoConfirmed: received - 1 }, { ...pending, lateGeoConfirmed: ["date"] },
    { ...pending, lateGeoReady: start + 30000 }, { ...pending, fixOutcome: "included" },
    { ...pending, lateGeoId: "amprentă" }, { ...pending, lateGeoReady: null }
  ]) {
    page.data.set(key, JSON.stringify([invalid]));
    page.reload();
    assert.deepEqual(page.rows(), []);
  }
});

test("La limita sesiunii, cele 16 schimbări nu elimină orele poziției din ultimele 20 de probe", () => {
  const page = participant();
  for (let i = 0; i < 21; i++) {
    page.log.observe(initial, "send");
    const state = { ...initial, received: start, lateGeoReady: start, lateGeoConfirmed: start + 1 };
    page.log.observe(state);
    for (let j = 0; j < 10; j++) {
      page.at(200 + j);
      page.log.observe(state, "down");
      page.log.observe(state, "up");
    }
  }
  page.reload();
  assert.equal(page.rows().length, 20);
  assert.equal(page.rows()[0].n, 2);
  assert.ok(page.rows().every(row => row.events.length === 16 && row.trimmed &&
    row.lateGeoReady === start && row.lateGeoConfirmed === start + 1));
});
