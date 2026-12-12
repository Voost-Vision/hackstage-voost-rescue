"use strict";

const assert = require("node:assert/strict");
const { before, test } = require("node:test");
const { measure, compare, report } = require("./report.cjs");
const { trials, trial } = require("./trials.cjs");
const { withRadio } = require("./variants.cjs");

let data;
before(async () => { data = report(await measure()); });

function run(id, variant = "produs", chosen = "A") {
  const match = data.results[variant].find(row => row.id === id && row.chosen === chosen);
  assert.ok(match, [id, variant, chosen].join(" "));
  return match;
}
const path = row => row.route.map(r => r[1]).join("");

test("toate scenariile au cele două alegeri și aceleași limite de timp", () => {
  assert.equal(new Set(trials.map(t => t.id)).size, 22);
  for (const [name, rows] of Object.entries(data.results)) {
    assert.equal(rows.length, 44);
    for (const fixture of trials) {
      const a = run(fixture.id, name);
      const b = run(fixture.id, name, "B");
      assert.equal(a.end, fixture.end ?? 12000);
      for (const field of ["end", "scans", "attempts", "route", "losses", "registrations", "desk", "receipts"])
        assert.deepEqual(a[field], b[field], field + " în " + fixture.id);
    }
  }
});

test("scurtă și lungă, pragul de 12 dB și ambele ordini ale anunțurilor", () => {
  assert.equal(path(run("scurta")), "R");
  assert.equal(path(run("lunga")), "M");
  assert.deepEqual(run("scurta").receipts, [1581, 1589]);
  assert.deepEqual(run("lunga").receipts, [1595, 1603]);
  for (const order of ["RM", "MR"]) {
    const row = run("egal-" + order);
    assert.equal(row.seen.map(e => e[1]).join(""), order);
    assert.equal(path(row), "R");
    assert.equal(path(run(row.id, "semnal")), "M");
  }
  assert.equal(path(run("diferenta-13")), "M");
});

test("același RSSI oscilant, vecini diferiți dispar · mediana câștigă și pierde", () => {
  const left = run("varf-pleaca-R"), right = run("varf-pleaca-M");
  assert.deepEqual(left.seen, right.seen);
  assert.deepEqual(left.seen.map(x => x[0]), [5, 5, 105, 230, 405, 530]);
  assert.equal(path(left), "RM");
  assert.equal(path(right), "R");
  assert.equal(left.returnMs, null);
  assert.ok(right.returnMs > 0);
  assert.equal(path(run(left.id, "mediana")), "M");
  assert.equal(path(run(right.id, "mediana")), "MR");
  assert.ok(run(left.id, "mediana").returnMs > 0);
  assert.equal(run(right.id, "mediana").returnMs, null);
  assert.equal(data.preluare.mediana.plus, 2);
  assert.equal(data.preluare.mediana.minus, 2);
  assert.equal(data.rundeCuCostCrescut.mediana.reconectariL, 2);
});

test("sosirea târzie, scurtarea condiționată și schimbarea RSSI în fereastră", () => {
  assert.equal(path(run("tarziu-450")), "R");
  assert.equal(path(run("tarziu-450", "rapid")), "MR");
  assert.equal(path(run("tarziu-450", "pereche")), "R");
  assert.equal(path(run("tarziu-750")), "MR");
  assert.equal(path(run("tarziu-750", "extins")), "R");
  assert.equal(path(run("rezerva-tarzie", "rapid")), "RM");
  assert.equal(path(run("inversare", "pereche")), "MR");
  assert.equal(path(run("inversare")), "R");
  assert.equal(run("tarziu-450", "rapid").returnMs, 5007);
  assert.equal(run("tarziu-450").returnMs, 961);
});

test("deplasarea schimbă calea la pierdere, iar un vecin mai puternic singur nu o schimbă", () => {
  const move = run("deplasare");
  assert.equal(path(move), "RMR");
  assert.deepEqual(move.losses, [[2450, "R"], [8200, "M"]]);
  assert.deepEqual(move.attempts[1], [2700, "M", "connect"]);
  assert.deepEqual(move.scans, [0, 9700]);
  assert.equal(path(run("dupa-alegere")), "M");
  assert.equal(run("dupa-alegere").attempts.length, 1);
});

