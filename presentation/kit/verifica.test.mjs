import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { openSimulator } from "../../tests/ui/chrome.mjs";

const gallery = new URL("../index.html", import.meta.url);
const root = new URL("../../", import.meta.url);
const desktop = { width: 1366, height: 768, mobile: false };
const pageAt = (t, viewport = desktop) => openSimulator(t, viewport, gallery.href, `
  window.kitIssues = [];
  addEventListener("securitypolicyviolation", e => kitIssues.push(e.blockedURI));
  addEventListener("error", e => kitIssues.push(e.message || e.target?.src || e.target?.href), true);
`);
const exportsOnly = [
  "build/android/voost.apk", "build/android/voost-variante.apk", "build/android/voost-sunmi.apk",
  "presentation/live/build/kit.pdf", "film/proba/build/voost-proba.mp4",
  "film/cinema/build/voost-festival.mp4", "film/cinema/build/voost-nocturn.mp4",
  "film/atlas/build/voost-atlas.mp4", "film/atlas/build/atlas.html",
  "festival/build/survol.mp4", "festival/build/parc.mp4", "festival/build/promenada.mp4",
  "festival/build/Voost-Rescue-Mesh-Studio-3D.zip",
];

test("Destinații locale, ancore, miniaturi și pachetul de prezentare", async t => {
  const page = await pageAt(t);
  const links = await page.evaluate(() => [...document.links].map(a => ({
    path: a.getAttribute("href"), generated: a.hasAttribute("data-local"), label: a.textContent.trim(),
  })));
  const paths = new Set();
  const missing = [];
  for (const { path, label, generated } of links) {
    assert.ok(label, path);
    if (path.startsWith("#")) {
      assert.equal(await page.evaluate(id => !!document.getElementById(id), path.slice(1)), true, path);
      continue;
    }
    const url = new URL(path, gallery);
    assert.match(path, /^[a-z.]/i);
    assert.ok(!path.includes(":") && url.href.startsWith(root.href), path);
    const target = url.pathname.slice(root.pathname.length);
    assert.equal(generated, exportsOnly.includes(target), target);
    if (paths.has(target)) continue;
    paths.add(target);
    try {
      const file = await stat(url);
      assert.ok(file.isFile() && file.size > 0, target);
    } catch (error) {
      if (error.code !== "ENOENT" || (!generated && target !== "hall/index.html")) throw error;
      missing.push(target);
    }
  }

  for (const expected of [...exportsOnly, "web/index.html", "desktop/index.html", "lab/index.html",
    "festival/index.html", "hall/index.html", "ios/README.md", "docs/PROBE.md"]) {
    assert.ok(paths.has(expected), expected);
  }
  for (const role of ["mobile", "operator"]) {
    const base = "concepts/" + role + "/";
    const variants = JSON.parse(await readFile(new URL(base + "variants.json", root), "utf8"));
    for (const { path } of variants) assert.ok(paths.has(base + path), base + path);
  }
  t.diagnostic(paths.size + " destinații distincte, dintre care " + (paths.size - missing.length) + " prezente");
  if (missing.length) t.diagnostic("De verificat la integrare • " + missing.join(", "));
  if (process.env.VOOST_KIT_COMPLET === "1") assert.deepEqual(missing, []);
  // Pentru file://, Chrome poate omite complet intrările Resource Timing.
  assert.deepEqual(await page.evaluate(() => window.kitIssues), []);
  const resources = await page.evaluate(() => [
    ...[...document.querySelectorAll("link[href], script[src], img[src]")].map(el => el.src || el.href),
    ...performance.getEntriesByType("resource").map(entry => entry.name),
  ]);
  assert.ok(resources.length);
  for (const url of resources) {
    assert.ok(url.startsWith(root.href), url);
    assert.ok(!url.includes("/build/"), url);
  }
  const bytes = await Promise.all([...new Set(resources.map(src => src.split("#")[0]))]
    .map(async url => (await stat(new URL(url))).size));
  t.diagnostic("Resurse unice încărcate de galerie, fără HTML • " + bytes.reduce((a, b) => a + b) + " octeți");
});

