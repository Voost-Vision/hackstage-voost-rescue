import test from "node:test";
import assert from "node:assert/strict";
import { openSimulator } from "./chrome.mjs";

const screen = { width: 320, height: 640, mobile: true };

// Comparăm întregul obiect salvat, inclusiv absența codurilor și a datelor de transport.
function saved(fields) {
  return {
    relays: 1, firstM: null, m: null, table: false, size: 5, attempt: 1,
    result: "ok", sentMs: 0, replyMs: null, lost: false, rssi: {}, ...fields
  };
}

// Rulăm modulul separat, cu aceleași fișiere, Web Crypto și antet ca în aplicație.
// Doar aici controlăm ceasul și livrăm explicit fiecare cadru în locul radioului.
async function setup(t) {
  const page = await openSimulator(t, screen);
  await page.evaluate(async () => {
    const load = element => new Promise((resolve, reject) => {
      element.onload = resolve;
      element.onerror = () => reject(new Error("Resursă indisponibilă"));
      document.head.append(element);
    });
    if (!window.RangeProbe) await load(Object.assign(document.createElement("script"), { src: "range.js" }));
    if (!document.querySelector('link[href="range.css"]')) {
      await load(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "range.css" }));
    }
    const root = document.querySelector("#app");
    root.replaceChildren();
    document.querySelector("main").classList.add("single");
    document.querySelector("#title").textContent = "Probă de distanță";
    document.querySelector("#mode").textContent = "Bluetooth";

    let clock = 0, id = 0;
    const timers = new Map();
    const sleep = window.setTimeout.bind(window);
    performance.now = () => clock;
    window.setTimeout = (fn, delay) => {
      timers.set(++id, { fn, at: clock + delay });
      return id;
    };
    window.clearTimeout = key => timers.delete(key);
    window.pendingTimers = () => timers.size;
    window.advance = (ms, dispatch = true) => {
      clock += ms;
      if (!dispatch) return;
      for (const [key, timer] of [...timers]) {
        if (timers.has(key) && timer.at <= clock) {
          timers.delete(key);
          timer.fn();
        }
      }
    };
    window.waitReady = async () => {
      for (let i = 0; i < 500; ++i) {
        if (document.querySelector("#rp-time").textContent === "10 s") return;
        await new Promise(resolve => sleep(resolve, 10));
      }
      throw new Error("Proba nu a pornit");
    };
    window.tx = [];
    window.mountProbe = () => {
      window.probe = RangeProbe.mount({ root, send: (port, slot, packet) => tx.push({ port, slot, packet }) });
    };
    window.historyData = () => JSON.parse(localStorage.getItem("voost.range.1"));
    window.historyGroups = () => [...document.querySelectorAll("#rp-history article")].map(e => e.innerText);
    window.results = () => [...document.querySelectorAll("#rp-results li")].map(row =>
      [row.querySelector("span").innerText, row.querySelector("b").innerText]);
    window.readProbe = (...keys) => keys.map(key => document.querySelector("#rp-" + key).textContent);
    window.setDistance = (value, id = "input") => {
      const field = document.querySelector("#rp-" + id);
      field.value = value;
      field.dispatchEvent(new Event("input"));
      return document.querySelector("#rp-five").disabled;
    };
    mountProbe();
  });
  return page;
}

test("RSSI · citiri valide pe prima legătură, vechime, pierdere și închidere", async t => {
  const { evaluate } = await setup(t);
  const missing = ["Fără date", ""];
  assert.deepEqual(await evaluate(() => {
    probe.signal(-50);
    probe.link(1, "ready");
    probe.signal(-60);
    probe.link(7, "ready");
    for (const bad of [0, -128, 1, "-30", -33.2, undefined, [], {}, NaN, Infinity]) probe.signal(bad);
    return readProbe("dbm", "age");
  }), missing);
  assert.deepEqual(await evaluate(() => {
    probe.signal(-127);
    advance(9500, false);
    probe.link(7, "ready");
    probe.signal(-128);
    advance(500);
    return [...readProbe("dbm", "age"), pendingTimers(), historyData(), tx.length];
  }), ["-127 dBm", "acum 10 s", 1, null, 0]);
  assert.deepEqual(await evaluate(layout), []);
  assert.equal(await evaluate(() => document.querySelector("#rp-ten").getBoundingClientRect().bottom <= innerHeight), true);
  assert.deepEqual(await evaluate(() => {
    probe.signal(null);
    advance(5000);
    return [...readProbe("dbm", "age"), pendingTimers()];
  }), [...missing, 0]);
  assert.deepEqual(await evaluate(() => {
    probe.signal(-1);
    probe.link(0, "retry");
    probe.signal(-71);
    probe.link(5, "ready");
    return [...readProbe("dbm", "age"), pendingTimers()];
  }), [...missing, 0]);
  assert.deepEqual(await evaluate(() => {
    probe.signal(-1);
    const live = readProbe("dbm", "age");
    const previous = probe;
    probe.close();
    mountProbe();
    previous.signal(-10);
    advance(30000);
    return [...live, ...readProbe("dbm", "age"), pendingTimers()];
  }), ["-1 dBm", "acum", ...missing, 0]);
});

