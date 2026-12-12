// Probe locale în Chrome headless, prin două canale anonime, fără server.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";

const root = fileURLToPath(new URL(".", import.meta.url));
process.chdir(root);
const build = join(root, "build");
mkdirSync(build, { recursive: true });
const profile = mkdtempSync(join(build, "test-"));
const chrome = spawn("google-chrome", [
  "--headless", "--no-first-run", "--no-default-browser-check",
  "--disable-background-networking", "--disable-component-update",
  "--disable-sync", "--disable-extensions", "--disable-default-apps",
  "--host-resolver-rules=MAP * ~NOTFOUND", "--remote-debugging-pipe",
  "--user-data-dir=" + profile, "about:blank"
], {
  stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"],
  env: {
    ...process.env, HOME: profile, XDG_CONFIG_HOME: profile, XDG_CACHE_HOME: profile,
    // Evită limita de lungime a căii socketului Chrome în copiile de lucru Linux.
    TMPDIR: "/proc/" + process.pid + "/cwd/build"
  }
});

const errors = [];
let buffer = "";
let serial = 0;
const pending = new Map();
chrome.stdio[4].setEncoding("utf8").on("data", chunk => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf("\0")) >= 0) {
    const { id, result, error, method, params } = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if (pending.has(id)) {
      const { resolve, reject, timer } = pending.get(id);
      pending.delete(id);
      clearTimeout(timer);
      if (error) reject(new Error(error.message));
      else resolve(result);
    }
    if (method === "Network.requestWillBeSent" && !params.request.url.startsWith("file:")) {
      errors.push(params.request.url);
    }
    if (method === "Runtime.exceptionThrown" || (method === "Log.entryAdded" && params.entry.level === "error")) {
      errors.push(params);
    }
  }
});

function command(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => reject(new Error("Timeout " + method)), 8000);
    pending.set(id, { resolve, reject, timer });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
  });
}

async function participant() {
  const { targetId } = await command("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await command("Target.attachToTarget", { targetId, flatten: true });
  const call = (method, params) => command(method, params, sessionId);
  for (const domain of ["Network", "Runtime", "Log", "Page"]) await call(domain + ".enable");
  const evaluate = async expression => {
    const { result, exceptionDetails } = await call("Runtime.evaluate", {
      expression, returnByValue: true, awaitPromise: true
    });
    assert.ok(!exceptionDetails, result.description);
    return result.value;
  };
  const frame = () => evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))");
  const size = async (width, height) => {
    await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width <= 430 });
    await frame();
  };
  const load = async () => {
    await call("Page.bringToFront");
    await call("Page.navigate", { url: new URL("index.html", import.meta.url).href });
    await evaluate(`new Promise(resolve => {
      if (document.readyState === 'complete') resolve(true);
      else window.addEventListener('load', () => resolve(true), { once: true });
    })`);
    await frame();
    assert.equal(await evaluate("document.querySelector('.map img').naturalWidth > 0"), true);
  };
  const capture = async name => {
    await frame();
    const { data } = await call("Page.captureScreenshot", { format: "png" });
    const png = Buffer.from(data, "base64");
    writeFileSync(join(build, name + ".png"), png);
    return png;
  };
  const rect = selector => evaluate(`document.querySelector('${selector}').getBoundingClientRect().toJSON()`);
  const state = async expected => {
    assert.equal(await evaluate("document.body.dataset.state"), expected);
    const visibleActions = await evaluate(`Array.from(document.querySelectorAll('[data-action]'))
      .filter(el => el.getClientRects().length).map(el => el.dataset.action).sort()`);
    const expectedActions = {
      ready: ["reset", "send"], waiting: ["expire", "receive", "reset"],
      received: ["reset", "take"], taken: ["reset"], unconfirmed: ["reset", "retry"]
    };
    assert.deepEqual(visibleActions, expectedActions[expected]);
    const checks = await evaluate(`Array.from(document.querySelectorAll('.progress li'))
      .filter(el => el.getClientRects().length && getComputedStyle(el.querySelector('svg')).visibility === 'visible')
      .map(el => el.textContent)`);
    const labels = ["Primire la dispecerat", "Preluare de către operator"];
    assert.deepEqual(checks, expected === "taken" ? labels : expected === "received" ? labels.slice(0, 1) : []);
  };
  const click = async selector => {
    await call("Page.bringToFront");
    const { x, y, width, height } = await rect(selector);
    assert.ok(height >= 44 && width >= 44, selector + " prea mic");
    for (const type of ["mousePressed", "mouseReleased"]) {
      await call("Input.dispatchMouseEvent", { type, x: x + width / 2, y: y + height / 2, button: "left", clickCount: 1 });
    }
  };
  const press = name => click("[data-action=" + name + "]");
  const key = async key => {
    for (const type of ["keyDown", "keyUp"]) {
      await call("Input.dispatchKeyEvent", {
        type, key, code: key, text: key === "Enter" && type === "keyDown" ? "\r" : "",
        windowsVirtualKeyCode: key === "Enter" ? 13 : 27
      });
    }
  };
  const swipe = async (fraction, cancel = false) => {
    const { x, y, width } = await rect(".thumb");
    const distance = (await rect(".track")).width - width - 14;
    const touch = (type, fraction) => call("Input.dispatchTouchEvent", {
      type, touchPoints: fraction == null ? [] : [{ x: x + width / 2 + fraction * distance, y: y + width / 2 }]
    });
    await touch("touchStart", 0);
    await touch("touchMove", fraction / 2);
    await touch("touchMove", fraction);
    await touch(cancel ? "touchCancel" : "touchEnd");
    await evaluate("Promise.all(document.querySelector('.thumb').getAnimations().map(anim => anim.finished)).then(() => true)");
    await frame();
  };
  await call("Emulation.setTouchEmulationEnabled", { enabled: true });
  await size(390, 844);
  await load();
  return { evaluate, key, state, click, press, swipe, size, capture, load };
}

