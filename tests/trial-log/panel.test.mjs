import test, { after } from "node:test";
import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import "../../web/mesh.js";

// Driverul proiectului creează profilurile lângă propriul fișier.
const dir = fileURLToPath(new URL("build/", import.meta.url));
await mkdir(dir, { recursive: true });
const run = await mkdtemp(join(dir, "panou-"));
after(() => rm(run, { recursive: true, force: true }));
const driver = join(run, "chrome.mjs");
await copyFile(new URL("../ui/chrome.mjs", import.meta.url), driver);
const { openSimulator } = await import(pathToFileURL(driver));
const url = new URL("panel.html", import.meta.url).href;
const viewport = { width: 320, height: 640, mobile: true };

async function openPanel(page) {
  await page.click("#trialLog summary");
  return page.evaluate(async () => {
    // "toggle" se livrează separat de atingere.
    for (let i = 0; i < 20 && !document.querySelector("#trialLog p"); i++) {
      await new Promise(requestAnimationFrame);
    }
    return {
      open: document.querySelector("#trialLog details").open,
      overflow: document.documentElement.scrollWidth > innerWidth,
      text: document.querySelector("#trialLog").innerText,
      cards: Array.from(document.querySelectorAll("#trialLog article"), item => item.innerText)
    };
  });
}

test("Panou la cerere, în ordine inversă, cu timpi locali și stări lizibile după reîncărcare", async t => {
  const page = await openSimulator(t, viewport, url);
  const collapsed = await page.evaluate(() => {
    const root = document.getElementById("trialLog");
    TrialLog.mount(root);
    const sent = new Date(2026, 11, 12, 20, 1, 0).getTime();
    let now = sent;
    Date.now = () => now;
    const first = { sent, received: null, taken: null, until: sent + 120000, stops: [] };
    TrialLog.observe(first, "send");
    now += 1250;
    const receipt = { ...first, received: now };
    TrialLog.observe(receipt);
    now += 750;
    TrialLog.observe({ ...receipt, until: null });
    now += 2000;
    const retry = { ...receipt, until: now + 120000 };
    TrialLog.observe(retry);
    now += 1000;
    TrialLog.observe(retry, "down");
    now = retry.until + 500;
    TrialLog.observe({ ...retry, until: null, taken: now, stops: [{ at: retry.until, received: true }] });
    now += 1000;
    const second = { ...first, sent: now, until: now + 120000 };
    TrialLog.observe(second, "send");
    now += 31000;
    TrialLog.observe({ ...second, until: null, stops: [{ at: now, received: false }] });
    TrialLog.mount(root);
    return root.innerText;
  });
  assert.equal(collapsed, "Jurnal SOS · 2 probe");
  const before = await openPanel(page);
  assert.equal(before.open, true);
  assert.equal(before.overflow, false);
  assert.equal(before.cards.length, 2);
  const [second, first] = before.cards;
  assert.match(second, /Proba 2/);
  assert.match(second, /Încercare oprită · Fără confirmare/);
  assert.match(second, /Oprire · fără confirmare · 20:03:36,500 \(\+31 s\)/);
  assert.doesNotMatch(second, /preluare|primire/i);
  assert.match(first, /Trimitere · 20:01:00,000/);
  assert.match(first, /Primire confirmată · 20:01:01,250 \(\+1,25 s\)/);
  assert.match(first, /Pauză · înapoi la SOS/);
  assert.match(first, /Reluarea aceleiași alerte/);
  assert.match(first, /Legătură Bluetooth întreruptă/);
  assert.match(first, /Termen expirat · fără preluare confirmată/);
  assert.match(first, /Preluare confirmată târziu · 20:03:04,500 \(\+124,5 s\)/);
  assert.ok(first.indexOf("Primire confirmată") < first.indexOf("Pauză"));
  assert.ok(first.indexOf("Termen expirat") < first.indexOf("Preluare confirmată târziu"));
  await page.reload();
  await page.evaluate(() => TrialLog.mount(document.getElementById("trialLog")));
  assert.deepEqual(await openPanel(page), before);
  await page.evaluate(() => TrialLog.reset());
  const empty = await openPanel(page);
  assert.match(empty.text, /Nicio probă/);
  assert.equal(empty.cards.length, 0);
  assert.equal(await page.evaluate(() => sessionStorage.length), 0);
});