test("RSSI · intervalul fiecărei probe, fără transfer între încercări sau între conexiuni", async t => {
  const { click, evaluate } = await setup(t);
  const onTable = fields => saved({ relays: 3, table: true, ...fields });
  await click('[data-relays="3"]');
  await click("#rp-table");
  assert.deepEqual(await evaluate(async () => {
    probe.link(7, "ready");
    probe.signal(-40);
    document.querySelector("#rp-five").click();
    probe.signal(-41); // criptarea încă nu s-a încheiat
    await waitReady();
    probe.signal(-127);
    advance(400);
    probe.signal(-80);
    probe.signal("-70");
    await probe.frame(2, 0, tx[0].packet);
    probe.signal(-1);
    probe.signal(-61);
    advance(600);
    return readProbe("count", "median", "min", "max", "phase", "distance");
  }), ["4 citiri", "-70,5", "-127", "-1", "Așteptăm returul", "3 relee · Pe masă"]);
  assert.deepEqual(await evaluate(layout), []);
  assert.deepEqual(await evaluate(async () => {
    await probe.frame(0, 0, tx[1].packet);
    probe.signal(-42); // pauza automată
    advance(1000);
    await waitReady();
    document.querySelector("#rp-pause").click();
    await probe.frame(2, 0, tx.at(-1).packet);
    advance(150);
    await probe.frame(0, 0, tx.at(-1).packet);
    advance(20000);
    probe.signal(-43); // pauza cerută de utilizator
    return readProbe("count", "time", "dbm");
  }), ["4 citiri", "Pauză", "-43 dBm"]);
  await click("#rp-pause");
  assert.deepEqual(await evaluate(async () => {
    advance(0);
    await waitReady();
    probe.signal(-73);
    await probe.frame(2, 0, tx.at(-1).packet);
    probe.link(0, "retry");
    probe.link(7, "ready");
    probe.signal(-44); // legătură nouă, proba trimisă rămâne întreruptă
    await probe.frame(0, 0, tx.at(-1).packet);
    return readProbe("dbm", "count", "phase");
  }), ["-44 dBm", "5 citiri", "Traseu întrerupt"]);
  assert.deepEqual(await evaluate(async () => {
    advance(10000);
    probe.link(0, "retry");
    advance(1000);
    await waitReady();
    probe.signal(-45);
    advance(10000); // fără legătură pe toată durata
    advance(1000);
    await waitReady();
    advance(9500);
    probe.link(5, "ready");
    advance(499, false);
    probe.signal(-72);
    advance(1, false);
    probe.signal(-46); // termen atins, temporizatorul încă nu a rulat
    await probe.frame(2, 0, tx.at(-1).packet);
    probe.signal(-47); // seria s-a încheiat
    return [...readProbe("dbm", "count", "median", "min", "max"), tx.length, historyData()];
  }), ["-47 dBm", "6 citiri", "-72,5", "-127", "-1", 7, [
    onTable({ ms: 1000, replyMs: 400, rssi: { "-127": 1, "-80": 1, "-1": 1, "-61": 1 } }),
    onTable({ attempt: 2, ms: 150, replyMs: 0 }),
    onTable({ attempt: 3, result: "expired", ms: 10000, replyMs: 0, lost: true, rssi: { "-73": 1 } }),
    onTable({ attempt: 4, result: "offline", ms: 10000, sentMs: null }),
    onTable({ attempt: 5, result: "expired", ms: 10000, sentMs: 9500, rssi: { "-72": 1 } })
  ]]);
  await click("#rp-attempts summary");
  assert.deepEqual(await evaluate(() => [...document.querySelectorAll("#rp-results small")].map(e => e.innerText)), [
    "RSSI · 4 citiri · mediană -70,5 dBm · min -127 · max -1", "RSSI · 0 citiri", "RSSI · 1 citire · -73 dBm",
    "RSSI · 0 citiri", "RSSI · 1 citire · -72 dBm"
  ]);
  assert.deepEqual(await evaluate(layout), []);
  await click("#rp-ten");
  assert.deepEqual(await evaluate(async () => {
    await waitReady();
    return [...readProbe("count", "median", "min", "max"), results()];
  }), ["0 citiri", "—", "—", "—", []]);
  await evaluate(() => { probe.signal(-62); advance(250); });
  await click("#rp-stop");
  assert.deepEqual(await evaluate(() => [...readProbe("count", "median"), historyData().at(-1)]),
    ["1 citire", "-62", onTable({ size: 10, result: "stopped", ms: 250, rssi: { "-62": 1 } })]);
  await evaluate(() => { probe.close(); mountProbe(); });
  await click("#rp-history details:nth-of-type(2) summary");
  assert.match(await evaluate(() => historyGroups()[0]),
    /6 citiri · mediană -72,5 dBm · min -127 · max -1.*Retur 600 ms.*Retur neconfirmat · Legătură întreruptă.*Expirată fără legătură.*Netrimisă.*9500 ms/s);
  assert.deepEqual(await evaluate(layout), []);
  await evaluate(() => { window.confirm = () => true; });
  await click("#rp-clear");
  assert.deepEqual(await evaluate(() => [...readProbe("count", "median"), historyData(), results()]),
    ["0 citiri", "—", null, []]);
});

