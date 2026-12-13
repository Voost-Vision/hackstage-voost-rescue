import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { openSimulator } from "../ui/chrome.mjs";
import android from "./android.cjs";

// Run the actual capture listener assembled by MainActivity against a small
// local fixture. No GPS, real WebView or external resources.
function mount() {
  document.querySelectorAll("link[rel=stylesheet]").forEach(node => node.remove());
  document.body.innerHTML = `
    <button id="sos" data-sos-fix="1"><strong>SOS cu locație</strong></button>
    <button id="elsewhere">Altă zonă</button>
    <button id="fixToggle">Pregătește</button>
    <button id="alternative">În doi pași</button>
    <dialog id="orbitSheet"><button id="orbitSubmit" data-sos-fix="1">SOS cu locație</button></dialog>`;
  const events = window.events = [];
  window.Voost = {
    fixInput(marker, action) {
      if (marker === "test-document" && action !== "clear") events.push(action);
    },
    cancelFix() {}
  };
  document.getElementById("sos").onpointerdown = e => {
    if (e.isTrusted) events.push(navigator.userActivation.isActive ? "active" : "inactive");
  };
  const sheet = document.getElementById("orbitSheet");
  document.getElementById("alternative").onclick = () => sheet.showModal();
  document.getElementById("orbitSubmit").onclick = () => {
    sheet.close();
    events.push("sent");
  };
}

test("Chrome mobil local · prima atingere, opt-out și confirmare accesibilă", async t => {
  const script = android.compile(t)("33", "script");
  const page = await openSimulator(t, {width:390, height:800, mobile:true}, undefined,
    "addEventListener('load', () => {(" + mount + ")();" + script + "})", true);
  const events = () => page.evaluate(() => window.events.splice(0));
  const until = async value => {
    for (let i=0; i<80; i++) {
      if (await page.evaluate(key => events.includes(key), value)) return;
      await pause(25);
    }
    assert.fail(value);
  };
  assert.deepEqual(await events(), []);
  await page.touch("touchStart", await page.center("#sos strong"));
  await until("inactive");
  assert.deepEqual(await events(), ["hold", "inactive"]);
  await page.touch("touchEnd");
  await until("release");
  assert.deepEqual(await events(), ["release"]);
  await page.click("#elsewhere");
  await page.evaluate(() => {
    const button = document.getElementById("sos");
    button.dispatchEvent(new PointerEvent("pointerdown", {bubbles:true, isPrimary:true, button:0}));
    button.click();
    document.getElementById("fixToggle").click();
    delete button.dataset.sosFix;
  });
  assert.deepEqual(await events(), []);
  await page.click("#sos");
  await until("active");
  assert.deepEqual(await events(), ["active"]);
  await page.click("#fixToggle");
  await until("manual");
  assert.deepEqual(await events(), ["manual"]);
  await page.evaluate(() => document.getElementById("alternative").click());
  await page.click("#orbitSubmit");
  await until("sent");
  assert.deepEqual(await events(), ["sent"]);
  await page.click("#alternative");
  await page.click("#orbitSubmit");
  await until("sent");
  assert.deepEqual(await events(), ["confirm", "sent"]);
});
