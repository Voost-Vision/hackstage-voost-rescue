import test, { after } from "node:test";
import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Driverul proiectului creează profilurile lângă propriul fișier.
const dir = fileURLToPath(new URL("build/", import.meta.url));
await mkdir(dir, { recursive: true });
const run = await mkdtemp(join(dir, "panou-"));
after(() => rm(run, { recursive: true, force: true }));
const driver = join(run, "chrome.mjs");
await copyFile(new URL("../ui/chrome.mjs", import.meta.url), driver);
const { openSimulator } = await import(pathToFileURL(driver));
const url = new URL("panel.html", import.meta.url).href;
const viewport = { width: 320, height: 640, mobile: true };

async function openPanel(page) {
  await page.click("#trialLog summary");
  return page.evaluate(async () => {
    // "toggle" se livrează separat de atingere.
    for (let i = 0; i < 20 && !document.querySelector("#trialLog p"); i++) {
      await new Promise(requestAnimationFrame);
    }
    return {
      open: document.querySelector("details").open,
      overflow: document.documentElement.scrollWidth > innerWidth,
      text: document.querySelector("#trialLog").innerText,
      cards: Array.from(document.querySelectorAll("article"), item => item.innerText)
    };
  });
}

test("Panou la cerere, în ordine inversă, cu timpi locali și stări lizibile după reîncărcare", async t => {
  const page = await openSimulator(t, viewport, url);
  const collapsed = await page.evaluate(() => {
    const root = document.getElementById("trialLog");
    TrialLog.mount(root);
    const sent = new Date(2026, 11, 12, 20, 1, 0).getTime();
    let now = sent;
    Date.now = () => now;
    const first = { sent, received: null, taken: null, until: sent + 120000, stops: [] };
    TrialLog.observe(first, "send");
    now += 1250;
    const receipt = { ...first, received: now };
    TrialLog.observe(receipt);
    now += 750;
    TrialLog.observe({ ...receipt, until: null });
    now += 2000;
    const retry = { ...receipt, until: now + 120000 };
    TrialLog.observe(retry);
    now += 1000;
    TrialLog.observe(retry, "down");
    now = retry.until + 500;
    TrialLog.observe({ ...retry, until: null, taken: now, stops: [{ at: retry.until, received: true }] });
    now += 1000;
    const second = { ...first, sent: now, until: now + 120000 };
    TrialLog.observe(second, "send");
    now += 31000;
    TrialLog.observe({ ...second, until: null, stops: [{ at: now, received: false }] });
    TrialLog.mount(root);
    return root.innerText;
  });
  assert.equal(collapsed, "Jurnal SOS · 2 probe");
  const before = await openPanel(page);
  assert.equal(before.open, true);
  assert.equal(before.overflow, false);
  assert.equal(before.cards.length, 2);
  const [second, first] = before.cards;
  assert.match(second, /Proba 2/);
  assert.match(second, /Încercare oprită · Fără confirmare/);
  assert.match(second, /Oprire · fără confirmare · 20:03:36,500 \(\+31 s\)/);
  assert.doesNotMatch(second, /preluare|primire/i);
  assert.match(first, /Trimitere · 20:01:00,000/);
  assert.match(first, /Primire confirmată · 20:01:01,250 \(\+1,25 s\)/);
  assert.match(first, /Pauză · înapoi la SOS/);
  assert.match(first, /Reluarea aceleiași alerte/);
  assert.match(first, /Legătură Bluetooth întreruptă/);
  assert.match(first, /Termen expirat · fără preluare confirmată/);
  assert.match(first, /Preluare confirmată târziu · 20:03:04,500 \(\+124,5 s\)/);
  assert.ok(first.indexOf("Primire confirmată") < first.indexOf("Pauză"));
  assert.ok(first.indexOf("Termen expirat") < first.indexOf("Preluare confirmată târziu"));
  await page.reload();
  await page.evaluate(() => TrialLog.mount(document.getElementById("trialLog")));
  assert.deepEqual(await openPanel(page), before);
  await page.evaluate(() => TrialLog.reset());
  const empty = await openPanel(page);
  assert.match(empty.text, /Nicio probă/);
  assert.equal(empty.cards.length, 0);
  assert.equal(await page.evaluate(() => sessionStorage.length), 0);
});

test("Jurnal disponibil în memorie când se umple stocarea. SOS are stocare separată", async t => {
  const page = await openSimulator(t, viewport, url);
  await page.evaluate(() => {
    localStorage.setItem("gazdă", "starea alertei");
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (...args) {
      if (this === sessionStorage) throw new DOMException("Stocare plină", "QuotaExceededError");
      original.apply(this, args);
    };
    TrialLog.mount(document.getElementById("trialLog"));
    const sent = Date.now();
    TrialLog.observe({ sent, received: null, taken: null, until: sent + 120000, stops: [] }, "send");
  });
  const result = await openPanel(page);
  assert.match(result.text, /doar în memorie/);
  assert.match(result.cards[0], /În așteptare · Fără confirmare/);
  assert.equal(result.overflow, false);
  assert.equal(await page.evaluate(() => {
    TrialLog.reset();
    return localStorage.getItem("gazdă");
  }), "starea alertei");
});