function layout() {
  const issues = [];
  if (document.documentElement.scrollWidth > innerWidth) issues.push("Pagină prea lată");
  for (const e of document.querySelectorAll(".rp *")) {
    if (!e.checkVisibility()) continue;
    const box = e.getBoundingClientRect();
    if (box.left < 0 || box.right > innerWidth || e.clientWidth && e.scrollWidth > e.clientWidth + 1 ||
        e.matches("button, input, summary") && (box.height < 44 || box.width < 44) ||
        e.matches("[data-relays], input, .rp-actions button") && parseFloat(getComputedStyle(e).fontSize) < 16) {
      issues.push(e.id || e.innerText);
    }
  }
  return issues;
}

for (const viewport of [screen, { width: 390, height: 820, mobile: true }]) {
  test(`${viewport.width} px · selectorul și pornirea sunt vizibile din ecranul de roluri`, async t => {
    const { evaluate, click } = await openSimulator(t, viewport, undefined,
      "window.Voost = { configure(role) { window.port = role; }, send() {} };");
    const visible = selectors => evaluate(selectors => {
      const top = document.querySelector("header").getBoundingClientRect().bottom;
      return [...document.querySelectorAll(selectors)].filter(e => {
        const box = e.getBoundingClientRect();
        return box.height > 0 && box.top >= top && box.bottom <= innerHeight;
      }).length;
    }, selectors);
    await click("[data-role=range]");
    await evaluate(() => meshLink(7, 0, "ready"));
    assert.equal(await evaluate(() => port), 4);
    assert.deepEqual(await evaluate(layout), []);
    assert.equal(await visible("[data-relays], #rp-input, #rp-table, #rp-five, #rp-ten"), 7);
    await click('[data-relays="3"]');
    assert.equal(await visible("[data-relays], #rp-input, #rp-last, #rp-table, #rp-five, #rp-ten"), 8);
    assert.deepEqual(await evaluate(layout), []);
    await click("#rp-table");
    await click("#rp-five");
    assert.equal(await evaluate(() => document.querySelector("#rp-distance").innerText), "3 relee · Pe masă");
    assert.equal(await visible("#rp-link, #rp-pause, #rp-stop"), 3);
    assert.deepEqual(await evaluate(layout), []);
    await click("#rp-stop");
  });
}

test("320 px · distanță manuală, lipsă releu, pauză, oprire, persistență și ștergere", async t => {
  const { click, evaluate } = await setup(t);
  assert.deepEqual(await evaluate(layout), []);
  await click("#rp-help summary");
  assert.deepEqual(await evaluate(layout), []);
  assert.equal(await evaluate(() => {
    probe.link(0, "permission");
    return !document.querySelector("#permission").hidden && document.querySelector("#rp-ten").disabled;
  }), true);
  assert.deepEqual(await evaluate(() => {
    probe.link(1, "ready"); // lipsește portul stației
    return ["", "0", "-1", "1e2", "7,55", "1000", "7,5"].map(value => setDistance(value));
  }), [false, true, true, true, true, true, false]);
  const offline = saved({ firstM: 7.5, m: 7.5, result: "offline", ms: 10000, sentMs: null });
  await click("#rp-five");
  await evaluate(async () => { await waitReady(); advance(9000); });
  assert.match(await evaluate(() => document.querySelector("#rp-run").innerText), /1 s/);
  assert.deepEqual(await evaluate(layout), []);
  await click("#rp-pause");
  assert.deepEqual(await evaluate(() => {
    advance(1000);
    advance(20000);
    return [tx.length, historyData()];
  }), [0, [offline]]);
  await click("#rp-pause");
  await evaluate(async () => {
    advance(0);
    await waitReady();
    advance(330);
    probe.link(7, "ready");
    probe.link(7, "ready");
    advance(170);
  });
  await click("#rp-stop");
  await click("#rp-attempts summary");
  assert.deepEqual(await evaluate(() => results()), [["Expirată fără legătură", "10000 ms"], ["Oprită", "500 ms"]]);
  assert.deepEqual(await evaluate(layout), []);
  const samples = await evaluate(async () => {
    await probe.frame(2, 0, tx[0].packet);
    advance(30000);
    probe.close();
    mountProbe();
    return [tx.length, historyData()];
  });
  assert.deepEqual(samples, [1, [
    offline, saved({ firstM: 7.5, m: 7.5, attempt: 2, result: "stopped", ms: 500, sentMs: 330 })
  ]]);
  assert.match(await evaluate(() => document.querySelector("#rp-history").innerText), /7,5 m.*0%.*0\/1.*Oprite 1/s);
  assert.deepEqual(await evaluate(layout), []);
  await evaluate(() => { window.confirm = () => false; });
  await click("#rp-clear");
  assert.equal(await evaluate(() => historyData().length), 2);
  await evaluate(() => { window.confirm = () => true; });
  await click("#rp-clear");
  assert.equal(await evaluate(() => historyData()), null);
});

