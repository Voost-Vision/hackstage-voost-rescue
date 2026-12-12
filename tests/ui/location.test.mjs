import test from "node:test";
import assert from "node:assert/strict";
import { openSimulator } from "./chrome.mjs";

test("Poziție fictivă editabilă, opțională și separată de reper pe ecran mic", async t => {
  const { click, evaluate } = await openSimulator(t, { width: 320, height: 720, mobile: true });
  await click("#position0");
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await click("#grid0");
  const point = await evaluate(() => {
    const grid = document.getElementById("grid0");
    grid.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    const field = document.getElementById("fix0");
    field.value = "3";
    field.dispatchEvent(new Event("change", { bubbles: true }));
    return document.getElementById("point0").textContent;
  });
  assert.match(point, /65 m · veche de 5 min/);
  await click("#position1");
  assert.equal(await evaluate(() => {
    const field = document.getElementById("fix1");
    field.value = "0";
    field.dispatchEvent(new Event("change", { bubbles: true }));
    return document.getElementById("grid1").checkVisibility();
  }), false);
  await click('[data-send="0"]');
  await click('[data-send="1"]');
  await click("#switch");
  const result = await evaluate(async () => {
    for (let n = 0; n < 100; ++n) {
      if (document.querySelectorAll(".case").length === 2) break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return {
      desk: [...document.querySelectorAll(".case .location-text")].map(e => e.textContent),
      radio: document.getElementById("relay").innerText,
      phone: document.querySelector("#phone0 .location-text").textContent,
    };
  });
  assert.equal(result.phone, point);
  assert.ok(result.desk.includes(point));
  assert.ok(result.desk.some(text => text.includes("fără poziție")));
  assert.doesNotMatch(result.radio, /Poziție|Arcul|±65/);
});
