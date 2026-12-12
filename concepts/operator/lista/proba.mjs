// Test local în Chrome, prin două fluxuri anonime. Nu deschide un port.
import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

const profile = await mkdtemp(join(tmpdir(), "lista-"));
const chrome = spawn(process.env.CHROME || "google-chrome", [
  "--headless", "--no-first-run", "--no-default-browser-check",
  "--disable-background-networking", "--disable-component-update", "--disable-sync",
  "--disable-extensions", "--host-resolver-rules=MAP * ~NOTFOUND",
  "--user-data-dir=" + profile, "--remote-debugging-pipe", "about:blank"
], { stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"] });
const closed = once(chrome, "close");
const pending = new Map();
const errors = [];
let buffer = "";
let serial = 0;
let sessionId;
chrome.stdio[4].setEncoding("utf8").on("data", chunk => {
  const packets = (buffer + chunk).split("\0");
  buffer = packets.pop();
  for (const packet of packets) {
    const { id, result, error, method, params } = JSON.parse(packet);
    if (method === "Runtime.exceptionThrown") errors.push(params.exceptionDetails.text);
    if (method === "Network.requestWillBeSent" && !params.request.url.startsWith("file:")) {
      errors.push(params.request.url);
    }
    if (!pending.has(id)) continue;
    const { resolve, reject, timer } = pending.get(id);
    clearTimeout(timer);
    pending.delete(id);
    if (error) reject(Error(error.message));
    else resolve(result);
  }
});

function send(method, params = {}) {
  const id = ++serial;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Fără răspuns la " + method)), 8000);
    pending.set(id, { resolve, reject, timer });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
  });
}

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  assert.equal(result.exceptionDetails, undefined, result.exceptionDetails?.exception.description);
  return result.result.value;
}

async function size(width, height, touch) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: touch });
  await send("Emulation.setTouchEmulationEnabled", { enabled: touch });
  await evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))");
}

async function press(key) {
  const code = key === "Enter" ? "Enter" : "Key" + key.toUpperCase();
  const windowsVirtualKeyCode = key === "Enter" ? 13 : key.toUpperCase().charCodeAt(0);
  for (const type of ["keyDown", "keyUp"]) {
    await send("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode, text: type === "keyDown" && key === "Enter" ? "\r" : "" });
  }
}

async function activate(id, mode) {
  if (mode === "taste" && id !== "reset") {
    const key = id === "relay" ? "r" : id.at(-1).toLowerCase();
    await press(key);
    assert.equal(await evaluate("document.activeElement.id"), id);
    await press("Enter");
    return;
  }
  const point = await evaluate(`(() => {
    const {x,y,width,height} = document.getElementById("${id}").getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  })()`);
  if (mode === "atingere") {
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else {
    for (const type of ["mousePressed", "mouseReleased"]) {
      await send("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount: 1 });
    }
  }
}

function screenState() {
  const all = selector => [...document.querySelectorAll(selector)];
  const visible = el => {
    const { top, bottom, width, left, right, height } = el.getBoundingClientRect();
    return top >= 0 && bottom <= innerHeight && left >= 0 && right <= innerWidth && width > 0 && height > 0;
  };
  return {
    alerts: all(".alert").map(el => [el.id, el.querySelector(".state").innerText.trim()]),
    phones: all(".phone").map(el => [el.id, el.querySelector("p").innerText.trim()]),
    counts: all(".counts strong").map(el => el.innerText),
    buttons: all(".take:not([hidden])").map(el => el.id),
    delivery: all(".delivery:not([hidden])").map(el => el.innerText.trim()),
    relay: document.querySelector("#relay-title").innerText,
    exercise: document.querySelector(".exercise").innerText.replace(/\s+/g, " "),
    fits: document.documentElement.scrollWidth <= innerWidth &&
      all(".exercise, .alert, .phone, .notice, #link, button:not([hidden])").every(visible),
    touch: all("button:not([hidden])").every(el => el.offsetHeight >= 44 && el.offsetWidth >= 44)
  };
}

async function check(connected, taken = "", confirmed = "") {
  const screen = await evaluate("(" + screenState + ")()");
  const ids = ["A", "B"];
  assert.deepEqual(screen, {
    alerts: ids.map(id => ["alert-" + id, taken.includes(id) ? "Preluată" : "De preluat"]),
    phones: ids.map(id => ["phone-" + id, confirmed.includes(id) ? "Preluată de operator" : "Primită la dispecerat"]),
    counts: [String(2 - taken.length), String(taken.length)],
    buttons: ids.filter(id => !taken.includes(id)).map(id => "take-" + id),
    delivery: ids.filter(id => taken.includes(id)).map(id => confirmed.includes(id) ?
      "Confirmare trimisă" : "Confirmare în așteptare"),
    relay: connected ? "Releu conectat" : "Releu întrerupt",
    exercise: "EXERCIȚIU SIMULARE",
    fits: true, touch: true
  });
}

async function scenario(width, height, mode) {
  await size(width, height, mode === "atingere");
  const use = id => activate(id, mode);
  await check(true);
  assert.equal(await evaluate('new Set([...document.querySelectorAll(".place")].map(el => el.innerText)).size'), 1);
  for (const id of ["A", "B"]) {
    await use("relay");
    await check(false);
    await use("take-" + id);
    if (mode === "taste") await press("Enter");
    await check(false, id);
    await use("relay");
    await check(true, id, id);
    assert.match(await evaluate('document.querySelector("#relay-detail").innerText'), /2 alerte retransmise/);
    await use("relay");
    await check(false, id, id);
    await use("relay");
    await check(true, id, id);
    await use("reset");
    await check(true);
  }
  await use("take-B");
  await check(true, "B", "B");
  await use("relay");
  await use("take-A");
  await check(false, "AB", "B");
  await use("reset");
  await check(true);
  console.log(`OK · ${width} × ${height} · ${mode}`);
}

const url = new URL("index.html", import.meta.url).href;
try {
  console.log((await send("Browser.getVersion")).product);
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await send("Page.navigate", { url });
  await evaluate(`new Promise(resolve => {
    if (document.readyState === 'complete') resolve(true);
    else window.addEventListener('load', () => resolve(true), { once: true });
  })`);
  assert.equal(await evaluate("location.href"), url);
  await evaluate("document.fonts.ready.then(() => true)");
  assert.equal(await evaluate('document.querySelector("footer a").getAttribute("href")'), "../index.html");
  await scenario(1440, 900, "taste");
  await scenario(1280, 720, "mouse");
  await scenario(1024, 768, "atingere");
  await scenario(768, 1024, "atingere");
  await scenario(820, 1180, "atingere");
  await scenario(1024, 1366, "atingere");
  await size(1280, 720, false);
  await activate("shortcuts", "mouse");
  await press("a");
  assert.equal(await evaluate("document.activeElement.id"), "shortcuts");
  await activate("shortcuts", "mouse");
  await press("a");
  assert.equal(await evaluate("document.activeElement.id"), "take-A");
  await check(true);

  await size(320, 640, true);
  await evaluate("window.scrollTo(0, document.documentElement.scrollHeight)");
  assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
  assert.equal(await evaluate('document.querySelector(".exercise").getBoundingClientRect().top >= 0'), true);
  console.log("OK · taste dezactivate și reactivate · marcaje vizibile după derulare la 320 px");
  assert.deepEqual(errors, []);
} finally {
  chrome.kill();
  await closed;
  await rm(profile, { recursive: true, force: true });
}