test("10 probe · ambele sensuri obligatorii, mesaje distincte, dubluri, p50 și p95", async t => {
  const { evaluate, click } = await setup(t);
  await click('[data-relays="3"]');
  await click('[data-metres="40"]');
  await evaluate(() => probe.link(7, "ready"));
  await click("#rp-ten");
  const ms = [642, 152, 87, 896, 133, 526, 375, 207, 96, 731];
  const result = await evaluate(async times => {
    let old;
    const distinct = new Set();
    for (const [i, elapsed] of times.entries()) {
      await waitReady();
      const request = tx.at(-1).packet;
      distinct.add(request);
      await probe.frame(0, 0, request);
      await probe.frame(2, 1, request);
      await probe.frame(2, 0, "absent");
      if (old) {
        await probe.frame(2, 0, old.request);
        await probe.frame(0, 0, old.reply);
      }
      if (tx.length !== i * 2 + 1) throw new Error("Trafic străin acceptat la stație");
      advance(40);
      await Promise.all([probe.frame(2, 0, request), probe.frame(2, 0, request)]);
      const reply = tx.at(-1).packet;
      distinct.add(reply);
      await probe.frame(0, 1, reply);
      await probe.frame(1, 0, reply);
      await probe.frame(0, 0, reply.slice(1));
      if (old) await probe.frame(0, 0, old.reply);
      if ((historyData()?.length || 0) !== i) throw new Error("Primire fără returul corect");
      advance(elapsed - 40);
      await Promise.all([probe.frame(0, 0, reply), probe.frame(0, 0, reply)]);
      old = { request, reply };
      advance(999);
      if (tx.length !== (i + 1) * 2) throw new Error("Dublură sau pauză omisă");
      advance(1);
    }
    return {
      samples: historyData(), count: distinct.size,
      traffic: tx.map(({ port, slot, packet }) => [port, slot, packet.length]),
      text: document.querySelector("#rp-run").innerText
    };
  }, ms);
  assert.deepEqual(result.traffic, ms.flatMap(() => [[0, 0, 64], [2, 0, 64]]));
  assert.equal(result.count, 20);
  assert.deepEqual(result.samples, ms.map((ms, i) =>
    saved({ relays: 3, firstM: 40, size: 10, attempt: i + 1, ms, replyMs: 40 })));
  assert.match(result.text, /3 relee.*Prima Sunmi · 40 m.*Ultima Sunmi · necunoscută.*10 din 10.*100%.*10\/10.*207 ms.*p50.*896 ms.*p95/s);
  assert.doesNotMatch(result.text, /Pe masă/);
  assert.equal(await evaluate(() => document.querySelector("#rp-attempts").open), false);
  await click("#rp-attempts summary");
  assert.deepEqual(await evaluate(() => results()), ms.map(ms => ["Primire confirmată", ms + " ms"]));
  assert.deepEqual(await evaluate(layout), []);
});

test("5 probe · termen strict, răspuns întârziat, întrerupere și confirmări valide", async t => {
  const { evaluate, click } = await setup(t);
  await evaluate(() => probe.link(7, "ready"));
  await click("#rp-five");
  const samples = await evaluate(async () => {
    const reply = async () => {
      await waitReady();
      await probe.frame(2, 0, tx.at(-1).packet);
      return tx.at(-1).packet;
    };
    const late = await reply();
    advance(9999, false);
    const processing = probe.frame(0, 0, late);
    advance(1, false); // verificarea se încheie la termen, înaintea temporizatorului
    await processing;
    advance(1000);
    const valid = await reply();
    await probe.frame(0, 0, late);
    advance(400);
    await probe.frame(0, 0, valid);
    advance(1000);
    const lost = await reply();
    probe.link(0, "retry");
    probe.link(7, "ready");
    await probe.frame(0, 0, lost);
    advance(10000);
    advance(1000);
    await waitReady();
    advance(10000); // niciun cadru la stație
    advance(1000);
    await waitReady();
    await probe.frame(2, 0, tx.at(-1).packet);
    advance(900);
    await probe.frame(0, 0, tx.at(-1).packet);
    return historyData();
  });
  assert.deepEqual(samples.map(s => s.result), ["expired", "ok", "expired", "expired", "ok"]);
  assert.match(await evaluate(() => document.querySelector("#rp-run").innerText),
    /40%.*2\/5.*400 ms.*900 ms.*Expirate 3/s);
  await click("#rp-attempts summary");
  assert.deepEqual(await evaluate(() => results()), [
    ["Timp expirat", "10000 ms"], ["Primire confirmată", "400 ms"], ["Timp expirat", "10000 ms"],
    ["Timp expirat", "10000 ms"], ["Primire confirmată", "900 ms"]
  ]);
  assert.deepEqual(await evaluate(layout), []);
});

