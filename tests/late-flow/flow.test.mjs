import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {createInterface} from "node:readline";
import {test} from "node:test";
import {setTimeout as pause} from "node:timers/promises";
import android from "../phone-fix/android.cjs";
import {openSimulator} from "../ui/chrome.mjs";
import {participant, radio} from "./bridges.mjs";

const desktop = {width: 1440, height: 900, mobile: false};
const mobile = {width: 390, height: 844, mobile: true};
const points = [
  {lat: 1.234567, lon: -3.456789, accuracy: 10.2, ageMs: 120},
  {lat: -4.321765, lon: 9.876543, accuracy: 17.3, ageMs: 250}
];

async function until(page, description, condition, ...args) {
  const end = performance.now() + 8000;
  do {
    if (await page.evaluate(condition, ...args)) return;
    await pause(40);
  } while (performance.now() < end);
  assert.fail(description);
}

async function start(t) {
  const service = spawn("python3", ["-B", "station.py"], {
    cwd: new URL(".", import.meta.url), stdio: ["pipe", "pipe", "ignore"]
  });
  const closed = once(service, "close");
  t.after(async () => {
    service.stdin.end();
    const timer = setTimeout(() => service.kill(), 2000);
    const [exit] = await closed;
    clearTimeout(timer);
    assert.equal(exit, 0, "Oprirea stației");
  });
  const output = createInterface({input: service.stdout});
  const [port] = await Promise.race([once(output, "line", {signal: AbortSignal.timeout(5000)}), closed]);
  assert.ok(typeof port === "string" && /^\d+$/.test(port) && +port > 0, "Pornirea stației");
  const url = "http://127.0.0.1:" + port;
  const desk = await openSimulator(t, desktop, url + "/mentor#bluetooth", "(" + radio + ")()");
  await until(desk, "Consola BLE", () => !!document.querySelector("#status.good"));
  await desk.click("#relay");
  const map = await openSimulator(t, desktop, url + "/harta#bluetooth");
  await until(map, "Stația și harta fără străzi", () => !!document.querySelector("#radio.ok") &&
    window.offlineBounds === null && document.querySelector("#openCount").innerText === "0");
  const codes = await desk.evaluate(() => [0, 1].map(i =>
    document.getElementById("code" + i).textContent.replaceAll(" ", "")));
  return {desk, map, codes};
}

async function reply(desk, slot) {
  await until(desk, "Răspuns BLE al stației", () => replies.length > 0);
  const frames = await desk.evaluate(() => replies.splice(0));
  assert.ok(frames.length === 1 && frames[0].slot === slot && frames[0].packet?.length === 64,
    "Un singur răspuns pe canalul corect");
  return frames[0].packet;
}

async function relay(desk, slot, packet) {
  await desk.evaluate((slot, packet) => voostRadio({generation: 1, slot, packet}), slot, packet);
  return reply(desk, slot);
}

async function deliver(phone, packet) {
  await phone.evaluate(data => meshFrame(device.slot, device.slot, data, "ble"), packet);
}

// Istoricul trece prin Mesh, prin receptor și prin acțiunea consolei.
// Consumăm inclusiv răspunsurile rapide la preluare înainte de probă.
async function history(desk, map, codes, count) {
  for (let i = 0; i < count; i++) {
    const slot = i % 2;
    const packet = await desk.evaluate(async code => {
      const sender = new Mesh.Phone(code);
      await sender.sendGeo(0, null);
      return sender.outgoing();
    }, codes[slot]);
    await relay(desk, slot, packet);
    await desk.click("#cases .case button");
    await reply(desk, slot);
  }
  await until(map, "Istoricul de exercițiu", n => document.querySelectorAll("#past .item").length === n &&
    document.querySelectorAll("#queue .item").length === 0, count);
}