test("vecin dispărut înainte de conectare, rezervă absentă sau ieșită din termen", () => {
  const first = run("dispare-inainte");
  assert.deepEqual(first.attempts, [[1355, "R", "miss"], [1605, "M", "connect"]]);
  assert.equal(path(first), "M");
  assert.equal(run("rezerva-absenta").attempts[1][2], "miss");
  const stale = run("rezerva-veche");
  assert.deepEqual(stale.scans, [0, 18500]);
  assert.equal(stale.attempts[1][0], 19855);
});

for (const chosen of "AB") test("pauză · preluare doar " + chosen + " după întoarcere prin M", () => {
  const slot = "AB".indexOf(chosen);
  for (const name of Object.keys(data.results)) {
    const row = run("pauza", name, chosen);
    assert.equal(path(row), "RM");
    assert.deepEqual(row.registrations, [2, 2]);
    assert.ok(row.desk.every(t => t !== null));
    assert.ok(row.receipts.every(t => t !== null && t < 2450));
    assert.equal(row.action - row.desk[slot], 2000);
    assert.ok(row.action > 2450 && row.action < 5000);
    assert.deepEqual(row.atTake, { receipts: row.receipts, taken: [null, null], ready: [false, false] });
    assert.ok(row.taken[slot] > row.route[1][0]);
    assert.equal(row.taken[1 - slot], null);
    assert.equal(row.returnMs, 5028);
  }
  assert.equal(run("pauza", "produs", chosen).taken[slot], [8595, 8603][slot]);
});

test("limita observației păstrează livrarea fără răspuns și separă lipsa acțiunii", () => {
  const late = run("apare-la-final");
  assert.deepEqual(late.desk, [null, null]);
  assert.deepEqual(run("apare-la-final", "rapid").receipts, [11895, 11903]);
  assert.deepEqual(late.receipts, [null, null]);
  assert.equal(late.action, null);
  const missing = run("fara-retur");
  assert.ok(missing.action > 0);
  assert.equal(missing.returnMs, null);
  assert.deepEqual(missing.receipts, missing.atTake.receipts);
  assert.equal(run("absent").end, 120000);
  assert.equal(run("absent").attempts.length, 0);
  assert.ok(run("absent").scans.length > 1);
  assert.deepEqual(run("absent").desk, [null, null]);
});

test("o intrare descoperită la limita scanării ajunge la stație înaintea confirmărilor", async () => {
  const spec = trials.find(row => row.id === "apare-la-final");
  await withRadio("produs", async radio => {
    for (const chosen of [0, 1]) {
      const row = await trial(radio, { ...spec, end: 12031 }, chosen);
      assert.deepEqual(row.desk, [12027, null]);
      assert.deepEqual(row.receipts, [null, null]);
      assert.equal(row.action, null);
      assert.deepEqual(row.taken, [null, null]);
      const both = await trial(radio, { ...spec, end: 12180 }, chosen);
      assert.deepEqual(both.desk, [12027, 12035]);
      assert.deepEqual(both.receipts, [12048, 12056]);
      assert.deepEqual(both.taken, [null, null]);
    }
  });
});

test("costul și timpii sunt calculați în perechi, cu toate lipsurile vizibile", () => {
  const { produs, rapid, extins } = data.total;
  assert.equal(produs.alerte, 88);
  assert.equal(produs.primiri, 72);
  assert.equal(rapid.primiri, 76);
  assert.equal(extins.primiri, 68);
  assert.equal(produs.reconectariAB, 20);
  assert.equal(rapid.reconectariAB, 32);
  assert.equal(data.rundeCuCostCrescut.rapid.reconectariAB, 6);
  assert.equal(data.primire.rapid.plus, 4);
  assert.equal(data.primire.rapid.maiRepede, 72);
  assert.equal(data.retur.rapid.maiTarziu, 24);
  for (const [name, row] of Object.entries(data.total)) {
    assert.equal(row.complete, 32);
    for (const field of ["primire", "preluare", "retur"]) {
      const { plus, minus, lipsa, maiRepede, egal, maiTarziu } = data[field][name];
      const common = maiRepede + egal + maiTarziu;
      assert.equal(common + plus + minus + lipsa, field === "primire" ? row.alerte : row.runde);
      assert.equal(common + plus, field === "primire" ? row.primiri : row.preluari);
    }
  }
  assert.throws(() => compare([run("pauza")], [run("lunga")], "receipts"), assert.AssertionError);
});