test("Închiderea în timpul autentificării la stație lasă noul ecran intact", async t => {
  const { evaluate, click } = await setup(t);
  await evaluate(() => probe.link(7, "ready"));
  await click("#rp-five");
  assert.deepEqual(await evaluate(async () => {
    await waitReady();
    const pending = probe.frame(2, 0, tx[0].packet);
    document.querySelector("#app").textContent = "Alege rolul";
    probe.close();
    probe.close();
    await pending;
    probe.link(7, "ready");
    await probe.frame(2, 0, tx[0].packet);
    advance(60000);
    return [tx.length, historyData(), document.querySelector("#app").textContent];
  }), [1, [saved({ result: "stopped", ms: 0 })], "Alege rolul"]);
});

test("Istoricul separă distanțele și nu repornește seria când revii în prim-plan", async t => {
  const { evaluate, click } = await setup(t);
  await evaluate(() => probe.link(7, "ready"));
  for (const distance of [10, 5, 10]) {
    await click('[data-metres="' + distance + '"]');
    await click("#rp-five");
    await evaluate(async elapsed => {
      await waitReady();
      await probe.frame(2, 0, tx.at(-1).packet);
      advance(elapsed);
      await probe.frame(0, 0, tx.at(-1).packet);
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
      advance(15000);
    }, distance * 100);
  }
  const groups = await evaluate(() => {
    probe.close();
    mountProbe();
    return historyGroups();
  });
  assert.equal(groups.length, 2);
  assert.match(groups[0], /^1 releu · 5 m.*1\/1.*500 ms.*Oprite 0/s);
  assert.match(groups[1], /^1 releu · 10 m.*2\/2.*1000 ms.*Oprite 0/s);
  assert.equal(await evaluate(() => tx.length), 6);
  assert.deepEqual(await evaluate(layout), []);
});

test("1–3 relee · aceeași distanță și Pe masă dau șase grupuri distincte", async t => {
  const { evaluate, click } = await setup(t);
  const selected = () => evaluate(() => [...document.querySelectorAll('[data-relays][aria-pressed="true"]')]
    .map(button => button.innerText));
  assert.deepEqual(await selected(), ["1 releu"]);
  assert.match(await evaluate(() => document.querySelector("#rp-setup").innerText), /declarate de tine.*Telefon → Sunmi/s);
  assert.match(await evaluate(() => document.querySelector(".rp").innerText), /nu dovedește prin ce relee/);
  await evaluate(() => probe.link(7, "ready"));
  const expected = [];
  for (const relays of [3, 1, 2]) {
    await click(`[data-relays="${relays}"]`);
    const label = relays === 1 ? "1 releu" : relays + " relee";
    assert.deepEqual(await selected(), [label]);
    for (const m of [null, 7.5]) {
      if (m === null) await click("#rp-table");
      else await evaluate(() => setDistance("7,5"));
      await click("#rp-five");
      const ms = relays * 100 + (m === null ? 0 : 50);
      assert.deepEqual(await evaluate(async elapsed => {
        await waitReady();
        const run = [
          document.querySelector("#rp-setup").hidden, document.querySelector("#rp-distance").innerText,
          document.querySelector("#rp-attempts").open, results()
        ];
        await probe.frame(2, 0, tx.at(-1).packet);
        advance(elapsed);
        await probe.frame(0, 0, tx.at(-1).packet);
        return run;
      }, ms), [true, label + (m === null ? " · Pe masă" : relays === 1 ? " · 7,5 m" :
        " · De la telefon\nPrima Sunmi · 7,5 m\nUltima Sunmi · necunoscută"), false, []]);
      await click("#rp-stop");
      await click("#rp-attempts summary");
      assert.deepEqual(await evaluate(() => results()), [["Primire confirmată", ms + " ms"]]);
      expected.push(saved({ relays, firstM: m, m: relays === 1 ? m : null, table: m === null, ms, replyMs: 0 }));
    }
  }
  assert.deepEqual(await evaluate(() => historyData()), expected);
  assert.equal(await evaluate(() => tx.length), 12);
  const groups = await evaluate(() => {
    probe.close();
    mountProbe();
    return historyGroups();
  });
  assert.deepEqual(await selected(), ["2 relee"]);
  assert.equal(groups.length, 6);
  for (const [i, label] of ["1 releu", "2 relee", "3 relee"].entries()) {
    assert.match(groups[2 * i], new RegExp(`^${label} · Pe masă.*1/1.*${i + 1}00 ms`, "s"));
    assert.match(groups[2 * i + 1], new RegExp(`^${label}.*7,5 m.*1/1.*${i + 1}50 ms`, "s"));
  }
  assert.deepEqual(await evaluate(layout), []);
});