async function send(t, script, code, slot) {
  const init = "(" + participant + ")(..." + JSON.stringify([code, slot, points[slot]]) + ");" +
    "addEventListener('load', () => {" + script + "});";
  const page = await openSimulator(t, mobile, undefined, init, true);
  if (slot === 0) {
    await page.touch("touchStart", await page.center("#sos"));
    await until(page, "Apăsarea SOS", () => device.gesture === "hold" && !!device.locate);
    await page.touch("touchEnd");
    assert.ok(await page.evaluate(() => device.held >= 1950), "SOS după apăsarea de două secunde");
  } else {
    await page.enter("#sos");
    await until(page, "Dialogul de confirmare", () => document.querySelector("#orbitSheet").open);
    assert.ok(await page.evaluate(() => !device.active && !device.gesture));
    await page.enter("#orbitSubmit");
    await until(page, "Confirmarea în doi pași", () => device.gesture === "confirm" && !!device.locate);
  }
  // Singura conectare. După preluare nu injectăm alt eveniment meshLink.
  const sos = await page.evaluate(() => {
    meshLink(1 << device.slot, 0, "ready");
    return device.frames.shift();
  });
  assert.ok(sos?.length === 64, "SOS la conectare");
  await page.click("#trialLog summary");
  await until(page, "Jurnalul SOS", () => document.querySelectorAll("#trialLog article").length === 1);
  return {page, sos};
}

async function locate(page) {
  await page.evaluate(() => device.locate());
  await until(page, "Punct pregătit în prim-plan", () => device.reads === 1 &&
    [...document.querySelectorAll("#trialLog article p.stamp")].some(line => /după SOS/i.test(line.innerText)));
}

async function checkPhone(page, phase, confirmed = false) {
  const ok = await page.evaluate((phase, confirmed) => {
    const $ = sel => document.querySelector(sel);
    const lines = document.querySelectorAll("#orbitRoute li");
    // În Jurnal SOS, orele pregătirii și confirmării sunt rânduri distincte.
    const journal = $("#trialLog article");
    const fixes = selector => [...journal.querySelectorAll(selector)].filter(el => /după SOS/i.test(el.innerText));
    return $(".orbit-view").dataset.phase === phase && $("#orbitTitle").checkVisibility() &&
      lines.length === 2 && lines[0].classList.contains("confirmed") === (phase !== "waiting") &&
      lines[1].classList.contains("confirmed") === (phase === "taken") &&
      journal.checkVisibility() && device.reads <= 1 &&
      fixes("p.stamp").length === device.reads &&
      fixes("strong.stamp").length === Number(confirmed) &&
      fixes("p.fine").length === Number(device.reads === 1 && !confirmed) &&
      $("#error").hidden && device.active === !(phase === "taken" && confirmed);
  }, phase, confirmed);
  assert.ok(ok, "Starea alertei " + phase + ", punct " + (confirmed ? "confirmat" : "în așteptare"));
}

// Identificăm rândurile după numele vizibil, fără a exporta datele cazurilor.
async function checkMap(map, count, selected, taken, located) {
  const stage = "Harta · selecție " + "AB"[selected] + " · puncte " + located.length +
    (taken === null ? " · înainte de preluare" : " · după preluare");
  await until(map, stage, (n, selected, taken, located, points) => {
    const $ = sel => document.querySelector(sel);
    const rows = [...document.querySelectorAll(".item")];
    const label = row => row.querySelector(".itemTop").firstChild.textContent;
    const current = rows.filter(row => row.getAttribute("aria-pressed") === "true");
    if (rows.length !== n + 2 || current.length !== 1 || !$("#radio.ok") ||
        $("#openCount").innerText !== String(taken === null ? 2 : 1) ||
        $("#past").children.length !== n + Number(taken !== null) ||
        !$("#streets").hidden || !$("#geoMarker").hidden || !$("#notice").hidden) return false;
    for (const slot of [0, 1]) {
      const row = rows.find(row => label(row).endsWith("AB"[slot] + " · #" + (n + 1 + slot)));
      if (!row || !!row.closest("#past") !== (slot === taken)) return false;
      const title = row.querySelector("strong").textContent;
      if (located.includes(slot) ? !/după SOS.*±/.test(title) : title !== "") return false;
      if (slot === selected && (row !== current[0] || $("#caseName").textContent !== label(row))) return false;
    }
    if ($("#taken").hidden !== (selected !== taken) || $("#take").hidden !== (selected === taken)) return false;
    if (!located.includes(selected)) {
      return $("#geoFallback").hidden && $("#mapPrivacy").hidden &&
        ["#landmark", "#location", "#mapInfo", "#fallbackTitle", "#fallbackNote"].every(id => !$(id).textContent);
    }
    const p = points[selected];
    return $("#geoFallback").checkVisibility() && !$("#mapPrivacy").hidden &&
      $("#landmark").innerText === p.lat.toFixed(6) + ", " + p.lon.toFixed(6) &&
      /după SOS.*\d+ s/.test($("#location").innerText) &&
      $("#location").innerText.includes("±" + Math.ceil(p.accuracy) + " m") &&
      /după SOS/.test($("#mapHeading").textContent);
  }, count, selected, taken, located, points);
}

