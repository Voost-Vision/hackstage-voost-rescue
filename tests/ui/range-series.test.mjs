import test from "node:test";
import assert from "node:assert/strict";
import { openSimulator } from "./chrome.mjs";

// Pagina și Web Crypto sunt cele ale aplicației. Numai puntea BLE și timpul
// probei sunt simulate. Nu transmitem nimic în afara paginii.
function installBridge() {
  const wait = window.setTimeout.bind(window);
  const timers = new Map();
  let time = 0, next = 0;
  performance.now = () => time;
  window.setTimeout = (fn, delay) => {
    timers.set(++next, { fn, due: time + delay });
    return next;
  };
  window.clearTimeout = id => timers.delete(id);
  window.tick = ms => {
    time += ms;
    for (const [id, timer] of [...timers]) {
      if (timer.due <= time && timers.delete(id)) timer.fn();
    }
  };
  window.started = async () => {
    for (let i = 0; i < 500; i++) {
      if (document.querySelector("#rp-time").textContent === "10 s") return;
      await new Promise(resolve => wait(resolve, 10));
    }
    throw Error("Încercarea nu a pornit");
  };
  window.outbox = [];
  window.Voost = {
    configure() {},
    send(port, slot, packet) { outbox.push({ port, slot, packet }); }
  };
  window.echo = async () => {
    const { port, slot, packet } = outbox.at(-1);
    await meshFrame(port === 0 ? 2 : 0, slot, packet, "ble");
  };
  window.fill = (name, value) => {
    const field = document.querySelector("#rp-" + name);
    field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  };
  window.saved = () => JSON.parse(localStorage.getItem("voost.range.1"));
  window.numbers = () => [...document.querySelectorAll("[data-series]")].map(e => Number(e.dataset.series));
  window.groups = () => [...document.querySelectorAll("#rp-history article")].map(e => e.innerText);
}

async function setup(t, samples = [], width = 320) {
  const page = await openSimulator(t, { width, height: 640, mobile: true }, undefined, `(${installBridge})()`);
  if (samples.length) {
    await page.evaluate(rows => localStorage.setItem("voost.range.1", JSON.stringify(rows)), samples);
  }
  await page.click("[data-role=range]");
  return page;
}

function layout() {
  const errors = [];
  if (document.documentElement.scrollWidth > innerWidth) errors.push("Pagină prea lată");
  for (const e of document.querySelectorAll("#rp-series *, #rp-history *")) {
    if (!e.checkVisibility()) continue;
    const rect = e.getBoundingClientRect();
    if (rect.left < 0 || rect.right > innerWidth || (e.clientWidth && e.scrollWidth > e.clientWidth + 1) ||
        (e.matches("button, input, summary") && (rect.height < 44 || rect.width < 44)) ||
        parseFloat(getComputedStyle(e).fontSize) < 14) errors.push(e.id || e.innerText);
  }
  return errors;
}

function row(attempt, extras = {}) {
  return { relays: 3, firstM: 5, m: 20, table: false, size: 5, attempt, result: "ok",
    ms: 300 + attempt, sentMs: 0, replyMs: 100, lost: false, rssi: { "-77": 1 }, ...extras };
}