test("Istoric vechi · păstrează ultimele 500 de probe și atribuie un releu doar în lipsa câmpului", async t => {
  const { evaluate, click } = await setup(t);
  const old = Array.from({ length: 500 }, (_, i) => ({ m: i === 499 ? null : 2, result: "ok", ms: i + 1 }));
  const before = await evaluate(samples => {
    probe.close();
    localStorage.setItem("voost.range.1", JSON.stringify(samples));
    mountProbe();
    return [historyGroups(), historyData()];
  }, old);
  assert.deepEqual(before[1], old);
  assert.match(before[0][0], /^1 releu · Distanță necunoscută \(format vechi\).*1\/1.*500 ms/s);
  assert.match(before[0][1], /^1 releu · 2 m.*499\/499/s);
  await click('[data-relays="2"]');
  await click('[data-metres="2"]');
  await click("#rp-five");
  await evaluate(async () => { await waitReady(); advance(10000); });
  await click("#rp-stop");
  const expected = old.slice(1).map(sample => ({ ...sample, relays: 1 }));
  expected.push(saved({ relays: 2, firstM: 2, result: "offline", ms: 10000, sentMs: null }));
  assert.deepEqual(await evaluate(() => historyData()), expected);
  const groups = await evaluate(() => {
    probe.close();
    mountProbe();
    return historyGroups();
  });
  assert.equal(groups.length, 3);
  assert.match(groups[0], /^1 releu · Distanță necunoscută.*1\/1/s);
  assert.match(groups[1], /^1 releu · 2 m.*498\/498/s);
  assert.match(groups[2], /^2 relee.*Prima Sunmi · 2 m.*Ultima Sunmi · necunoscută.*0\/1.*fără legătură 1/s);
  await evaluate(() => { window.confirm = () => true; });
  await click("#rp-clear");
  assert.deepEqual(await evaluate(() => [historyData(), historyGroups(), results()]), [null, [], []]);
});

test("Istoric mixt · un număr de relee nevalid nu se confundă cu o probă veche", async t => {
  const { evaluate } = await setup(t);
  const groups = await evaluate(() => {
    probe.close();
    const sample = { m: null, result: "ok", ms: 530 };
    localStorage.setItem("voost.range.1", JSON.stringify([
      sample, ...[0, 1.5, 4, "2", null, 3].map(relays => ({ ...sample, relays }))
    ]));
    mountProbe();
    return historyGroups();
  });
  assert.equal(groups.length, 2);
  assert.match(groups[0], /^1 releu · Distanță necunoscută.*1\/1/s);
  assert.match(groups[1], /^3 relee.*Prima Sunmi · necunoscută.*Ultima Sunmi · necunoscută \(format vechi\).*1\/1/s);
  assert.match(await evaluate(() => document.querySelector("#rp-storage").innerText), /nevalide/);
});

test("3 relee · prima și ultima Sunmi sunt independente, inclusiv când lipsește una dintre distanțe", async t => {
  const { click, evaluate } = await setup(t);
  await click('[data-relays="3"]');
  await click('[data-metres="5"]');
  assert.deepEqual(await evaluate(() => {
    const invalid = ["0", "1.25", "2e1", "1000", "999,9", ""].map(value => setDistance(value, "last"));
    return [...invalid, document.querySelector("#rp-input").value, tx.length];
  }), [true, true, true, true, false, false, "5", 0]);

  const distances = [["7,5", ""], ["7,5", "18.3"], ["12", "18,3"], ["", "18,3"], ["", ""]];
  for (const [first, last] of distances) {
    await evaluate(([a, b]) => { setDistance(a); setDistance(b, "last"); }, [first, last]);
    await click("#rp-five");
    await evaluate(async () => { await waitReady(); advance(10000); });
    await click("#rp-stop");
  }
  await click("#rp-table");
  await click("#rp-five");
  await evaluate(async () => { await waitReady(); advance(10000); });
  await click("#rp-stop");
  const heads = await evaluate(() => {
    probe.close();
    mountProbe();
    return [...document.querySelectorAll("#rp-history h3")].map(e => e.innerText);
  });
  assert.equal(heads.length, 6);
  assert.ok(heads.includes("3 relee · Pe masă"));
  for (const [a, b] of distances) {
    const display = text => text ? text.replace(".", ",") + " m" : "necunoscută";
    assert.ok(heads.includes(`3 relee · De la telefon\nPrima Sunmi · ${display(a)}\nUltima Sunmi · ${display(b)}`));
  }
  assert.equal(await evaluate(() => document.querySelector("#rp-table").getAttribute("aria-pressed")), "true");
  await evaluate(() => { setDistance("9", "last"); });
  await click('[data-metres="20"]');
  assert.deepEqual(await evaluate(() => [
    document.querySelector("#rp-last").value, document.querySelector("#rp-table").getAttribute("aria-pressed")
  ]), ["9", "false"]);
  await click('[data-relays="1"]');
  assert.equal(await evaluate(() => document.querySelector("#rp-last-label").hidden), true);
  await click('[data-relays="2"]');
  assert.equal(await evaluate(() => document.querySelector("#rp-last").value), "");
  assert.deepEqual(await evaluate(layout), []);
});

