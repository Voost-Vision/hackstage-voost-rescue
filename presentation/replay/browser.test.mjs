import test from "node:test";
import assert from "node:assert/strict";
import { openSimulator } from "../../tests/ui/chrome.mjs";
import { sample, encode } from "./fixtures.cjs";

const url = new URL("index.html", import.meta.url).href;
const viewport = { width: 1280, height: 720, mobile: false };
const fake = [1, 2, 3].map(n => encode(sample(n)));

async function importFiles(texts) {
  const input = document.querySelector("#files");
  const source = new DataTransfer();
  for (const text of texts) source.items.add(new File([text], "secret-file.jsonl"));
  input.files = source.files;
  await input.onchange({ target: input });
}
function inspect() {
  const find = id => document.querySelector(id);
  return {
    mode: find("#mode").textContent, title: find("h1").textContent,
    lights: [...document.querySelectorAll(".lit")].map(e => e.dataset.node),
    rails: document.querySelectorAll(".rail.live").length,
    blue: !!find(".current.reply"), text: document.body.innerText,
    count: find("#count").textContent, error: find("dialog").open,
    overflow: [document.body.scrollWidth - innerWidth, document.body.scrollHeight - innerHeight],
    external: performance.getEntriesByType("resource").some(r => !r.name.startsWith("file:"))
  };
}

async function setFullscreen(page, active) {
  await page.click("#full");
  // Wait for the app's fullscreenchange handler before sending another click.
  // The DOM flag alone can change before the event on the previous transition.
  const state = await page.evaluate(async expected => {
    const until = performance.now() + 3000;
    const label = expected ? "Ieși din ecran complet" : "Ecran complet";
    const button = document.querySelector("#full");
    while (performance.now() < until && !document.querySelector("dialog").open &&
           (!!document.fullscreenElement !== expected || button.getAttribute("aria-label") !== label)) {
      await new Promise(requestAnimationFrame);
    }
    return [!!document.fullscreenElement, button.getAttribute("aria-label")];
  }, active);
  assert.deepEqual(state, [active, active ? "Ieși din ecran complet" : "Ecran complet"]);
}

test("offline default, controls, fullscreen, import, independent return, ledger and reset", async t => {
  const page = await openSimulator(t, viewport, url);
  const state = () => page.evaluate(inspect);
  assert.equal((await state()).mode, "SIMULARE EXERCIȚIU");
  await page.click("#timeline button:nth-child(5)");
  assert.ok((await state()).blue);
  await setFullscreen(page, true);
  await setFullscreen(page, false);
  await page.evaluate(importFiles, fake);
  const loaded = await state();
  assert.equal(loaded.mode, "RELUARE EXERCIȚIU");
  assert.equal(loaded.count, "01 / 03");
  assert.deepEqual(loaded.lights, ["3"]);
  assert.equal(loaded.rails, 0);
  assert.match(loaded.text, /durată lipsă/);
  assert.match(loaded.text, /timp total necunoscut/);
  assert.deepEqual(loaded.overflow, [0, 0]);
  await page.click("#next");
  assert.equal((await state()).rails, 1);
  assert.match((await state()).text, /scriere T3 11 ms/);
  await page.evaluate(() => {
    document.querySelector("#frame").value = "1";
    document.querySelector("#frame").dispatchEvent(new Event("change"));
  });
  assert.ok((await state()).blue);
  await page.click("#next");
  const response = await state();
  assert.deepEqual(response.lights, ["2"]);
  assert.equal(response.rails, 1);
  assert.match(response.text, /notificare T1 11 ms/);
  await page.click("#inspect");
  const ledger = await state();
  assert.match(ledger.text, /in\/reply/);
  assert.match(ledger.text, /11 ms/);
  assert.doesNotMatch(ledger.text, /secret-file|aabbccdd|aa000000|1700000000000/);
  assert.equal(ledger.external, false);
  await page.click("dialog button");
  await page.click("#demo");
  assert.equal((await state()).mode, "SIMULARE EXERCIȚIU");
  assert.equal(await page.evaluate(() => document.querySelector("#frame").length), 0);
});

test("incomplete evidence, bad input and no reception", async t => {
  const page = await openSimulator(t, { ...viewport, width: 1024, height: 768 }, url);
  await page.evaluate(importFiles, [fake[2], fake[0]]);
  await page.click("#next");
  const partial = await page.evaluate(inspect);
  assert.equal(partial.rails, 0);
  assert.deepEqual(partial.overflow, [0, 0]);
  await page.evaluate(importFiles, ['{"secret":"never-display"}\n']);
  const rejected = await page.evaluate(inspect);
  assert.equal(rejected.error, true);
  assert.doesNotMatch(rejected.text, /secret|never-display/);
  assert.equal(rejected.mode, "RELUARE EXERCIȚIU");
  await page.click("dialog button");
  await page.evaluate(importFiles, [encode(sample(1).slice(0, 2))]);
  const empty = await page.evaluate(inspect);
  assert.deepEqual(empty.lights, []);
  assert.equal(empty.rails, 0);
  assert.match(empty.title, /Fără cadre/);
});

test("narrow viewport keeps controls within the page", async t => {
  const page = await openSimulator(t, { width: 390, height: 844, mobile: true }, url);
  await page.evaluate(importFiles, fake);
  assert.equal((await page.evaluate(inspect)).overflow[0], 0);
  await page.click("#next");
  assert.equal((await page.evaluate(inspect)).rails, 1);
});