test("Punctul pregătit după preluare rămâne neconfirmat până la răspunsul propriu", async t => {
  const page = await openSimulator(t, viewport, url);
  const sent = await page.evaluate(() => {
    TrialLog.mount(document.getElementById("trialLog"));
    const sent = new Date(2026, 11, 12, 21, 0, 0).getTime();
    const initial = { sent, place: null, geo: null, received: null, taken: null, until: sent + 120000, stops: [] };
    for (const reason of ["cancelled", "expired", "preparing"]) {
      window.SosFix = { lastOutcome: () => reason };
      TrialLog.observe(initial, "send");
    }
    const taken = { ...initial, received: sent + 1000, taken: sent + 2000, until: null };
    TrialLog.observe(taken);
    TrialLog.observe({ ...taken, lateGeoReady: sent + 3500, lateGeoId: "amprentă privată" });
    return sent;
  });
  const pending = await openPanel(page);
  assert.equal(pending.overflow, false);
  assert.match(pending.cards[2], /partajare oprită/);
  assert.match(pending.cards[1], /poziția sau acordul a expirat/);
  assert.doesNotMatch(pending.text, /SOS fără locație|ai renunțat|amprentă privată|confirmată de dispecerat/);
  assert.match(pending.cards[0], /La trimiterea inițială · telefonul căuta încă poziția/);
  assert.match(pending.cards[0], /Preluare confirmată · 21:00:02,000/);
  assert.match(pending.cards[0], /Poziție după SOS · pregătită pe telefon · 21:00:03,500 \(\+3,5 s\)/);
  assert.match(pending.cards[0], /Poziție după SOS · fără confirmare de la dispecerat/);
  assert.ok(await page.evaluate(sent => {
    const before = JSON.stringify(sessionStorage);
    TrialLog.sending({sent}, true);
    const text = document.querySelector("#trialLog").innerText;
    return /trimitere în curs · fără confirmare de la dispecerat/.test(text) &&
      !text.includes("confirmată de dispecerat") && JSON.stringify(sessionStorage) === before;
  }, sent), "Trimiterea în curs se vede doar în pagina activă, fără date noi în jurnal");
  await page.reload();
  await page.evaluate(() => TrialLog.mount(document.getElementById("trialLog")));
  assert.equal((await openPanel(page)).cards[0], pending.cards[0]);
  await page.reload();
  await page.evaluate(sent => {
    TrialLog.mount(document.getElementById("trialLog"));
    TrialLog.observe({ sent, place: null, geo: null, received: sent + 1000, taken: sent + 2000,
      until: null, stops: [], lateGeoReady: sent + 3500, lateGeoConfirmed: sent + 43000 });
  }, sent);
  const { cards, overflow } = await openPanel(page);
  assert.equal(overflow, false);
  assert.equal(cards.length, 3);
  assert.match(cards[0], /Poziție după SOS · confirmată de dispecerat · 21:00:43,000 \(\+43 s\)/);
  assert.match(cards[0], /La trimiterea inițială · telefonul căuta încă poziția/);
  assert.doesNotMatch(cards[0], /SOS fără locație|fără confirmare|târziu|Localizare după SOS/);
  assert.ok(cards[0].indexOf("Preluare confirmată") < cards[0].indexOf("pregătită pe telefon"));
  assert.ok(cards[0].indexOf("pregătită pe telefon") < cards[0].indexOf("confirmată de dispecerat"));
});