test("Reîncărcarea aplicației păstrează cele două distanțe, fără pornire automată sau RSSI inventat", async t => {
  const { click, evaluate, reload } = await openSimulator(t, screen, undefined, `
    window.framesOut = [];
    window.firstPacket = new Promise(resolve => {
      window.Voost = { configure() {}, send(port, slot, packet) {
        framesOut.push(packet);
        resolve(packet);
      }};
    });
  `);
  const setupState = () => evaluate(() => [
    document.querySelector("[data-relays][aria-pressed=true]").innerText,
    document.querySelector("#rp-input").value, document.querySelector("#rp-last").value,
    document.querySelector("#rp-table").getAttribute("aria-pressed"),
    document.querySelector("#rp-run").hidden, framesOut.length
  ]);
  await click("[data-role=range]");
  await click('[data-relays="3"]');
  await click('[data-metres="15"]');
  for (const last of ["", "26,5"]) {
    await evaluate(value => {
      meshLink(7, 0, "ready");
      const field = document.querySelector("#rp-last");
      field.value = value;
      field.dispatchEvent(new Event("input"));
    }, last);
    await click("#rp-five");
    await evaluate(async () => {
      await meshFrame(2, 0, await firstPacket, "ble");
      await meshFrame(0, 0, framesOut[1], "ble");
      document.querySelector("#rp-stop").click();
    });
    await reload();
    assert.deepEqual(await setupState(), ["3 relee", "15", last, "false", true, 0]);
    await click("#rp-history article:last-child summary");
    const history = await evaluate(() => document.querySelector("#rp-history").innerText);
    assert.doesNotMatch(history, /Pe masă|NaN|undefined|0 dBm/);
    assert.match(history, /Prima Sunmi · 15 m.*Ultima Sunmi · necunoscută/s);
    if (last) assert.match(history, /Ultima Sunmi · 26,5 m/);
    assert.match(history, /Primire confirmată.*RSSI · 0 citiri/s);
    assert.deepEqual(await evaluate(layout), []);
  }
});

test("O apăsare repetă seria. Istoricul păstrează timpii și toate citirile repetate, separat pe serii", async t => {
  const { click, evaluate } = await setup(t);
  await click('[data-relays="2"]');
  await click('[data-metres="10"]');
  await click("#rp-ten");
  await evaluate(async () => {
    await waitReady();
    advance(180);
    probe.link(7, "ready");
    for (let i = 0; i < 200; ++i) probe.signal(-65);
    advance(270);
    await probe.frame(2, 0, tx[0].packet);
    probe.signal(-88);
    advance(135);
    await probe.frame(0, 0, tx[1].packet);
  });
  await click("#rp-stop");
  assert.equal(await evaluate(() => readProbe("repeat")[0]), "Repetă 10 probe");
  await click("#rp-repeat");
  assert.deepEqual(await evaluate(async () => {
    await waitReady();
    advance(65);
    return [tx.length, ...readProbe("progress", "count", "distance")];
  }), [3, "Proba 1 din 10", "0 citiri", "2 relee · De la telefon\nPrima Sunmi · 10 m\nUltima Sunmi · necunoscută"]);
  await click("#rp-stop");
  await click("#rp-change");
  assert.equal(await evaluate(() => {
    document.querySelector('[data-metres="30"]').click();
    return document.querySelector("#rp-ten").getBoundingClientRect().bottom <= innerHeight;
  }), true);
  await click("#rp-five");
  await evaluate(async () => { await waitReady(); advance(55); });
  await click("#rp-stop");

  const entries = await evaluate(() => { probe.close(); mountProbe(); return historyData(); });
  assert.deepEqual(entries, [
    saved({ relays: 2, firstM: 10, size: 10, ms: 585, sentMs: 180, replyMs: 450, rssi: { "-65": 200, "-88": 1 } }),
    saved({ relays: 2, firstM: 10, size: 10, ms: 65, result: "stopped" }),
    saved({ relays: 2, firstM: 30, ms: 55, result: "stopped" })
  ]);
  const rows = await evaluate(() => [...document.querySelectorAll("#rp-history article:first-of-type details")]
    .map(row => { row.open = true; return row.innerText; }));
  assert.equal(rows.length, 2);
  assert.match(rows[0], /Ultima serie · 1 din 10 probe.*Oprită.*65 ms.*0 citiri/s);
  assert.match(rows[1], /201 citiri · mediană -65 dBm · min -88 · max -65.*585 ms.*trimitere 180 ms.*răspuns 270 ms.*Retur 135 ms/s);
  assert.deepEqual(await evaluate(layout), []);
});

test("Compatibilitate · vechiul m rămâne la ultima Sunmi, fără a inventa prima, ora sau semnalul", async t => {
  const { click, evaluate } = await setup(t);
  const old = { relays: 3, m: 9.5, result: "ok", ms: 345 };
  await evaluate(row => {
    probe.close();
    localStorage.setItem("voost.range.1", JSON.stringify([row]));
    mountProbe();
  }, old);
  await click("#rp-history summary");
  assert.match(await evaluate(() => historyGroups()[0]),
    /Prima Sunmi · necunoscută.*Ultima Sunmi · 9,5 m.*Probe vechi.*345 ms.*RSSI · neînregistrat/s);
  await click('[data-relays="3"]');
  await evaluate(() => setDistance("9,5", "last"));
  await click("#rp-five");
  await evaluate(async () => { await waitReady(); advance(10000); });
  await click("#rp-stop");
  const [history, groups] = await evaluate(() => { probe.close(); mountProbe(); return [historyData(), historyGroups()]; });
  assert.deepEqual(history, [old, saved({ relays: 3, m: 9.5, ms: 10000, result: "offline", sentMs: null })]);
  assert.equal(groups.length, 1);
  assert.match(groups[0], /1\/2 primiri.*Ultima serie.*Probe vechi/s);
});

