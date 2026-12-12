import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { after, test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

// Driverul creează profilurile lângă propriul fișier. Păstrăm tests/ui intact.
const build = fileURLToPath(new URL("build/", import.meta.url));
await mkdir(build, { recursive: true });
const run = await mkdtemp(join(build, "trial-"));
after(() => rm(run, { recursive: true, force: true }));
const driver = join(run, "chrome.mjs");
await copyFile(new URL("../ui/chrome.mjs", import.meta.url), driver);
const { openSimulator } = await import(pathToFileURL(driver));
const index = new URL("../../web/index.html", import.meta.url).href;
const codes = ["1000000000000001", "2000000000000002"];
const routes = ["https://statie.invalid", ""];
const screens = [{ width: 360, height: 720 }, { width: 412, height: 840 }];

function setup(session) {
  // Inițializăm doar la prima navigare, chiar dacă aplicația șterge stocarea.
  if (performance.getEntriesByType("navigation")[0].type === "navigate") {
    localStorage.setItem("voost.local.1", JSON.stringify(session));
  }
  window.log = { starts: [], packets: [], setupSeen: false };
  const setupControls = "#code, [data-role=phone]";
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.matches?.(setupControls) || node.querySelector?.(setupControls)) log.setupSeen = true;
      }
    }
  }).observe(document, { childList: true, subtree: true });
  window.Voost = {
    configure(role) { log.role = role; },
    setRoute(route) { log.route = route; },
    setRelay() {},
    setTrialDepth(depth) { log.depth = depth; },
    setActive(slot, enabled) { if (enabled) log.starts.push(slot); },
    send(port, slot, packet) { log.packets.push({ port, slot, packet }); }
  };
}

function open(t, session, screen = screens[0]) {
  return openSimulator(t, { ...screen, mobile: true }, index, `(${setup})(${JSON.stringify(session)})`, true);
}

const phone = (t, slot) => open(t, { role: "phone", code: codes[slot], origin: routes[slot] }, screens[slot]);
const connect = page => page.evaluate(() => meshLink(1 << log.role, 0, "ready"));
const deliver = (page, packet) => page.evaluate(p => meshFrame(log.role, log.role, p, "ble"), packet);

async function waitFor(page, condition) {
  const end = performance.now() + 5000;
  while (!await page.evaluate(condition)) {
    if (performance.now() > end) assert.fail("Pagina nu a ajuns la " + condition);
    await pause(25);
  }
}

async function check(page, slot, phase, role = slot) {
  const grouped = role !== slot;
  const actual = await page.evaluate(() => {
    const visible = el => el?.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const next = document.querySelector("#nextTrial");
    return {
      role: log.role, route: log.route, setupSeen: log.setupSeen,
      error: document.querySelector("#error").textContent,
      phone: document.querySelector(".orbit-view")?.id,
      title: document.querySelector("#orbitTitle")?.innerText,
      sos: !!visible(document.querySelector("#sos")),
      next: visible(next) ? next.innerText.trim() : null,
      steps: Array.from(document.querySelectorAll("#orbitRoute li.confirmed strong"), el => el.innerText)
    };
  });
  const titles = { ready: "Ai nevoie de ajutor?", waiting: "Aștept confirmarea", unconfirmed: "Fără confirmare",
    received: "Alertă primită", taken: "Alertă preluată" };
  assert.deepEqual(actual, {
    role, route: grouped ? "" : routes[slot], setupSeen: false,
    error: "", phone: "phone" + slot, title: titles[phase], sos: phase === "ready",
    next: phase === "taken" && !grouped ? "Altă probă" : null,
    steps: phase === "taken" ? ["Dispecerat", "Operator"] : phase === "received" ? ["Dispecerat"] : []
  });
}

