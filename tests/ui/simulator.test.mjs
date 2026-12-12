import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { openSimulator } from "./chrome.mjs";

const pending = "Livrare neconfirmată";
const received = "Primire confirmată";
const taken = "Preluare confirmată";

// Read only the rendered UI. The exercise codes, storage and transport are private.
function readScreen() {
  const text = (selector, root = document) => {
    const element = root.querySelector(selector);
    return element?.checkVisibility() ? element.innerText.trim() : "";
  };
  const phone = id => ({
    status: text(id + " [role=status] strong"),
    steps: [...document.querySelectorAll(id + " ol li small")].map(node => node.innerText),
    stops: [...document.querySelectorAll(id + " > small")].map(node => node.innerText),
  });
  return {
    error: text("#error"), mode: text("#mode"), header: text("header"),
    relay: text("#relay h2"), relayText: text("#relay"), packets: parseInt(text("#relayInfo"), 10),
    a: phone("#phone0"), b: phone("#phone1"),
    total: text("#total"),
    cases: [...document.querySelectorAll("#cases article")].map(node => node.innerText).sort(),
    feedback: text("#feedback"), hold: text("#hold"),
    ready: document.querySelectorAll("[data-send]:enabled").length,
  };
}

function checkLayout() {
  const issues = [];
  if (document.documentElement.scrollWidth > innerWidth) issues.push("Pagină prea lată");
  for (const element of document.body.querySelectorAll("*")) {
    if (!(element instanceof HTMLElement) || !element.checkVisibility()) continue;
    const rect = element.getBoundingClientRect();
    const label = element.id || element.innerText.slice(0, 40);
    if (rect.left < -1 || rect.right > innerWidth + 1 ||
        (element.clientWidth && element.scrollWidth > element.clientWidth + 1) ||
        (element.clientHeight && element.scrollHeight > element.clientHeight + 1)) {
      issues.push("Depășire " + label);
    }
    const size = parseFloat(getComputedStyle(element).fontSize);
    if (element.matches("[role=status] strong, [role=status] p, select") && size < 16) issues.push("Text mic " + label);
    if (element.matches("ol small, #total") && size < 14) issues.push("Detalii mici " + label);
    if (element.matches("button, select") && (size < 14 || rect.height < 44)) issues.push("Control mic " + label);
  }
  return { width: innerWidth, issues };
}