test("Istoric · date nevalide izolate, o serie tăiată la limita de 500 de încercări", async t => {
  const { click, evaluate } = await setup(t);
  const sample = saved({ firstM: 2, m: 2, ms: 320, replyMs: 130, rssi: { "-70": 1 } });
  const malformed = [{ firstM: -1 }, { table: true }, { attempt: 6 }, { replyMs: 400 },
    { rssi: { "-88": -1 } }, { rssi: { "-128": 2 } }, { rssi: { text: 1 } }];
  const warning = await evaluate((row, errors) => {
    probe.close();
    const entries = errors.map(data => ({ ...row, ...data }));
    entries.push({ ...row, extra: "de omis" });
    localStorage.setItem("voost.range.1", JSON.stringify(entries));
    mountProbe();
    return [readProbe("storage")[0], historyGroups().length];
  }, sample, malformed);
  assert.match(warning[0], /nevalide/);
  assert.equal(warning[1], 1);
  await click("#rp-five");
  await click("#rp-stop");
  assert.deepEqual(await evaluate(() => historyData()[0]), sample);
  const truncated = await evaluate(row => {
    probe.close();
    const entries = Array.from({ length: 501 }, (_, i) => ({ ...row, attempt: i % 5 + 1 }));
    localStorage.setItem("voost.range.1", JSON.stringify(entries));
    mountProbe();
    const first = document.querySelector("#rp-history details:last-child");
    first.open = true;
    return [first.innerText, first.querySelector("ol").start, document.querySelectorAll("#rp-history li").length];
  }, sample);
  assert.match(truncated[0], /4 din 5 probe · început șters.*4\/4 primiri/s);
  assert.deepEqual(truncated.slice(1), [2, 500]);
});

test("Un istoric ilizibil nu se suprascrie la următoarea probă", async t => {
  const { click, evaluate } = await setup(t);
  await evaluate(() => { probe.close(); localStorage.setItem("voost.range.1", "[{"); mountProbe(); });
  await click("#rp-five");
  await click("#rp-stop");
  assert.deepEqual(await evaluate(() => [localStorage.getItem("voost.range.1"), historyGroups().length]), ["[{", 1]);
  assert.match(await evaluate(() => readProbe("storage")[0]), /Nu putem citi/);
  await evaluate(() => { window.confirm = () => true; });
  await click("#rp-clear");
  await click("#rp-five");
  await click("#rp-stop");
  assert.equal(await evaluate(() => historyData().length), 1);
});

test("Produs complet în simulare · operatorul preia doar B, istoricul de distanță rămâne separat", async t => {
  const { evaluate, click, reset, reload } = await openSimulator(t, screen, undefined,
    "window.Voost = { configure() {}, send() {} };");
  await click("[data-role=range]");
  await click('[data-relays="3"]');
  await click('[data-metres="5"]');
  await click("#rp-five");
  await click("#rp-stop");
  const before = await evaluate(() => localStorage.getItem("voost.range.1"));
  assert.equal(JSON.parse(before)[0].result, "stopped");
  await reset(true);
  await click("[data-role=sim]");
  const statuses = () => evaluate(async expected => {
    const read = () => [0, 1].map(i => document.querySelector("#phone" + i + " [role=status] strong").innerText);
    for (let i = 0; i < 100; i++) {
      if (read()[1] === expected && read()[0] !== "Livrare neconfirmată") break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return read();
  }, "Preluare confirmată");
  await click('[data-send="0"]');
  await click('[data-send="1"]');
  await click("#switch");
  const button = await evaluate(async () => {
    for (let i = 0; i < 100; ++i) {
      const options = [...document.querySelectorAll("[data-take]")];
      if (options.length === 2) return options.find(b => b.innerText === "Preiau cazul B").dataset.take;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  });
  await click('[data-take="' + button + '"]');
  assert.deepEqual(await statuses(), ["Primire confirmată", "Preluare confirmată"]);
  assert.equal(await evaluate(() => document.querySelector("#total").innerText), "2 cazuri · 1 preluat");
  await reload();
  assert.deepEqual(await statuses(), ["Primire confirmată", "Preluare confirmată"]);
  await reset(true);
  await click("[data-role=range]");
  assert.equal(await evaluate(() => localStorage.getItem("voost.range.1")), before);
  assert.match(await evaluate(() => document.querySelector("#rp-history").innerText), /Prima Sunmi · 5 m.*Ultima Sunmi · necunoscută/s);
});