// click() din driver derulează automat. Măsurăm și atingem pe ecranul curent.
async function pointOnScreen(page, selector) {
  return page.evaluate(selector => {
    const button = document.querySelector(selector);
    if (!(button instanceof HTMLButtonElement)) throw new Error("Lipsește butonul " + selector);
    const rect = button.getBoundingClientRect();
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    if (scrollY || scrollX || rect.top < 0 || rect.bottom > innerHeight || rect.left < 0 ||
        rect.right > innerWidth || button.disabled || !button.contains(document.elementFromPoint(x, y))) {
      throw new Error(selector + " inaccesibil fără derulare " + JSON.stringify(rect));
    }
    return { x, y };
  }, selector);
}

async function ready(page, slot) {
  await check(page, slot, "ready");
  await pointOnScreen(page, "#sos");
  assert.deepEqual(await page.evaluate(() => [log.starts, log.packets]), [[], []]);
}

async function send(page, slot, hold = false) {
  await ready(page, slot);
  if (hold) {
    await page.touch("touchStart", await pointOnScreen(page, "#sos"));
    await waitFor(page, () => !!log.starts.length);
    await page.touch("touchEnd");
  } else {
    await page.click("#alternative");
    assert.deepEqual(await page.evaluate(() => [log.starts, log.packets]), [[], []]);
    await page.click("#orbitSubmit");
    await waitFor(page, () => !!log.starts.length);
  }
  await connect(page);
  await check(page, slot, "waiting");
  const { starts, packets } = await page.evaluate(() => log);
  assert.deepEqual(starts, [slot]);
  assert.ok(packets.length);
  for (const frame of packets) assert.deepEqual(frame, { port: slot, slot, packet: packets[0].packet });
  return packets[0].packet;
}

async function response(desk, slot, packet) {
  const frames = await desk.evaluate(async (slot, packet) => {
    await meshFrame(2, slot, packet, "ble");
    return log.packets.splice(0).filter(frame => frame.port === 2);
  }, slot, packet);
  assert.equal(frames.length, 1);
  assert.equal(frames[0].slot, slot);
  return frames[0].packet;
}

async function cases(desk, expected) {
  const rows = await desk.evaluate(() => Array.from(document.querySelectorAll("#cases article"), row =>
    [row.querySelector("h3").innerText, !!row.querySelector(".good")]));
  assert.deepEqual(rows, expected.map(({ slot, taken }) => ["Caz " + "AB"[slot], taken]));
}

test("Oprirea fără confirmare nu permite altă probă, nici la redeschidere", async t => {
  const a = await phone(t, 0);
  await send(a, 0, true);
  await a.click("[data-stop='0']");
  await check(a, 0, "unconfirmed");
  await a.reload();
  await check(a, 0, "unconfirmed");
});

for (const slot of [0, 1]) {
  test(`Doar ${"AB"[slot]} primește preluarea și poate începe alte două probe`, async t => {
    const desk = await open(t, { role: "desk", codes });
    await connect(desk);
    const selected = await phone(t, slot);
    const other = await phone(t, 1 - slot);
    const expected = [{ slot: 1 - slot, taken: false }];
    const pending = await send(other, 1 - slot);
    await deliver(other, await response(desk, 1 - slot, pending));
    await check(other, 1 - slot, "received");
    let firstTaken;
    for (let round = 1; round <= 3; round++) {
      const alert = await send(selected, slot, round === 2);
      if (firstTaken) {
        await deliver(selected, firstTaken);
        await check(selected, slot, "waiting");
      }
      const receipt = await response(desk, slot, alert);
      expected.push({ slot, taken: false });
      await cases(desk, expected);
      await deliver(selected, receipt);
      if (firstTaken) await deliver(selected, firstTaken);
      await check(selected, slot, "received");

      await desk.click(`[data-take="${round}"]`);
      expected[round].taken = true;
      await cases(desk, expected);
      const taken = await response(desk, slot, alert);
      firstTaken ??= taken;
      await deliver(other, taken);
      await check(other, 1 - slot, "received");
      await deliver(other, await response(desk, 1 - slot, pending));
      await check(other, 1 - slot, "received");
      const damaged = Buffer.from(taken, "base64");
      damaged[damaged.length - 1] ^= 1;
      await deliver(selected, damaged.toString("base64"));
      await check(selected, slot, "received");
      await deliver(selected, taken);
      await check(selected, slot, "taken");

      await selected.evaluate(() => { log.starts.length = log.packets.length = 0; });
      await selected.touch("touchStart", await pointOnScreen(selected, "#nextTrial"));
      await selected.touch("touchEnd");
      await waitFor(selected, () => !!document.querySelector("#sos"));
      await ready(selected, slot);
      await deliver(selected, taken);
      await ready(selected, slot);
      if (round === 1) {
        await selected.reload();
        await connect(selected);
        await pause(1600); // Acoperim și prima reîncercare periodică a paginii.
        await ready(selected, slot);
        await desk.reload();
        await connect(desk);
        await cases(desk, expected);
      }
      await response(desk, slot, alert);
      await cases(desk, expected);
      await check(other, 1 - slot, "received");
    }
  });
}