test("Două serii de cinci la aceleași distanțe · timpi, pierderi și RSSI după redeschidere", async t => {
  const { click, evaluate, reload } = await setup(t);
  await click('[data-relays="3"]');
  await click("#rp-table");
  await evaluate(() => {
    fill("input", "0");
    fill("last", "20");
    meshLink(7, 0, "ready");
  });
  assert.equal(await evaluate(() => document.querySelector("#rp-table").getAttribute("aria-pressed")), "false");
  await click("#rp-five");
  await evaluate(async () => {
    for (let i = 0; i < 5; i++) {
      if (i) tick(1000);
      await started();
      meshSignal(-60 - i);
      tick(120);
      await echo();
      tick(100 + i * 10);
      await echo();
    }
  });
  await click('[data-series="1"] summary');
  assert.equal(await evaluate(() => document.querySelector(".rp-correct").checkVisibility()), true);
  await click("#rp-repeat");
  assert.deepEqual(await evaluate(async () => {
    await started();
    const previous = [numbers(), document.querySelector(".rp-correct").checkVisibility()];
    for (let i = 0; i < 5; i++) {
      if (i === 3) meshLink(7, 0, "ready");
      if (i) tick(1000);
      await started();
      if (i === 2) {
        tick(10000);
        continue;
      }
      meshSignal(-80 - i);
      tick(300);
      await echo();
      if (i === 1) {
        meshLink(0, 0, "retry");
        tick(9700);
      } else {
        tick(400 + i * 10);
        await echo();
      }
    }
    return previous;
  }), [[1], false]);
  const before = await evaluate(() => saved());
  assert.equal(before.length, 10);
  assert.deepEqual(before.map(s => s.attempt), [1,2,3,4,5,1,2,3,4,5]);
  for (const sample of before) {
    assert.deepEqual(Object.keys(sample).sort(), Object.keys(row(1)).sort());
    assert.deepEqual([sample.firstM, sample.m, sample.table], [0,20,false]);
  }
  await reload();
  assert.deepEqual(await evaluate(() => [numbers(), outbox.length, document.querySelector("#rp-input").value,
    document.querySelector("#rp-last").value]), [[2,1], 0, "0", "20"]);
  const totals = await evaluate(() => groups());
  assert.equal(totals.length, 1);
  assert.deepEqual(await evaluate(() => [...document.querySelectorAll("#rp-list .rp-outcomes")].map(e => e.innerText)),
    ["Primiri 3 · Expirate 2 · Oprite 0", "Primiri 5 · Expirate 0 · Oprite 0"]);
  assert.match(totals[0], /Prima Sunmi · aprox\. 0 m.*Ultima Sunmi · 20 m.*8\/10 primiri/s);
  assert.doesNotMatch(totals[0], /Pe masă/);
  await click('[data-series="2"] summary');
  await click('[data-series="1"] summary');
  const [second, first] = await evaluate(() => [...document.querySelectorAll("[data-series]")].map(e => ({
    text: e.innerText, ms: [...e.querySelectorAll("li b")].map(b => b.innerText)
  })));
  assert.match(second.text, /Seria 2 · 5 din 5 probe.*3\/5 primiri.*Expirate 2.*Întreruperi după trimitere · 1/s);
  assert.match(second.text, /Timp expirat.*-81 dBm.*Retur neconfirmat · Legătură întreruptă.*Expirată fără legătură.*0 citiri.*Netrimisă/s);
  assert.deepEqual(second.ms, ["700 ms","10000 ms","10000 ms","730 ms","740 ms"]);
  assert.match(first.text, /Seria 1 · 5 din 5 probe.*5 citiri · mediană -62 dBm.*5\/5 primiri.*-60 dBm.*răspuns 120 ms.*Retur 100 ms/s);
  assert.deepEqual(first.ms, ["220 ms","230 ms","240 ms","250 ms","260 ms"]);
  assert.doesNotMatch(first.text + second.text, /Parțială|Pe masă/);
  assert.deepEqual(await evaluate(layout), []);

  await click('[data-series="1"] .rp-correct');
  await click('[data-empty="edit-first"]');
  await evaluate(() => fill("edit-last", "12,5"));
  assert.deepEqual(await evaluate(layout), []);
  await click("#rp-editor .main");
  await reload();
  assert.deepEqual(await evaluate(() => saved()), before.map((sample, i) =>
    i < 5 ? { ...sample, correction: { firstM: null, m: 12.5 } } : sample));
  const split = await evaluate(() => groups());
  assert.equal(split.length, 2);
  assert.ok(split.some(text => /necunoscută.*12,5 m.*5\/5 primiri/s.test(text)));
  assert.ok(split.some(text => /aprox\. 0 m.*20 m.*3\/5 primiri/s.test(text)));
  await click('[data-series="1"] summary');
  await click('[data-series="1"] .rp-correct');
  await evaluate(() => fill("edit-first", "2.5"));
  await click('[data-empty="edit-last"]');
  await click("#rp-editor .main");
  assert.match(await evaluate(() => document.querySelector('[data-series="1"]').innerText),
    /Corectată.*Prima Sunmi · 2,5 m.*Ultima Sunmi · necunoscută.*Etichetă inițială.*aprox\. 0 m.*20 m/s);
  await click('[data-series="1"] .rp-correct');
  await click("#rp-restore");
  assert.deepEqual(await evaluate(() => [saved(), numbers(), groups().length, outbox.length]), [before, [2,1], 1, 0]);
});

