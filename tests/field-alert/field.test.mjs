import assert from "node:assert/strict";
import { after, test } from "node:test";
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as pause } from "node:timers/promises";

const index = new URL("../../web/index.html", import.meta.url).href;
const duration = 120_000;

// The shared driver puts Chrome profiles beside itself. Run it unmodified
// from a disposable directory here, keeping tests/ui read-only.
const build = fileURLToPath(new URL("build/", import.meta.url));
await mkdir(build, { recursive: true });
const dir = await mkdtemp(join(build, "run-"));
after(async () => rm(dir, { recursive: true, force: true }));
const driver = join(dir, "chrome.mjs");
await copyFile(new URL("../ui/chrome.mjs", import.meta.url), driver);
const { openSimulator } = await import(pathToFileURL(driver));

function bridge(controlTime) {
  if (controlTime) {
    // Let the test deliver a frame on either side of the next timer callback.
    // Keep only the test clock in the fragment so reload sees it at startup.
    const start = Date.now();
    Date.now = () => Number(location.hash.slice(1)) || start;
    const timers = new Map();
    let timerId = 0;
    window.setInterval = (fn, delay, ...args) => {
      timers.set(++timerId, () => fn(...args));
      return timerId;
    };
    window.clearInterval = id => timers.delete(id);
    window.tickField = () => timers.forEach(fn => fn());
  }
  window.field = { active: [], sent: [], authenticated: [] };
  window.Voost = {
    configure(role) { field.role = role; },
    setActive(slot, enabled, until) { field.active.push({slot, enabled, until, at: Date.now()}); },
    send(port, slot, packet) { field.sent.push({port, slot, packet, at: Date.now()}); },
    confirmed(slot, packet) { field.authenticated.push({slot, packet, at: Date.now()}); }
  };
}

async function open(t, controlTime = false) {
  return openSimulator(t, { width: 390, height: 840, mobile: true }, index,
    `(${bridge})(${controlTime})`, true);
}

async function waitFor(page, condition) {
  const limit = performance.now() + 5000;
  while (!await page.evaluate(condition)) {
    if (performance.now() > limit) assert.fail("Pagina nu a ajuns la " + condition);
    await pause(25);
  }
}

const radio = page => page.evaluate(() => field);
const link = (page, up) => page.evaluate(up =>
  meshLink(up ? 1 << field.role : 0, 0, up ? "ready" : "retry"), up);

async function station(t) {
  const desk = await open(t);
  await desk.click("[data-role=desk]");
  assert.equal((await radio(desk)).role, 2);
  return desk;
}

async function participant(t, desk, slot, controlTime = false) {
  const code = await desk.evaluate(i => document.querySelectorAll(".codes")[i].innerText.replace(/\D/g, ""), slot);
  const page = await open(t, controlTime);
  await page.click("[data-role=phone]");
  await page.evaluate(code => { document.querySelector("#code").value = code; }, code);
  await page.click("#join");
  await waitFor(page, () => !!document.querySelector("#sos"));
  assert.equal((await radio(page)).role, slot);
  await check(page, "ready");
  return page;
}

async function check(page, phase) {
  const state = await page.evaluate(() => ({
    phase: document.querySelector(".orbit-view")?.dataset.phase,
    title: document.querySelector("#orbitTitle")?.innerText,
    exercise: document.querySelector(".labels b").textContent,
    mode: document.querySelector("#mode").textContent,
    error: document.querySelector("#error").innerText,
    steps: Array.from(document.querySelectorAll("#orbitRoute li div"), el => el.firstChild.textContent.trim())
  }));
  const titles = { ready: "Ai nevoie de ajutor?", waiting: "Aștept confirmarea",
    unconfirmed: "Fără confirmare", received: "Alertă primită", taken: "Alertă preluată" };
  assert.deepEqual(state, {
    phase, title: titles[phase], exercise: "Exercițiu", mode: "Bluetooth", error: "",
    steps: phase === "ready" ? [] : [
      ["received", "taken"].includes(phase) ? "Primire confirmată" : "Primire neconfirmată",
      phase === "taken" ? "Preluare confirmată" : "Preluare neconfirmată"
    ]
  });
}