test("Jurnal disponibil în memorie când se umple stocarea. SOS are stocare separată", async t => {
  const page = await openSimulator(t, viewport, url);
  await page.evaluate(() => {
    localStorage.setItem("gazdă", "starea alertei");
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (...args) {
      if (this === sessionStorage) throw new DOMException("Stocare plină", "QuotaExceededError");
      original.apply(this, args);
    };
    TrialLog.mount(document.getElementById("trialLog"));
    const sent = Date.now();
    window.SosFix = { lastOutcome() { throw Error("Diagnostic indisponibil"); } };
    const state = { sent, received: null, taken: null, until: sent + 120000, stops: [], place: null, geo: null };
    TrialLog.observe(state, "send");
    TrialLog.observe({ ...state, lateGeoReady: sent });
  });
  const result = await openPanel(page);
  assert.match(result.text, /doar în memorie/);
  assert.match(result.cards[0], /La trimiterea inițială · poziție lipsă · motiv necunoscut/);
  assert.match(result.cards[0], /Poziție după SOS · fără confirmare de la dispecerat/);
  assert.match(result.cards[0], /În așteptare · Fără confirmare/);
  assert.equal(result.overflow, false);
  assert.equal(await page.evaluate(() => {
    TrialLog.reset();
    return localStorage.getItem("gazdă");
  }), "starea alertei");
});

// Aplicația completă, cu o punte Android fictivă și contractul lastOutcome simulat.
function setup(code) {
  if (performance.getEntriesByType("navigation")[0].type === "navigate") {
    localStorage.setItem("voost.local.1", JSON.stringify({ role: "phone", code }));
  }
  window.probe = { reads: 0, outcome: "denied" };
  window.Voost = {
    configure(slot) { probe.slot = slot; },
    setActive(slot, active) { probe.active = active; },
    prepareFix(slot) { meshFix(slot, slot ? "denied" : "ready"); },
    cancelFix() {},
    takeFix() { return JSON.stringify({ lat: 12.345678, lon: -65.432123, accuracy: 18, ageMs: 21 }); },
    send(port, slot, packet) { probe.packet = packet; }
  };
  addEventListener("DOMContentLoaded", () => {
    // Chiar dacă diagnosticul pretinde că și A a fost refuzat, A are punct.
    window.SosFix = { ...SosFix, lastOutcome() { probe.reads++; return probe.outcome; } };
  });
}

const app = (t, code) => openSimulator(t, viewport, new URL("../../web/index.html", import.meta.url).href,
  `(${setup})(${JSON.stringify(code)})`, true);
const journal = page => page.evaluate(() => JSON.parse(sessionStorage.getItem("voost.trial-log.1") ?? "[]"));
const connect = page => page.evaluate(() => {
  meshLink(1 << probe.slot, 0, "ready");
  return probe.packet;
});
const deliver = (page, reply) => page.evaluate(packet => meshFrame(probe.slot, probe.slot, packet, "ble"), reply);

async function submit(page, fail = false) {
  await page.click("#alternative");
  await page.click("#orbitSubmit");
  await page.evaluate(async fail => {
    const deadline = performance.now() + 5000;
    while (fail ? document.getElementById("error").hidden : !probe.active) {
      if (performance.now() > deadline) throw Error("SOS nu a ajuns în starea așteptată");
      await new Promise(requestAnimationFrame);
    }
  }, fail);
}