test("Istoric mixt · datele fără delimitare și fragmentele rămân separat, fără reconstrucție", async t => {
  const legacy = { relays: 3, m: 20, ms: 237, result: "ok" };
  const partial = { cold: true, foundMs: 12075, size: 10 };
  const history = [
    { m: 5, result: "expired", ms: 10000 }, row(1), legacy, row(2),
    row(1), row(2, { rssi: { "-200": 1 } }), row(2), row(3),
    row(1, { ...partial, result: "offline", ms: 10000, sentMs: null, replyMs: null, foundMs: null, rssi: {} }),
    row(2, { ...partial, ms: 1420, sentMs: 1075, replyMs: 1200, result: "stopped" })
  ];
  const { click, evaluate, reload } = await setup(t, history, 390);
  assert.deepEqual(await evaluate(() => [saved(), numbers()]), [history, [3,2,1]]);
  assert.match(await evaluate(() => document.querySelector("#rp-storage").innerText), /nevalide/);
  const fragments = () => evaluate(() => [...document.querySelectorAll("#rp-history details")]
    .filter(e => e.querySelector("summary").innerText.includes("Fragment"))
    .map(e => [e.querySelector("ol").start, e.querySelectorAll("li").length]));
  assert.deepEqual(await fragments(), [[2,2],[2,1]]);
  const old = await evaluate(() => [...document.querySelectorAll("#rp-history details")].filter(e =>
    e.querySelector("summary").innerText.includes("Probe vechi")).map(e => { e.open = true; return e.innerText; }));
  assert.equal(old.length, 2);
  assert.ok(old.some(text => /237 ms.*RSSI · neînregistrat/s.test(text)));
  assert.doesNotMatch(old.join(" "), /Corectează|Seria \d/);
  await click('[data-series="3"] summary');
  assert.match(await evaluate(() => document.querySelector('[data-series="3"]').innerText),
    /2 din 10 probe.*Parțială.*Căutare la pornire.*Prima legătură după 12075 ms.*Oprite 1.*1420 ms/s);
  await click('[data-series="2"] summary');
  await click('[data-series="2"] .rp-correct');
  await evaluate(() => { fill("edit-first", "0,0"); fill("edit-last", "20"); });
  await click("#rp-editor .main");
  await reload();
  assert.deepEqual(await evaluate(() => [numbers(), saved().filter(s => s.correction)]),
    [[3,2,1], [row(1, { correction: { firstM: 0, m: 20 } })]]);
  assert.deepEqual(await fragments(), [[2,2],[2,1]]);
  assert.deepEqual(await evaluate(layout), []);
});

test("Limita de 500 · început șters, numere stabile, corecție pe restul păstrat și ștergere", async t => {
  const history = Array.from({ length: 501 }, (_, i) => row(i % 5 + 1, { ms: 200 + i }));
  const { click, evaluate, reload } = await setup(t, history);
  const oldest = () => evaluate(() => {
    const more = document.querySelector("#rp-more");
    for (let i = 0; i < 100 && !more.hidden; i++) more.click();
    const entry = document.querySelector("#rp-list details:last-child");
    entry.open = true;
    return [numbers().length, numbers().at(-1), entry.querySelector("ol").start,
      [...entry.querySelectorAll("li b")].map(e => e.innerText), entry.innerText];
  });
  assert.deepEqual(await evaluate(() => numbers()), [101,100,99,98,97]);
  await click("#rp-more");
  const [count, number, start, times, text] = await oldest();
  assert.deepEqual([count, number, start, times], [101,1,2,["201 ms","202 ms","203 ms","204 ms"]]);
  assert.match(text, /4 din 5 probe · început șters.*Parțială.*4\/4 primiri/s);
  await click('[data-series="1"] .rp-correct');
  await evaluate(() => fill("edit-first", "0"));
  await click("#rp-editor .main");
  assert.deepEqual(await evaluate(() => [saved().length, saved().filter(s => s.correction).map(s => s.attempt)]),
    [500, [2,3,4,5]]);
  await reload();
  await click("#rp-five");
  await evaluate(async () => { await started(); tick(10000); });
  await click("#rp-stop");
  await reload();
  assert.deepEqual((await oldest()).slice(0, 4), [102,1,3,["202 ms","203 ms","204 ms"]]);
  assert.deepEqual(await evaluate(() => [saved()[0].correction, numbers().slice(0, 2)]),
    [{ firstM: 0, m: 20 }, [102,101]]);
  await click("#rp-five");
  await evaluate(async () => {
    for (let i = 0; i < 3; i++) {
      if (i) tick(1000);
      await started();
      tick(10000);
    }
  });
  await click("#rp-stop");
  await reload();
  assert.deepEqual(await evaluate(() => [numbers().slice(0, 3), saved().length, saved()[0].ms, saved().some(s => s.correction)]),
    [[103,102,101], 500, 205, false]);
  assert.deepEqual((await oldest()).slice(0, 4), [102,2,1,["205 ms","206 ms","207 ms","208 ms","209 ms"]]);
  await evaluate(() => { window.confirm = () => true; });
  await click("#rp-clear");
  await reload();
  assert.deepEqual(await evaluate(() => [saved(), numbers(), groups()]), [null, [], []]);
  await click("#rp-five");
  await click("#rp-stop");
  assert.deepEqual(await evaluate(() => numbers()), [1]);
});

