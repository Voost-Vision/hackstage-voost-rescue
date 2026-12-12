"use strict";

// Folosește Chromium local, direct pe file://. Niciun server de test.
const assert = require("node:assert/strict");
const test = require("node:test");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

test("Panoramă SOS în Chromium offline", async t => {
  const temp = fs.mkdtempSync(path.join(__dirname, ".data-browser-"));
  process.env.TMPDIR = temp;
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const browser = await chromium.launch({ args: ["--disable-background-networking"] });
  t.after(() => browser.close());
  t.diagnostic("Chromium " + browser.version());
  const page = await browser.newPage({ offline: true, viewport: { width: 1600, height: 960 } });
  page.setDefaultTimeout(3500);
  const external = [], errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("request", r => { if (!r.url().startsWith("file:")) external.push(r.url()); });
  const click = selector => page.locator(selector).click();
  const text = selector => page.locator(selector).textContent();
  const bounds = selector => page.locator(selector).boundingBox();
  const waitFor = selector => page.locator(selector).waitFor();
  const capture = async name => {
    if (!process.argv.includes("--png")) return;
    await page.mouse.move(0, 0);
    await page.screenshot({ path: path.join(__dirname, name + ".png") });
  };
  async function checkPhones(a, b) {
    const actual = await page.locator(".readouts small:first-of-type").allTextContents();
    assert.deepEqual(actual, ["Alertă " + a, "Alertă " + b]);
    assert.deepEqual(await page.locator(".choice small").allTextContents().then(items => items.map(s => s.trim())), actual);
    assert.equal(await text("#count"), "2 cazuri");
    t.diagnostic((await text("#link span")) + " — A / B — " + actual.join(" / "));
  }

  await page.goto(pathToFileURL(path.join(__dirname, "index.html")).href);
  await waitFor("#take");
  await capture("panorama");
  t.beforeEach(async () => {
    await page.reload();
    await waitFor("#take");
    await page.setViewportSize({ width: 1366, height: 768 });
    await click("#simulate");
  });

  await t.test("Harta se deschide din fișier și păstrează ambele marcaje în cadru", async () => {
    await click("#dismiss");
    assert.match(await page.title(), /Voost Rescue Mesh/);
    assert.equal(await text(".exercise"), "Exercițiu · Simulare");
    assert.match(await text("#sent"), /±4 m/);
    assert.equal(await page.locator("#pin1 .dot").count(), 0);
    await waitFor("#pin1 .outline");
    for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [1024, 680]]) {
      await page.setViewportSize({ width, height });
      const { x, y } = await bounds("#pin0 .dot");
      const dock = await bounds(".dock");
      assert.ok(x > 0 && x < width && y < dock.y && dock.y + dock.height <= height);
      for (const selector of [".exercise", "#simulate", "#pin0 .tag", "#pin1 .tag", ".flag", "#take"]) {
        const rect = await bounds(selector);
        assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= width && rect.y >= 0 && rect.y + rect.height <= height,
          selector + " la " + width + " × " + height);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    await page.setViewportSize({ width: 1366, height: 768 });
    await click("#pin1 .tag");
    assert.equal(await text("#place"), "Podul Indigo");
    assert.match(await text("#sent"), /doar zona reperului/);
    assert.equal(await text("#where"), "Fără poziție");
    assert.equal(await bounds("#fix"), null);
    await click("#pin0");
    assert.equal(await text("#place"), "Arcul de Mentă");
    const start = await bounds("#pin0 .dot");
    await click("#in");
    assert.ok((await bounds("#park")).width > 1366);
    await click("#out");
    assert.deepEqual(await bounds("#pin0 .dot"), start);
    await click("#fold");
    assert.equal(await bounds("#rows"), null);
    await click("#fold");
    await page.locator("#row1").press("Enter");
    assert.equal(await text("#case"), "Caz B");
    await click("#row0");
  });

  await t.test("Raportări separate, întârziere, vechime și lipsa preciziei", async () => {
    const start = await bounds("#pin0 .dot");
    const sos = await text("#pin0 .tag");
    assert.equal(await text("#details"), "21:14:37 · acum 18 s · ±8 m");
    await click("#report");
    const saved = await bounds("#fix .dot");
    assert.equal(await text("#where"), "Fântâna Azur");
    assert.equal(await text("#details"), "21:14:55 · acum 1 s · ±15 m");
    await click("#late");
    assert.match(await text("#note"), /ignorat/);
    assert.equal(await text("#details"), "21:14:55 · acum 2 s · ±15 m");
    assert.deepEqual(await bounds("#fix .dot"), saved);
    await click("#old");
    await waitFor("#stale");
    assert.match(await text("#details"), /acum 1 min 2 s/);
    await click("#report");
    assert.match(await text("#details"), /precizie necunoscută/);
    assert.equal(await bounds("#stale"), null);
    await click("#clear");
    assert.equal(await text("#where"), "Fără raport ulterior");
    assert.match(await text("#sent"), /±4 m/);
    assert.equal(await bounds("#fix"), null);
    await click("#report");
    assert.equal(await text("#where"), "Poarta de Sud");
    assert.deepEqual(await bounds("#pin0 .dot"), start);
    assert.equal(await text("#pin0 .tag"), sos);
    await click("#reset");
    await waitFor("#fix .dot");
  });

  for (const slot of [0, 1]) {
    const letter = "AB"[slot];
    await t.test("Doar telefonul " + letter + " primește preluarea la revenire", async () => {
      await click("#pin" + slot + " .tag");
      assert.equal(await text("#case"), "Caz " + letter);
      await checkPhones("primită", "primită");
      await click("#switch");
      await click("#report");
      await click("#take");
      assert.equal(await text("#taken"), "1 preluat");
      assert.match(await text("#answer"), /așteptare/);
      await checkPhones("primită", "primită");
      await click("#link");
      await waitFor("#phone" + slot + " small:text-is('Alertă preluată')");
      assert.equal(await text("#where"), slot ? "Scena Mareei" : "Fântâna Azur");
      await checkPhones(slot ? "primită" : "preluată", slot ? "preluată" : "primită");
      if (!slot) await capture("confirmare");
      await click("#repeat");
      await page.locator("#note").getByText(/Același SOS/).waitFor();
      assert.equal(await text("#count"), "2 cazuri");
      assert.ok(await page.locator("#take").isDisabled());
      await click("#reset");
      await waitFor("#phone" + slot + " small:text-is('Alertă primită')");
      assert.equal(await text("#taken"), "0 preluate");
    });
  }

  await t.test("Reluarea după expirare păstrează ora și cele două cazuri", async () => {
    const initial = await text("#sent");
    await click("#old");
    await click("#old");
    await click("#take");
    assert.match(await text("#take"), /Reia alerta A/);
    await checkPhones("primită", "primită");
    await click("#take");
    await waitFor("#phone0 small:text-is('Alertă preluată')");
    assert.equal(await text("#sent"), initial);
    await checkPhones("preluată", "primită");
    await page.keyboard.press("Escape");
    assert.equal(await bounds("#sim"), null);
    assert.ok(await bounds(".exercise") && await bounds("#simulate"));
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  t.diagnostic("Zero cereri externe, zero erori în pagină.");
});