async function send(page) {
  await page.click(".orbit-editor summary");
  await page.evaluate(() => {
    for (const [prefix, value] of [["place", "1"], ["fix", "0"]]) {
      const select = document.getElementById(prefix + field.role);
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  await page.click("#alternative");
  assert.match(await page.evaluate(() => document.querySelector("#orbitDetail").innerText),
    /Scena Licurici.*Doar reperul/);
  const before = await radio(page);
  assert.deepEqual([before.active, before.sent, before.authenticated], [[], [], []]);
  await page.click("#orbitSubmit");
  await waitFor(page, () => document.querySelector(".orbit-view").dataset.phase === "waiting");
  await check(page, "waiting");
  const { active, sent, role } = await radio(page);
  assert.equal(active.length, 1);
  assert.deepEqual([active[0].slot, active[0].enabled, sent.length], [role, true, 0]);
  assert.ok(active[0].until - active[0].at > duration - 5000 && active[0].until - active[0].at <= duration);
  return active[0].until;
}

async function connect(page) {
  const previous = (await radio(page)).sent.length;
  await link(page, true);
  const { role, sent } = await radio(page);
  assert.ok(sent.length > previous, "La reconectare trebuie trimisă automat alerta");
  assert.ok(sent.every(frame => frame.port === role && frame.slot === role && frame.packet === sent[0].packet));
  return sent.at(-1);
}

async function forward(desk, alert) {
  const { slot, packet } = alert;
  const replies = await desk.evaluate(async (slot, packet) => {
    const start = field.sent.length;
    await meshFrame(2, slot, packet, "ble");
    return field.sent.slice(start);
  }, slot, packet);
  assert.equal(replies.length, 1);
  assert.deepEqual([replies[0].port, replies[0].slot], [2, slot]);
  return replies[0].packet;
}

const deliver = (page, packet, via = "ble") => page.evaluate((packet, via) =>
  meshFrame(field.role, field.role, packet, via), packet, via);

const advance = (page, at, runTimers = true) => page.evaluate((at, runTimers) => {
  history.replaceState(null, "", "#" + at);
  if (runTimers) tickField();
}, at, runTimers);

async function expectDesk(desk, slots, taken = "") {
  const cases = await desk.evaluate(() => Array.from(document.querySelectorAll("#cases article"), c => ({
    name: c.querySelector("h3").textContent,
    place: c.querySelector("strong").textContent,
    taken: !!c.querySelector(".stamp"),
    available: !!c.querySelector("[data-take]")
  })));
  assert.deepEqual(cases, Array.from(slots, slot => ({
    name: "Caz " + slot, place: "Scena Licurici", taken: slot === taken, available: slot !== taken
  })));
}

async function expectAuthentication(page, ...packets) {
  const { role, authenticated } = await radio(page);
  assert.deepEqual(authenticated.map(({slot, packet}) => [slot, packet]), packets.map(p => [role, p]));
}

const route = page => page.evaluate(() => document.querySelector("#orbitRoute").innerText);

function damaged(packet) {
  const bytes = Buffer.from(packet, "base64");
  bytes[bytes.length - 1] ^= 1;
  return bytes.toString("base64");
}

test("Participant A și B la același reper, releu după 11 s, operatorul preia doar B în pauză", async t => {
  const desk = await station(t);
  const [a, b] = await Promise.all([0, 1].map(slot => participant(t, desk, slot)));
  const phones = [a, b];
  // Even an unsolicited link event in standby must not launch transport.
  for (const phone of phones) {
    await link(phone, true);
    await link(phone, false);
  }
  const ends = await Promise.all(phones.map(send));
  await pause(11_000);
  for (const phone of phones) {
    await check(phone, "waiting");
    const { sent, active } = await radio(phone);
    assert.deepEqual([sent.length, active.length], [0, 1]);
  }
  await expectDesk(desk, "");
  await link(desk, true);
  const [firstA, firstB] = await Promise.all(phones.map(connect));
  for (const [slot, alert] of [firstA, firstB].entries()) {
    const elapsed = alert.at - (ends[slot] - duration);
    assert.ok(elapsed > 10_000 && elapsed < duration);
  }
  assert.notEqual(firstA.packet, firstB.packet);

  // The actual desk must authenticate before creating a case or replying.
  await desk.evaluate(packet => meshFrame(2, 0, packet, "ble"), damaged(firstA.packet));
  assert.equal((await radio(desk)).sent.length, 0);
  await expectDesk(desk, "");
  const receiptA = await forward(desk, firstA);
  const receiptB = await forward(desk, firstB);
  const receiptAtDesk = (await radio(desk)).sent.find(frame => frame.slot === 1).at;
  await expectDesk(desk, "AB");
  for (const phone of phones) await check(phone, "waiting");

  await deliver(a, receiptB);
  await deliver(b, damaged(receiptB));
  await deliver(b, firstB.packet);
  for (const phone of phones) {
    await check(phone, "waiting");
    await expectAuthentication(phone);
  }
  await deliver(a, receiptA);
  await deliver(b, receiptB);
  await expectAuthentication(a, receiptA);
  await expectAuthentication(b, receiptB);
  const received = await Promise.all(phones.map(route));

  // No link event drives this retry. Both real page timers must fire.
  for (const phone of phones) {
    await check(phone, "received");
    await waitFor(phone, () => field.sent.length >= 2);
    const { sent } = await radio(phone);
    assert.ok(sent.every(frame => frame.packet === sent[0].packet));
    await forward(desk, sent.at(-1));
  }
  await expectDesk(desk, "AB");
  for (const page of [a, b, desk]) await link(page, false);
  const counts = await Promise.all(phones.map(async p => (await radio(p)).sent.length));
  await desk.click("#cases article:nth-child(2) [data-take]");
  const operatorAt = await desk.evaluate(() => Date.now());
  await expectDesk(desk, "AB", "B");
  await pause(1800);
  for (const [slot, phone] of phones.entries()) {
    await check(phone, "received");
    assert.equal((await radio(phone)).sent.length, counts[slot]);
    assert.equal(await route(phone), received[slot]);
  }

  await link(desk, true);
  const [retryA, retryB] = await Promise.all(phones.map(connect));
  const laterA = await forward(desk, retryA);
  const takenB = await forward(desk, retryB);
  await deliver(a, takenB);
  await expectAuthentication(a, receiptA);
  await deliver(a, laterA);
  await expectAuthentication(a, receiptA, laterA);
  await deliver(b, receiptB);
  await check(b, "received");
  assert.equal(await route(b), received[1]);
  await expectAuthentication(b, receiptB, receiptB);
  await deliver(b, takenB);
  await check(b, "taken");
  const finalB = await route(b);
  await deliver(b, receiptB);
  await deliver(b, takenB);
  await deliver(a, takenB);
  await expectAuthentication(b, receiptB, receiptB, takenB);
  await expectAuthentication(a, receiptA, laterA);
  assert.equal(await route(b), finalB);
  assert.equal(await route(a), received[0]);
  assert.deepEqual((await radio(a)).active.map(x => x.enabled), [true]);
  const final = await radio(b);
  assert.deepEqual(final.active.map(x => [x.slot, x.enabled, x.until]), [[1, true, ends[1]], [1, false, 0]]);
  await check(a, "received");
  await check(b, "taken");
  await expectDesk(desk, "AB", "B");
  for (const [slot, phone] of phones.entries()) {
    const times = (await radio(phone)).authenticated.map(x => x.at - (ends[slot] - duration));
    assert.ok(times[0] > 10_000 && times[0] < duration);
    t.diagnostic(`${slot ? "B" : "A"} · primire ${times[0]} ms · ` +
      (slot ? `preluare ${times.at(-1)} ms` : `fără preluare la ${Date.now() - (ends[slot] - duration)} ms`));
  }
  t.diagnostic(`B · înainte de acțiunea operatorului ${operatorAt - receiptAtDesk} ms · ` +
    `întoarcerea confirmării, inclusiv pauza ${final.authenticated.at(-1).at - operatorAt} ms`);
  await Promise.all([a, b, desk].map(p => p.reload()));
  await check(a, "received");
  await check(b, "taken");
  await expectDesk(desk, "AB", "B");
  assert.deepEqual((await radio(b)).active, []);
  assert.deepEqual((await radio(a)).active.map(x => x.until), [ends[0]]);
  assert.equal((await connect(a)).packet, firstA.packet);
});

const noResponse = /Fără răspuns după 120,0 s/;
const history = page => page.evaluate(() => Array.from(
  document.querySelectorAll(".orbit-view > small"), el => el.innerText));

test("Fără releu de la trimitere până după expirare, cu două reîncărcări", async t => {
  const desk = await station(t);
  const a = await participant(t, desk, 0, true);
  const until = await send(a);
  await advance(a, until - 60_000);
  assert.equal((await radio(a)).sent.length, 0);
  await a.reload();
  assert.equal(await a.evaluate(() => Date.now()), until - 60_000);
  await check(a, "waiting");
  assert.deepEqual((await radio(a)).active.map(x => x.until), [until]);
  // The participant returns after the deadline, without an intervening tick.
  await advance(a, until + 3000, false);
  await a.reload();
  assert.equal(await a.evaluate(() => Date.now()), until + 3000);
  await check(a, "unconfirmed");
  await link(a, true);
  await advance(a, until + 4000);
  const idle = await radio(a);
  assert.deepEqual([idle.active, idle.sent, idle.authenticated], [[], [], []]);
  assert.match((await history(a)).join(" "), noResponse);
  await expectDesk(desk, "");
  await a.click("[data-resume]");
  await check(a, "waiting");
  await link(desk, true);
  await deliver(a, await forward(desk, await connect(a)));
  await check(a, "received");
  assert.match(await route(a), /124,0 s/);
  await expectDesk(desk, "A");
});

test("Fără răspuns până la 120 s, reluare după reîncărcare și oprire manuală", async t => {
  const desk = await station(t);
  const a = await participant(t, desk, 0, true);
  const until = await send(a);
  await link(desk, true);
  const alert = await connect(a);
  const receipt = await forward(desk, alert);
  await expectDesk(desk, "A");
  await advance(a, until - 1);
  await check(a, "waiting");
  const sent = (await radio(a)).sent;
  assert.ok(sent.length > 1 && sent.every(f => f.packet === alert.packet));
  await advance(a, until);
  await check(a, "unconfirmed");
  assert.match((await history(a)).join(" "), noResponse);
  await link(a, true);
  await advance(a, until + 5000);
  const expired = await radio(a);
  assert.deepEqual(expired.active.map(x => [x.enabled, x.until]), [[true, until], [false, 0]]);
  assert.deepEqual(expired.sent, sent);
  await expectAuthentication(a);
  await expectDesk(desk, "A");

  await a.reload();
  await check(a, "unconfirmed");
  assert.deepEqual((await radio(a)).active, []);
  await a.click("[data-resume]");
  await check(a, "waiting");
  assert.deepEqual((await radio(a)).active.map(x => x.until), [until + 5000 + duration]);
  const resumed = await connect(a);
  assert.equal(resumed.packet, alert.packet);
  await forward(desk, resumed);
  await expectDesk(desk, "A");
  await advance(a, until + 8000);
  await a.click("[data-stop]");
  await check(a, "unconfirmed");
  const stopped = await radio(a);
  assert.deepEqual(stopped.active.map(x => x.enabled), [true, false]);
  const stops = await history(a);
  assert.equal(stops.length, 2);
  assert.match(stops[0], noResponse);
  assert.match(stops[1], /Fără răspuns după 128,0 s/);

  await advance(a, until + 9000);
  await deliver(a, receipt);
  await deliver(a, receipt);
  await check(a, "received");
  assert.match(await route(a), /129,0 s/);
  assert.deepEqual(await history(a), stops);
  await expectAuthentication(a);
  await link(a, true);
  await advance(a, until + 10_000);
  assert.deepEqual(await radio(a), stopped);
  await a.click("[data-resume]");
  await check(a, "received");
  const repeat = await connect(a);
  assert.equal(repeat.packet, alert.packet);
  await deliver(a, await forward(desk, repeat));
  await expectDesk(desk, "A");
  assert.equal((await radio(a)).authenticated.length, 1);
  await advance(a, until + 10_000 + duration);
  await check(a, "received");
  assert.match((await history(a)).at(-1), /Fără preluare confirmată după 250,0 s/);
  await expectDesk(desk, "A");
});

test("Confirmarea unui caz anterior cu același cod și separarea autentificării BLE de IP", async t => {
  const desk = await station(t);
  await link(desk, true);
  const old = await participant(t, desk, 0, true);
  await send(old);
  const first = await forward(desk, await connect(old));
  await old.click("[data-stop]");
  const current = await participant(t, desk, 0, true);
  await send(current);
  const second = await forward(desk, await connect(current));
  await deliver(current, first);
  await check(current, "waiting");
  await expectAuthentication(current);
  await deliver(current, second, "ip");
  await check(current, "received");
  await expectAuthentication(current);
  await deliver(current, second);
  await expectAuthentication(current, second);
  await expectDesk(desk, "AA");
});

for (const taken of [false, true]) {
  test(`Termen de 120 s · primul răspuns este ${taken ? "preluarea" : "primirea"} la 120,2 s înainte de controlul expirării`, async t => {
    const desk = await station(t);
    const a = await participant(t, desk, 0, true);
    const until = await send(a);
    await link(desk, true);
    const alert = await connect(a);
    let reply = await forward(desk, alert);
    if (taken) {
      await desk.click("[data-take]");
      reply = await forward(desk, alert);
    }
    await advance(a, until - 1000);
    await check(a, "waiting");
    await advance(a, until + 200, false);
    await deliver(a, reply);
    await advance(a, until + 500);
    await check(a, taken ? "taken" : "received");
    await expectAuthentication(a);
    assert.match(await route(a), /120,2 s/);
    const stops = await history(a);
    assert.match(stops.join(" "), noResponse);
    assert.equal(stops.length, 1);
    await deliver(a, reply);
    assert.deepEqual(await history(a), stops);
    await expectAuthentication(a);
    assert.deepEqual((await radio(a)).active.map(x => x.enabled), [true, false]);
  });
}