for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1024, 768], [1366, 768], [1920, 1080]]) {
  test("Galerie și navigare la " + width + " × " + height, async t => {
    const page = await pageAt(t, { width, height, mobile: width < 800 });
    const check = () => page.evaluate(() => {
      const issues = [];
      if (document.documentElement.scrollWidth > innerWidth) issues.push("Lățimea paginii");
      for (const el of document.querySelectorAll("header, h1, h2, h3, p, a:not(.skip), button, img")) {
        const rect = el.getBoundingClientRect();
        if (el instanceof HTMLImageElement && !el.naturalWidth) issues.push(el.src);
        if (!rect.width) continue;
        if (rect.left < -1 || rect.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1) {
          issues.push(el.tagName + " " + el.innerText?.slice(0, 48));
        }
      }
      return issues;
    });
    assert.deepEqual(await check(), []);
    if (await page.evaluate(() => document.getElementById("meniu").checkVisibility())) {
      await page.click("#meniu");
      assert.deepEqual(await check(), []);
    }
    await page.click('nav a[href="#filme"]');
    await until(page, () => location.hash === "#filme" && !document.querySelector(".expanded") &&
      document.querySelector('nav [aria-current]')?.hash === "#filme");
    assert.ok(await page.evaluate(() =>
      document.querySelector("#filme h2").getBoundingClientRect().top >= document.querySelector("header").offsetHeight));
  });
}

async function until(page, predicate) {
  const end = performance.now() + 5000;
  do {
    if (await page.evaluate(predicate)) return;
    await pause(40);
  } while (performance.now() < end);
  assert.fail("Nu s-a îndeplinit condiția " + predicate);
}

for (const [index, title] of ["Cine vede", "Ce poți", "Deschidem"].entries()) {
  test("Proiecție directă din galerie • " + title, async t => {
    const page = await pageAt(t);
    await page.click(".stage a:nth-child(" + (index + 1) + ")");
    await until(page, () => !!document.querySelector("#scene h1"));
    assert.deepEqual(await page.evaluate(() => [
      Number(document.querySelector('[data-choice][aria-pressed=true]').dataset.choice),
      document.querySelector("h1").firstChild.textContent,
      document.querySelector("#counter").innerText,
    ]), [index, title, "1 / 6"]);
    for (let frame = 1; frame <= 6; frame++) {
      if (frame > 1) await page.click("#next");
      await until(page, () => [...document.images].every(img => img.complete && img.naturalWidth));
      const state = await page.evaluate(() => [
        document.getElementById("counter").innerText,
        document.querySelector(".mark").innerText.includes("SIMULARE"),
        document.querySelector("#next use").getBBox().width > 0,
        document.querySelector("dialog a").href,
      ]);
      assert.deepEqual(state, [frame + " / 6", true, true, new URL("live/fisa.html", gallery).href]);
    }
    assert.deepEqual(await page.evaluate(() => window.kitIssues), []);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".role strong")]
      .map(e => e.innerText.replace(/\s+/g, " "))), ["Preluare confirmată", "Primire confirmată"]);
    await page.click("#next");
    assert.equal(await page.evaluate(() => document.querySelector("#counter").innerText), "1 / 6");
  });
}

test("Cei trei pași din galerie • verifică ambele telefoane în simulator", async t => {
  const page = await pageAt(t);
  await page.click(".primary");
  await until(page, () => !!document.querySelector('[data-send="1"]'));
  const read = () => page.evaluate(() => [
    ...[0, 1].map(n => document.querySelector("#phone" + n + " [role=status] strong")?.innerText),
    document.querySelector("#total").innerText,
  ]);
  const receipt = "Primire confirmată";
  await page.click('[data-send="0"]');
  await page.click('[data-send="1"]');
  await until(page, () => document.querySelectorAll("[role=status] strong").length === 2);
  assert.deepEqual(await read(), ["Livrare neconfirmată", "Livrare neconfirmată", "0 cazuri · 0 preluate"]);
  await page.click("#switch");
  await until(page, () => [...document.querySelectorAll("[role=status] strong")].every(e => e.innerText === "Primire confirmată"));
  assert.deepEqual(await read(), [receipt, receipt, "2 cazuri · 0 preluate"]);
  await page.click("#switch");
  const button = await page.evaluate(() => [...document.querySelectorAll("[data-take]")]
    .find(el => el.innerText === "Preiau cazul A").dataset.take);
  await page.click('[data-take="' + button + '"]');
  await until(page, () => document.getElementById("total").innerText.includes("1 preluat"));
  assert.deepEqual(await read(), [receipt, receipt, "2 cazuri · 1 preluat"]);
  await page.click("#switch");
  await until(page, () => document.querySelector("#phone0 [role=status] strong").innerText === "Preluare confirmată");
  assert.deepEqual(await read(), ["Preluare confirmată", receipt, "2 cazuri · 1 preluat"]);
  await page.reset(true);
  await until(page, () => document.querySelectorAll("[data-send]").length === 2);
});