for (const viewport of [
  { width: 320, height: 640, mobile: true },
  { width: 1366, height: 768, mobile: false },
]) {
  test(`Simulare locală ${viewport.width} × ${viewport.height}`, async t => {
    const { evaluate, click, reset, reload } = await openSimulator(t, viewport);
    const read = async () => {
      const ui = await evaluate(readScreen);
      assert.equal(ui.error, "");
      assert.match(ui.mode, /simulare/i);
      assert.match(ui.header, /exercițiu/i);
      return ui;
    };
    async function until(description, condition) {
      const end = performance.now() + 5000;
      let ui;
      do {
        ui = await read();
        if (condition(ui)) return ui;
        await pause(20);
      } while (performance.now() < end);
      assert.fail(`${description} — ${JSON.stringify(ui)}`);
    }
    async function check(phase, a, b, count, assigned = 0) {
      const ui = await read();
      assert.ok(!ui.relayText.includes(place), "Releul afișează reperul");
      assert.deepEqual([ui.a.status, ui.b.status], [a, b], phase);
      for (const phone of [ui.a, ui.b]) {
        const confirmed = ["", pending, received, taken].indexOf(phone.status);
        assert.equal(phone.steps.length, confirmed ? 3 : 0, phase);
        phone.steps.forEach((detail, i) => {
          if (i < confirmed) assert.match(detail, /\d\d:\d\d:\d\d/, phase);
          else assert.equal(detail, "Fără confirmare", phase);
        });
      }
      assert.equal(ui.cases.length, count, phase);
      assert.match(ui.total, new RegExp(`^${count} caz.*· ${assigned} preluat`), phase);
      for (const [i, entry] of ui.cases.entries()) {
        const letter = i ? "B" : "A";
        assert.ok(entry.includes("Caz " + letter) && entry.includes(place), entry);
        assert.ok(entry.includes(assigned && !i ? "Preluat la" : "Preiau cazul " + letter), entry);
      }
      assert.deepEqual(await evaluate(checkLayout), { width: viewport.width, issues: [] }, phase);
      return ui;
    }
    async function relay(on) {
      await click("#switch");
      await until("Comutare releu", ui => ui.relay === (on ? "Releu pornit" : "Releu oprit"));
    }
    const elapsed = (start, end = performance.now()) => Math.round(end - start);
    const place = await evaluate(() => {
      const a = document.querySelector("#place0").selectedOptions[0].text;
      const b = document.querySelector("#place1").selectedOptions[0].text;
      if (!a || a !== b) throw new Error("Repere diferite");
      return a;
    });
    const initial = await check("Început", "", "", 0);
    assert.equal(initial.ready, 2);
    assert.equal(initial.relay, "Releu oprit");

    const sentA = performance.now();
    await click('[data-send="0"]');
    await until("Trimitere A", ui => ui.a.status === pending);
    await pause(700);
    await check("Fără traseu direct", pending, "", 0);
    await click('[data-stop="0"]');
    const stopped = await until("Oprire A", ui => ui.a.stops.length === 1);
    t.diagnostic(`A fără răspuns, observat ${elapsed(sentA)} ms. ${stopped.a.stops[0]}`);
    assert.match(stopped.a.stops[0], /Fără răspuns după \d+,\d s/);
    await reload();
    assert.deepEqual((await check("Oprire salvată", pending, "", 0)).a, stopped.a);

    await click('[data-resume="0"]');
    const started = performance.now();
    await relay(true);
    await until("A la dispecerat", ui => ui.cases.length === 1);
    const deskA = performance.now();
    await until("Primire pe A", ui => ui.a.status === received);
    const receiptA = performance.now();
    await check("Primire A", received, "", 1);

    // Keep B without a receipt while the operator can already see B.
    if (!(await read()).hold) await click("#experiments > summary");
    await until("Experimente", ui => ui.hold);
    await click("#hold");
    await until("Răspunsuri blocate", ui => ui.hold.includes("Permite"));
    const sentB = performance.now();
    await click('[data-send="1"]');
    await until("B la dispecerat", ui => ui.cases.length === 2);
    const deskB = performance.now();
    await pause(400);
    await check("B așteaptă răspuns", received, pending, 2);
    await click('[data-stop="1"]');
    const stoppedB = await until("Oprire B", ui => ui.b.stops.length === 1);
    assert.match(stoppedB.b.stops[0], /Fără răspuns după \d+,\d s/);
    t.diagnostic(`B cu răspuns blocat, observat ${elapsed(sentB)} ms. ${stoppedB.b.stops[0]}`);
    await relay(false);
    await click("#hold");
    await until("Răspunsuri permise", ui => ui.hold.includes("Blochează"));
    await relay(true);
    await click("#wrong");
    await until("Copie A pe B", ui => /Telefon B.*copie ignorată/.test(ui.feedback));
    await check("Copia A nu confirmă primirea pentru B", received, pending, 2);
    await click('[data-resume="1"]');
    await until("Primire pe B", ui => ui.b.status === received);
    const receiptB = performance.now();

    await relay(false);
    const before = await check("Întrerupere", received, received, 2);
    await pause(2000);
    await click('#cases [data-take="0"]');
    await until("Operatorul preia A", ui => ui.cases[0].includes("Preluat la"));
    const operator = performance.now();
    await pause(1700);
    const offline = await check("Preluare fără releu", received, received, 2, 1);
    assert.deepEqual([offline.a, offline.b], [before.a, before.b]);
    const reconnect = performance.now();
    await relay(true);
    await until("Preluare pe A", ui => ui.a.status === taken);
    const confirmed = performance.now();
    const online = await check("Preluare selectivă", taken, received, 2, 1);
    assert.deepEqual(online.b, before.b);
    t.diagnostic(`A de la trimitere în ms — dispecerat ${elapsed(sentA, deskA)}, ` +
      `primire pe telefon ${elapsed(sentA, receiptA)}, preluare pe telefon ${elapsed(sentA, confirmed)}.`);
    t.diagnostic(`A în ms — pornire releu → primire ${elapsed(started, receiptA)}, ` +
      `dispecerat → operator ${elapsed(deskA, operator)}, operator → telefon ${elapsed(operator, confirmed)}, ` +
      `reconectare → telefon ${elapsed(reconnect, confirmed)}.`);
    t.diagnostic(`B de la trimitere în ms — dispecerat ${elapsed(sentB, deskB)}, ` +
      `primire pe telefon ${elapsed(sentB, receiptB)}.`);

    // Stop automatic retries before counting the duplicate's round trip.
    await click('[data-stop="1"]');
    await until("Oprire după primire", ui => ui.b.stops.length === 2);
    await pause(500);
    const stable = await check("Înainte de copii", taken, received, 2, 1);
    assert.match(stable.b.stops[1], /Fără preluare confirmată după \d+,\d s/);
    async function unchanged(phase) {
      const current = await check(phase, taken, received, 2, 1);
      assert.deepEqual([current.a, current.b, current.cases], [stable.a, stable.b, stable.cases], phase);
    }
    await click("#repeat");
    await until("Retransmitere A dus-întors", ui => ui.packets >= stable.packets + 2);
    await unchanged("Alertă duplicată");
    await click("#replay");
    await until("Confirmare veche A", ui => /Telefon A.*copie ignorată/.test(ui.feedback));
    await unchanged("Confirmare întârziată");
    await click("#wrong");
    await until("Copie după preluare", ui => /Telefon B.*copie ignorată/.test(ui.feedback));
    await unchanged("Copie greșit direcționată");
    await reload();
    await unchanged("După reîncărcare");
    await reset(false);
    await unchanged("Resetare anulată");
    t.diagnostic(`B fără preluare, observat ${elapsed(sentB)} ms de la trimitere.`);
    await reset(true);
    await until("Resetare", ui => ui.ready === 2);
    await check("Resetare acceptată", "", "", 0);
    await reload();
    assert.deepEqual(await check("Resetare persistentă", "", "", 0), initial);
  });
}