async function layout(page, w, h, phase) {
  const faults = await page.evaluate(`(() => {
    const el = s => document.querySelector(s);
    const rect = s => el(s).getBoundingClientRect();
    const errors = [];
    if (document.documentElement.scrollWidth > innerWidth || el('main').scrollWidth > el('main').clientWidth)
      errors.push('depășire orizontală');
    if (el('main').scrollHeight > el('main').clientHeight) errors.push('derulare verticală ' + (el('main').scrollHeight - el('main').clientHeight));
    for (const selector of ['.exercise', '.bar .eyebrow', 'h1', '.signal', '.stage span', '.aid span', '.camp span', '.gate span', '.dot']) {
      const r = rect(selector);
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (r.x < 0 || r.right > innerWidth || !el(selector).contains(top)) errors.push(selector + ' acoperit');
    }
    if (rect('.gate span').bottom >= rect('.sheet').top) errors.push('intrare tăiată');
    if (rect('.stage span').bottom > rect('.radius').top) errors.push('precizie acoperită');
    return errors;
  })()`);
  assert.deepEqual(faults, [], w + "×" + h + " " + phase + " " + faults.join(", "));
}

try {
  console.log((await command("Browser.getVersion")).product);
  const a = await participant();
  await a.state("ready");
  const shot = await a.capture("atlas");
  assert.equal(shot.readUInt32BE(16), 390);
  assert.equal(shot.readUInt32BE(20), 844);
  assert.ok(shot.length < 350000);
  console.log("build/atlas.png 390×844, " + shot.length + " octeți");

  for (const [w, h] of [[390,844], [320,568], [360,640], [375,667], [360,740], [393,852], [412,915], [430,932], [1280,720], [1280,900]]) {
    await a.size(w, h);
    for (const [phase, action] of [
      ["ready"], ["waiting", "send"], ["unconfirmed", "expire"], ["waiting", "retry"],
      ["received", "receive"], ["taken", "take"]
    ]) {
      if (action) await a.press(action);
      await a.state(phase);
      if (w === 390 || phase === "ready" || w === 320) await a.capture(w + "-" + phase);
      await layout(a, w, h, phase);
    }
    await a.press("reset");
    console.log(w + "×" + h + " · cele cinci stări și reîncercarea");
  }

  await a.size(390, 844);
  for (const place of ["stage", "gate", "camp", "aid", "here"]) {
    await a.click("[data-place=" + place + "]");
    assert.equal(await a.evaluate("document.querySelector('[aria-expanded=true]').dataset.place"), place);
    assert.equal(await a.evaluate("document.querySelector('#guide').hidden"), false);
    if (place === "stage") await a.capture("directions");
    await a.key("Escape");
    assert.equal(await a.evaluate("document.querySelector('#guide').hidden"), true);
  }
  await a.click(".stage");
  await a.click("#guide button");
  assert.equal(await a.evaluate("document.querySelector('#guide').hidden"), true);
  await a.swipe(.35);
  await a.state("ready");
  await a.swipe(1, true);
  await a.state("ready");
  await a.swipe(1);
  await a.state("waiting");
  await a.evaluate("document.querySelector('[data-action=take]').click()");
  await a.state("waiting");
  await a.press("reset");
  await a.evaluate("document.querySelector('[data-action=send]').focus()");
  await a.key("Enter");
  await a.state("waiting");
  console.log("Repere, anulare, glisare completă, ordine și tastatură");

  const b = await participant();
  await b.state("ready");
  await b.press("send");
  await a.press("receive");
  await b.press("receive");
  await a.press("take");
  await a.state("taken");
  await b.state("received");
  await b.evaluate("document.querySelector('[data-action=expire]').click()");
  await b.state("received");
  await b.press("reset");
  await a.state("taken");
  await b.state("ready");
  await a.load();
  await a.state("ready");
  assert.deepEqual(errors, []);
  console.log("Două file independente, o singură preluare, reset și reîncărcare. Fără erori sau cereri externe.");
} finally {
  if (chrome.exitCode === null) {
    const exit = once(chrome, "exit");
    await command("Browser.close");
    await exit;
  }
  rmSync(profile, { recursive: true, force: true });
}