for (const chosen of [0, 1]) {
  test("A cu punct, B fără permisiune, reluare și preluare doar pe " + "AB"[chosen], async t => {
    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    const desk = new Mesh.Desk(codes);
    const pages = await Promise.all(codes.map(code => app(t, code)));
    const packets = [], replies = [];
    for (const [slot, page] of pages.entries()) {
      await page.click("#fixToggle");
      await submit(page);
      const [row] = await journal(page);
      assert.deepEqual([row.fixOutcome, row.received, row.taken], [slot ? "denied" : "included", null, null]);
      assert.deepEqual(Object.keys(row).sort(), [
        "events", "fixOutcome", "lateReceipt", "lateTake", "n", "received", "sent", "stopCount", "taken", "trimmed", "until"
      ]);
      assert.deepEqual(await page.evaluate(() => [
        Object.keys(sessionStorage), Object.keys(localStorage), localStorage["voost.local.1"].includes("fixOutcome"),
        /12\.345678|-65\.432123/.test(JSON.stringify(sessionStorage))
      ]), [["voost.trial-log.1"], ["voost.local.1"], false, false]);
      packets[slot] = await connect(page);
      await deliver(page, await desk.receive(slot, packets[slot]));
      assert.equal(await page.evaluate(() => probe.reads), slot ? 1 : 0);
      assert.equal(!!desk.state[slot].geo, !slot);
      assert.equal("fixOutcome" in desk.state[slot], false);
      await page.click("[data-stop]");
      await page.reload();
    }
    assert.ok(desk.take(desk.state[chosen].id, chosen));
    for (const [slot, page] of pages.entries()) {
      const [row] = await journal(page);
      assert.notEqual(row.received, null);
      assert.equal(row.taken, null);
      await page.click("[data-resume]");
      assert.equal(await connect(page), packets[slot]);
      replies[slot] = await desk.receive(slot, packets[slot]);
    }
    await deliver(pages[1 - chosen], replies[chosen]);
    for (const [slot, page] of pages.entries()) {
      await deliver(page, replies[slot]);
      const rows = await journal(page);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].taken !== null, slot === chosen);
      assert.deepEqual(rows[0].events.map(([kind]) => kind), ["stopReceived", "retry"]);
      assert.deepEqual(await page.evaluate(() => [probe.reads, document.querySelector("#orbitTitle").innerText]),
        [0, slot === chosen ? "Alertă preluată" : "Alertă primită"]);
      const { cards, overflow } = await openPanel(page);
      assert.equal(overflow, false);
      assert.match(cards[0], slot ? /La trimiterea inițială · permisiune de localizare refuzată/ :
        /La trimiterea inițială · telefonul a inclus poziția/);
      assert.doesNotMatch(cards[0], /SOS fără locație|Localizare după SOS/);
      assert.match(cards[0], /Primire confirmată/);
      assert.equal(cards[0].includes("Preluare confirmată"), slot === chosen);
    }
    assert.equal(desk.state.length, 2);
    assert.equal(desk.state.filter(c => c.taken !== null).length, 1);
  });
}

test("Salvarea nereușită nu lasă o fișă. O eroare a jurnalului nu împiedică următorul SOS", async t => {
  const code = Mesh.newCode(0);
  const page = await app(t, code);
  const desk = new Mesh.Desk([code]);
  await page.click("#fixToggle");
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage) {
        Storage.prototype.setItem = save;
        throw Error("Salvare refuzată");
      }
      save.call(this, key, value);
    };
  });
  await submit(page, true);
  assert.deepEqual(await journal(page), []);
  assert.equal(await page.evaluate(() => !!probe.active || !!probe.packet), false);
  await page.evaluate(() => { probe.outcome = "off"; });
  await submit(page);
  await deliver(page, await desk.receive(0, await connect(page)));
  assert.equal(desk.state[0].geo, null);
  assert.deepEqual((await journal(page)).map(r => r.fixOutcome), ["off"]);
  await page.click("#backSOS");
  await page.evaluate(() => {
    const observe = TrialLog.observe;
    TrialLog.observe = (state, event) => {
      if (event === "send") throw Error("Jurnal indisponibil");
      observe(state, event);
    };
  });
  await submit(page);
  await deliver(page, await desk.receive(0, await connect(page)));
  assert.equal(desk.state.length, 2);
  assert.deepEqual((await journal(page)).map(r => [r.fixOutcome, r.received !== null]), [["off", true], ["unknown", true]]);
  await page.reset(true);
  assert.equal(await page.evaluate(() => sessionStorage.length + localStorage.length), 0);
});