for (const stopped of [false, true]) {
  test("Înapoi la SOS fără reînscriere · " + (stopped ? "după oprire" : "în timp ce așteaptă"), async t => {
    const desk = await open(t, { role: "desk", codes });
    await connect(desk);
    const slot = 1;
    const p = await open(t, {role: "phone", code: codes[slot], three: true}, {width: 320, height: 640});
    assert.equal(await p.evaluate(() => log.depth), 0);
    await p.click("#trialSummary");
    await p.click("#trialPath");
    assert.equal(await p.evaluate(() => log.depth), 3);
    await p.evaluate(() => scrollTo(0,0));
    const first = await send(p, slot);
    const receipt = await response(desk, slot, first);
    await deliver(p, receipt);
    await check(p, slot, "received");
    if (stopped) await p.click("[data-stop]");
    await p.evaluate(() => { scrollTo(0, 0); log.starts.length = log.packets.length = 0; });
    await p.touch("touchStart", await pointOnScreen(p, "#backSOS"));
    await p.touch("touchEnd");
    await waitFor(p, () => !!document.getElementById("sos"));
    assert.equal(await p.evaluate(() => log.depth), 0);
    await ready(p, slot);
    await p.reload();
    await ready(p, slot);
    await deliver(p, receipt);
    await ready(p, slot);
    await p.click("#previousReceipt");
    await check(p, slot, "received");
    assert.deepEqual(await p.evaluate(() => [log.starts, log.packets]), [[], []]);
    assert.ok(await p.evaluate(() => !!document.querySelector("[data-resume]")));
    await p.click("#backSOS");
    const next = await send(p, slot);
    assert.notEqual(first, next);
    await deliver(p, receipt);
    await check(p, slot, "waiting");
    await deliver(p, await response(desk, slot, next));
    await check(p, slot, "received");
    await cases(desk, [{slot,taken:false}, {slot,taken:false}]);
  });
}

test("Simularea grupată păstrează întoarcerea la panou după preluare", async t => {
  const page = await open(t, { role: "sim", codes });
  await page.click("#switch");
  await page.click('[data-send="0"]');
  await waitFor(page, () => !!document.querySelector("[data-take]"));
  await page.click("[data-take]");
  await waitFor(page, () => document.querySelector("#phone0").innerText.includes("Preluare confirmată"));
  await page.click('[data-orbit="0"]');
  await check(page, 0, "taken", -1);
  await page.click("#overview");
  await cases(page, [{ slot: 0, taken: true }]);
});

test("Proba cu două dispozitive nu oferă Altă probă în Orbită", async t => {
  const page = await open(t, { role: "combined", codes });
  await page.evaluate(() => meshLink(7, 0, "ready"));
  await page.click('[data-send="1"]');
  await waitFor(page, () => !!log.packets.length);
  const alert = await page.evaluate(() => log.packets[0].packet);
  await response(page, 1, alert);
  await page.click("[data-take]");
  const taken = await response(page, 1, alert);
  await page.evaluate(packet => meshFrame(1, 1, packet, "ble"), taken);
  await page.click('[data-orbit="1"]');
  await check(page, 1, "taken", 4);
});
