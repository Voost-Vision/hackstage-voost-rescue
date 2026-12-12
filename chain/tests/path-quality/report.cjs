"use strict";

const assert = require("node:assert/strict");
const { variants, withRadio } = require("./variants.cjs");
const { trials, trial } = require("./trials.cjs");

async function measure(specs = trials) {
  const results = {};
  for (const name of Object.keys(variants)) {
    results[name] = await withRadio(name, async radio => {
      const runs = [];
      for (const spec of specs) {
        for (const chosen of [0, 1]) {
          try { runs.push(await trial(radio, spec, chosen)); }
          catch (error) {
            error.message = [name, spec.id, "AB"[chosen], error.message].join(" · ");
            throw error;
          }
        }
      }
      return runs;
    });
  }
  return results;
}

const present = value => value !== null;
const reconnects = count => Math.max(0, count - 1);
const phoneReconnects = r => reconnects(r.registrations[0]) + reconnects(r.registrations[1]);

function summarize(runs) {
  const sum = count => runs.reduce((n, r) => n + count(r), 0);
  return {
    runde: runs.length,
    alerte: runs.length * 2,
    cazuri: sum(r => r.desk.filter(present).length),
    primiri: sum(r => r.receipts.filter(present).length),
    actiuni: sum(r => Number(present(r.action))),
    preluari: sum(r => Number(present(r.returnMs))),
    complete: sum(r => Number(r.receipts.every(present) && present(r.returnMs))),
    scanariL: sum(r => r.scans.length),
    incercariL: sum(r => r.attempts.length),
    refuzuriL: sum(r => r.attempts.filter(a => a[2] === "miss").length),
    caderiL: sum(r => r.losses.length),
    reconectariL: sum(r => reconnects(r.route.length)),
    reconectariAB: sum(phoneReconnects)
  };
}

// A missing reply has no latency. Count gains and losses before computing
// differences on the intersection. Never pair two different slots or trials.
function compare(base, runs, field) {
  assert.equal(base.length, runs.length);
  const values = r => {
    if (field === "taken") return [r.taken["AB".indexOf(r.chosen)]];
    if (field === "receipts") return r.receipts;
    return [r.returnMs];
  };
  const delta = { plus: 0, minus: 0, lipsa: 0, maiRepede: 0, egal: 0, maiTarziu: 0, totalMs: 0 };
  for (const [i, row] of runs.entries()) {
    const ref = base[i];
    assert.deepEqual([row.id, row.chosen, row.end], [ref.id, ref.chosen, ref.end]);
    const old = values(ref);
    for (const [slot, value] of values(row).entries()) {
      if (value === null) delta[old[slot] === null ? "lipsa" : "minus"]++;
      else if (old[slot] === null) delta.plus++;
      else {
        const ms = value - old[slot];
        delta[ms < 0 ? "maiRepede" : ms > 0 ? "maiTarziu" : "egal"]++;
        delta.totalMs += ms;
      }
    }
  }
  return delta;
}

function report(results) {
  const byVariant = fn => Object.fromEntries(Object.entries(results).map(([name, runs]) => [name, fn(runs)]));
  const paired = field => byVariant(runs => compare(results.produs, runs, field));
  const extra = (runs, metric) => runs.filter((r, i) => metric(r) > metric(results.produs[i])).length;
  return {
    simulare: true, unitate: "ms", total: byVariant(summarize),
    rundeCuCostCrescut: byVariant(runs => ({
      incercariL: extra(runs, r => r.attempts.length),
      caderiL: extra(runs, r => r.losses.length),
      reconectariL: extra(runs, r => reconnects(r.route.length)),
      reconectariAB: extra(runs, phoneReconnects)
    })),
    primire: paired("receipts"), preluare: paired("taken"), retur: paired("returnMs"), results
  };
}

async function main(args) {
  const json = args.includes("--json");
  const names = args.filter(arg => arg !== "--json");
  const specs = names.length ? names.map(name => trials.find(t => t.id === name)) : trials;
  if (specs.includes(undefined)) throw new Error("Scenarii disponibile · " + trials.map(t => t.id).join(", "));
  const data = report(await measure(specs));
  if (json) return console.log(JSON.stringify(data, null, 2));
  console.log("SIMULARE · 2 alerte pe rundă · timpi în ms · reconectări după prima înregistrare");
  console.table(data.total);
  console.log("Runde cu cost crescut față de produs");
  console.table(data.rundeCuCostCrescut);
  for (const [field, label] of [["primire", "Trimitere → primire pe telefon"],
    ["preluare", "Trimitere → preluare pe telefon"], ["retur", "Acțiune → preluare pe telefon"]]) {
    console.log(label + " · față de produs · totalMs însumează diferențele numai între confirmări comune");
    console.table(data[field]);
  }
  if (names.length) {
    for (const [name, rows] of Object.entries(data.results)) {
      for (const r of rows) console.log(name, JSON.stringify(r));
    }
  }
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});

module.exports = { measure, compare, report };