test("Corecții · etichetă pe masă, câmp unic, intrări greșite, anulare și eroare la salvare", async t => {
  const table = row(1, { table: true, firstM: null, m: null, result: "stopped" });
  const single = row(1, { relays: 1, m: 5 });
  const { click, evaluate, reload } = await setup(t, [single, table]);
  await click('[data-series="2"] summary');
  await click('[data-series="2"] .rp-correct');
  for (const [a, b] of [["-1","12"],["2","0"],["9.05",""],["","1e2"],["0","1000"]]) {
    const result = await evaluate((a, b) => {
      fill("edit-first", a);
      fill("edit-last", b);
      document.querySelector("#rp-editor .main").click();
      return [document.querySelector("#rp-correction-error")?.hidden, saved()];
    }, a, b);
    assert.deepEqual(result, [false, [single, table]]);
  }
  assert.deepEqual(await evaluate(layout), []);
  await click("#rp-cancel");
  await click('[data-series="2"] .rp-correct');
  await evaluate(() => {
    fill("edit-first", "0");
    fill("edit-last", "20");
    Storage.prototype.setItem = () => { throw Error("Fără spațiu"); };
  });
  await click("#rp-editor .main");
  assert.match(await evaluate(() => document.querySelector("#rp-correction-error").innerText), /neschimbate/);
  assert.deepEqual(await evaluate(() => saved()), [single, table]);
  await reload();
  await click('[data-series="2"] summary');
  await click('[data-series="2"] .rp-correct');
  await evaluate(() => { fill("edit-first", "0"); fill("edit-last", "20"); });
  await click("#rp-editor .main");
  assert.match(await evaluate(() => document.querySelector('[data-series="2"]').innerText),
    /Prima Sunmi · aprox\. 0 m.*Ultima Sunmi · 20 m.*Etichetă inițială · 3 relee · Pe masă/s);
  await click('[data-series="1"] summary');
  await click('[data-series="1"] .rp-correct');
  assert.equal(await evaluate(() => document.querySelectorAll("#rp-editor input").length), 1);
  await click('[data-empty="edit-first"]');
  await click("#rp-editor .main");
  await reload();
  assert.deepEqual(await evaluate(() => saved()), [
    { ...single, correction: { firstM: null, m: null } }, { ...table, correction: { firstM: 0, m: 20 } }
  ]);
  assert.match(await evaluate(() => groups()[0]), /1 releu · Distanță necunoscută/);
  assert.deepEqual(await evaluate(layout), []);
});

test("Oprirea în a cincea probă marchează seria parțială chiar și cu cinci rânduri", async t => {
  const { click, evaluate, reload } = await setup(t, [
    row(1), row(2), row(3), row(4), row(5, { result: "stopped", lost: true })
  ]);
  await click('[data-series="1"] summary');
  assert.match(await evaluate(() => document.querySelector("#rp-list").innerText),
    /5 din 5 probe.*Parțială.*Primiri 4 · Expirate 0 · Oprite 1.*4\/4 primiri.*Oprită.*Legătură întreruptă/s);
  await click(".rp-correct");
  await evaluate(() => fill("edit-first", "8"));
  await click("#rp-five");
  await click("#rp-stop");
  await reload();
  assert.deepEqual(await evaluate(() => [numbers(), saved().map(r => r.firstM), saved().some(r => r.correction)]),
    [[2,1], [5,5,5,5,5,5], false]);
});
