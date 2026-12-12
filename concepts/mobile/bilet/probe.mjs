// Probe locale în Chrome, prin pipe-uri anonime. Nu deschidem niciun port.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { once } from "node:events";

const build = fileURLToPath(new URL("./build/", import.meta.url));
const file = new URL("./index.html", import.meta.url).href;
mkdirSync(build, { recursive: true });
const folder = mkdtempSync(join(build, "chrome-"));
const chrome = spawn(process.env.CHROME || "google-chrome", [
  "--headless", "--no-first-run", "--no-default-browser-check",
  "--disable-sync", "--disable-background-networking", "--disable-component-update",
  "--disable-dev-shm-usage", "--remote-debugging-pipe",
  "--user-data-dir=" + join(folder, "profile"),
], {
  cwd: folder,
  // Adresa socketului local al profilului Chrome trebuie să rămână scurtă.
  env: { ...process.env, TMPDIR: "/proc/self/cwd" },
  stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"],
});

let sequence = 0;
const pending = new Map();
const errors = [];
let buffer = "";
chrome.stdio[4].setEncoding("utf8").on("data", chunk => {
  const parts = (buffer + chunk).split("\0");
  buffer = parts.pop();
  for (const part of parts) {
    const { id, result, error, method, params } = JSON.parse(part);
    if (method === "Network.requestWillBeSent" && !/^(file|data):/.test(params.request.url)) {
      errors.push(params.request.url);
    }
    if (method === "Runtime.exceptionThrown") errors.push(params.exceptionDetails);
    const task = pending.get(id);
    if (!task) continue;
    pending.delete(id);
    if (error) task.reject(new Error(error.message));
    else task.resolve(result);
  }
});

function call(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
  });
}

async function newTicket() {
  const { targetId } = await call("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
  const send = (method, params) => call(method, params, sessionId);
  async function evaluate(expression) {
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression, returnByValue: true, awaitPromise: true,
    });
    assert.ok(!exceptionDetails, exceptionDetails?.exception?.description);
    return result.value;
  }
  await send("Page.enable");
  await send("Network.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: file });
  await evaluate(`new Promise(resolve => document.readyState === "complete" ?
    resolve(true) : addEventListener("load", () => resolve(true), { once: true }))`);
  async function resize(width, height, reduce = true) {
    const mobile = width <= 430;
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
    await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: reduce ? "reduce" : "no-preference" }],
    });
  }
  async function click(name, input = "mouse", count = 1) {
    const { x, y, visible } = await evaluate(`(() => {
      const button = document.querySelector('[data-action="${name}"]');
      const box = button.getBoundingClientRect();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      return { x, y, visible: button.contains(document.elementFromPoint(x, y)) };
    })()`);
    assert(visible, "Acțiune inaccesibilă " + name);
    for (let n = 1; n <= count; n++) {
      if (input === "touch") {
        await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } else {
        for (const type of ["mousePressed", "mouseReleased"]) {
          await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: n });
        }
      }
    }
  }
  async function snapshot(name) {
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    const png = Buffer.from(data, "base64");
    writeFileSync(join(build, name + ".png"), png);
    return png;
  }
  return { send, evaluate, resize, click, snapshot };
}

const actions = {
  ready: ["send", "reset"],
  waiting: ["reset", "receive", "expire"],
  received: ["reset", "take"],
  taken: ["reset"],
  unconfirmed: ["retry", "reset"],
};

async function check(ticket, state) {
  const info = await ticket.evaluate(`(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect();
    const available = Array.from(document.querySelectorAll("button[data-action]")).filter(button => button.offsetWidth);
    return {
      state: document.body.dataset.state,
      content: document.body.innerText,
      width: innerWidth, height: innerHeight, scroll: document.documentElement.scrollHeight,
      fits: document.documentElement.scrollWidth <= innerWidth,
      labels: box(".exercise").top >= 0 && box(".simulation").bottom <= innerHeight,
      actions: available.map(button => button.dataset.action),
      targets: available.every(button => button.offsetHeight >= 44 && button.offsetWidth >= 44),
    };
  })()`);
  assert.equal(info.state, state);
  assert.deepEqual(info.actions, actions[state]);
  assert(info.fits && info.labels && info.targets, JSON.stringify(info));
  for (const phrase of ["Voost Rescue Mesh", "EXERCIȚIU", "SIMULARE", "Scena Lunei", "±18 m", "12 s", "Fără semnal mobil"]) {
    assert(info.content.includes(phrase), phrase);
  }
  const texts = {
    ready: /Trimite alerta/,
    waiting: /Încă nu știm dacă alerta a ajuns/,
    received: /Alerta a ajuns la dispecerat\.\s+Preluarea de către un operator nu a fost confirmată/,
    taken: /Un operator a preluat alerta\.\s+Preluarea nu confirmă sosirea unei echipe/,
    unconfirmed: /Încercarea a expirat\.\s+Nu știm dacă alerta a ajuns/,
  };
  assert.match(info.content, texts[state]);
  assert(info.scroll <= info.height + 1, JSON.stringify(info));
}

try {
  console.log((await call("Browser.getVersion")).product);
  const a = await newTicket();
  const screens = [
    [390, 844], [320, 480], [320, 568], [360, 640], [375, 667], [412, 915],
    [430, 680], [430, 780], [430, 932], [1280, 720], [1440, 900],
  ];
  for (const [width, height] of screens) {
    await a.resize(width, height);
    const run = async state => {
      await check(a, state);
      const png = await a.snapshot(state + "-" + width + "x" + height);
      if (width === 390 && state === "ready") {
        assert.equal(png.readUInt32BE(16), 390);
        assert.equal(png.readUInt32BE(20), 844);
        assert(png.length < 350000);
        console.log("PNG 390×844", png.length, "octeți");
      }
    };
    await run("ready");
    for (const [action, expected] of [
      ["send", "waiting"], ["expire", "unconfirmed"], ["retry", "waiting"],
      ["receive", "received"], ["take", "taken"], ["reset", "ready"],
    ]) {
      // A doua atingere în același loc nu trebuie să preia cazul.
      await a.click(action, width < 500 ? "touch" : "mouse", action === "receive" ? 2 : 1);
      if (expected === "ready") await check(a, "ready");
      else await run(expected);
    }
    console.log("Flux complet", width, height);
  }

  await a.evaluate(`document.querySelector('[data-action="send"]').focus()`);
  for (const type of ["keyDown", "keyUp"]) {
    await a.send("Input.dispatchKeyEvent", {
      type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : "",
    });
  }
  await check(a, "waiting");
  await a.click("reset");
  await check(a, "ready");

  const b = await newTicket();
  for (const page of [a, b]) {
    await page.resize(390, 844, false);
    await page.click("send");
    await check(page, "waiting");
    await page.evaluate('document.querySelector(\'[data-action="take"]\').click()');
    await check(page, "waiting");
    await page.click("receive");
    await check(page, "received");
  }
  await a.click("take");
  await check(a, "taken");
  await check(b, "received");
  await b.click("reset");
  await check(b, "ready");
  await check(a, "taken");
  assert.deepEqual(errors, []);
  console.log("Două bilete independente. O singură preluare. Fără solicitări externe.");
} finally {
  const exited = once(chrome, "exit");
  await call("Browser.close");
  await exited;
  rmSync(folder, { recursive: true, force: true });
}