async function supplement(desk, phone, slot, previous) {
  await until(phone.page, previous ? "Repetarea automată" : "Prima completare",
    sos => device.frames.some(packet => packet !== sos), phone.sos);
  const packet = await phone.page.evaluate(sos => {
    const index = device.frames.findIndex(frame => frame !== sos);
    return device.frames.splice(0, index + 1).pop();
  }, phone.sos);
  if (previous) assert.ok(previous === packet, "Telefonul repetă aceeași completare");
  const response = await relay(desk, slot, packet);
  if (previous) await deliver(phone.page, response);
  return packet; // La prima încercare se pierde numai răspunsul.
}

test("Chrome pe loopback · SOS și poziția ulterioară fără hartă stradală", async t => {
  const script = android.compile(t)("33", "script");
  for (const count of [0, 6]) for (const chosen of [0, 1]) {
    await t.test("preluare doar " + "AB"[chosen] + " · " + count + " cazuri anterioare", async t => {
      const {desk, map, codes} = await start(t);
      await history(desk, map, codes, count);
      const phones = await Promise.all(codes.map((code, slot) => send(t, script, code, slot)));
      const other = 1 - chosen;
      const early = phones[other].page, late = phones[chosen].page;
      await locate(early);
      assert.ok(await early.evaluate(sos => device.frames.length > 0 &&
        device.frames.every(packet => packet === sos), phones[other].sos), "Înainte de primire pleacă doar SOS");
      for (const {page} of phones) await checkPhone(page, "waiting");

      for (const [slot, phone] of phones.entries()) {
        await deliver(phone.page, await relay(desk, slot, phone.sos));
        await checkPhone(phone.page, "received");
      }
      assert.ok(await desk.evaluate(n => {
        const cards = document.querySelectorAll(".case:not(.taken)");
        return cards.length === 2 && document.querySelectorAll(".case").length === n + 2 &&
          [...cards].every(el => !el.querySelector("strong").textContent && !el.querySelector(".location").textContent);
      }, count), "Cele două cazuri noi nu au mesaj despre absența poziției");
      await checkMap(map, count, 1, null, []);
      await map.click("#queue .item:nth-child(2)");
      await checkMap(map, count, 0, null, []);
      if (chosen === 1) await map.click("#queue .item:first-child");
      await checkMap(map, count, chosen, null, []);

      const first = await supplement(desk, phones[other], other);
      await checkMap(map, count, chosen, null, [other]);
      await checkPhone(early, "received");
      await map.click("#take");
      const taken = await reply(desk, chosen);
      await checkMap(map, count, chosen, chosen, [other]);
      await deliver(early, taken);
      await checkPhone(early, "received");
      await checkPhone(late, "received");
      await deliver(late, taken);
      await checkPhone(late, "taken");

      await locate(late);
      const second = await supplement(desk, phones[chosen], chosen);
      await checkMap(map, count, chosen, chosen, [0, 1]);
      await checkPhone(late, "taken");
      await supplement(desk, phones[other], other, first);
      await checkPhone(early, "received", true);
      await checkPhone(late, "taken");
      await supplement(desk, phones[chosen], chosen, second);
      await checkPhone(late, "taken", true);
      await checkPhone(early, "received", true);

      await checkMap(map, count, chosen, chosen, [0, 1]);
      await map.click("#queue .item");
      await checkMap(map, count, other, chosen, [0, 1]);
      assert.ok(await desk.evaluate(n => document.querySelectorAll(".case").length === n + 2 &&
        document.querySelectorAll(".case:not(.taken)").length === 1 && replies.length === 0, count));
    });
  }
});
