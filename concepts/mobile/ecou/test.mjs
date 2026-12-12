// Exercițiu în Chrome local. Comunicare prin conducte, fără port sau server.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
mkdirSync("build", { recursive: true });
const folder = mkdtempSync("build/chrome-");
const profile = resolve(folder);
const chrome = spawn(process.env.CHROME || "google-chrome", [
  "--headless", "--no-first-run", "--no-default-browser-check",
  "--disable-background-networking", "--disable-component-update",
  "--disable-default-apps", "--disable-sync", "--host-resolver-rules=MAP * ~NOTFOUND",
  "--remote-debugging-pipe", "--user-data-dir=" + profile, "about:blank"
], {
  env: {
    ...process.env, HOME: profile, XDG_CONFIG_HOME: profile, XDG_CACHE_HOME: profile,
    // Calea soclului de profil are o limită de lungime pe Linux.
    TMPDIR: process.platform === "linux" ? "/proc/self/cwd/" + folder : profile
  },
  stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"]
});

const stopped = once(chrome, "exit");
const pending = new Map();
const problems = [];
let lastId = 0;
let buffer = "";
chrome.stdio[4].setEncoding("utf8").on("data", chunk => {
  const parts = (buffer + chunk).split("\0");
  buffer = parts.pop();
  for (const part of parts) {
    const { id, method, params, result, error } = JSON.parse(part);
    if (method === "Network.requestWillBeSent" && !/^(data:|file:)/.test(params.request.url)) {
      problems.push(params.request.url);
    }
    if (method === "Runtime.exceptionThrown" || method === "Network.loadingFailed") problems.push(params);
    if (!pending.has(id)) continue;
    const { resolve, reject } = pending.get(id);
    pending.delete(id);
    if (error) reject(new Error(error.message));
    else resolve(result);
  }
});
chrome.on("exit", () => {
  for (const { reject } of pending.values()) reject(new Error("Chrome s-a oprit."));
});

function call(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++lastId;
    pending.set(id, { resolve, reject });
    chrome.stdio[3].write(JSON.stringify({ method, params, sessionId, id }) + "\0");
  });
}

async function openPage(width, height) {
  const { targetId } = await call("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
  const send = (method, params) => call(method, params, sessionId);
  async function evaluate(expression) {
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression, returnByValue: true, awaitPromise: true
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  }
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width, height, mobile: width <= 430, deviceScaleFactor: 1
  });
  const url = new URL("index.html", import.meta.url).href;
  await send("Page.navigate", { url });
  await evaluate(`new Promise(resolve => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', () => resolve(), { once: true });
  }).then(() => document.fonts.ready).then(() => document.querySelector('.scene').decode())`);
  assert.equal(await evaluate("location.href"), url);

  async function capture(name) {
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    const png = Buffer.from(data, "base64");
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
    if (name === "ecou") assert.ok(png.length < 350000);
    writeFileSync("build/" + name + ".png", png);
  }

  async function click(action) {
    const { x, y } = await evaluate(`(() => {
      const button = document.querySelector('[data-action="${action}"]');
      button.scrollIntoView({block: "nearest"});
      const rect = button.getBoundingClientRect();
      const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
      if (rect.height < 44 || !button.contains(document.elementFromPoint(x, y))) {
        throw new Error("Buton inaccesibil: ${action}");
      }
      return { x, y };
    })()`);
    for (const type of ["mousePressed", "mouseReleased"]) {
      await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
    }
  }

  async function check(state, actions) {
    const status = await evaluate(`(() => {
      const visible = el => {
        const r = el.getBoundingClientRect();
        return r.height > 0 && r.y >= 0 && r.bottom <= innerHeight;
      };
      return {
        state: document.body.dataset.state,
        actions: [...document.querySelectorAll('button')].filter(el => el.offsetHeight)
          .map(el => el.dataset.action).sort(),
        labels: ['.exercise', '.bar strong'].map(s => document.querySelector(s)).filter(visible)
          .map(el => el.innerText.trim()),
        overflow: [...document.querySelectorAll('body, .app, header, main, .thread, .bubble, button, footer')]
          .some(el => el.scrollWidth > el.clientWidth + 1),
        text: document.querySelector('#history').innerText
      };
    })()`);
    assert.equal(status.state, state);
    assert.deepEqual(status.actions, [...actions, "reset"].sort());
    assert.deepEqual(status.labels, ["EXERCIȚIU", "SIMULARE"]);
    assert.equal(status.overflow, false, "Conținut prea lat la " + width + " în " + state);
    return status.text;
  }

  return { evaluate, capture, click, check };
}

async function exercise(width, height) {
  const page = await openPage(width, height);
  const { check, click, capture, evaluate } = page;
  const reference = width === 390 && height === 844;
  const ready = () => check("ready", ["send", "other"]);
  const waiting = () => check("waiting", ["receive", "expire"]);
  assert.equal(await ready(), "");
  const prompt = await evaluate("document.querySelector('.intro').innerText");
  for (const phrase of ["Ecou", "Asistent automat", "Fără semnal mobil", "Scena Lunei", "±18 m", "12 s"]) {
    assert.ok(prompt.includes(phrase), phrase);
  }
  assert.ok(await evaluate(`[...document.querySelectorAll('.replies button, .notice')].every(button => {
    const rect = button.getBoundingClientRect();
    return rect.top >= document.querySelector('header').getBoundingClientRect().bottom
      && rect.bottom <= document.querySelector('footer').getBoundingClientRect().top;
  })`), "Răspunsurile și explicația de siguranță trebuie să fie vizibile la " + width + " × " + height);
  await capture(reference ? "ecou" : "ready-" + width);
  await click("send");
  assert.match(await waiting(), /Am nevoie de ajutor[\s\S]*Așteptăm confirmarea/);
  if (reference) await capture("waiting");
  await evaluate("document.querySelector('[data-action=take]').click()");
  assert.doesNotMatch(await waiting(), /Operator|Primire confirmată|Am preluat/);
  await click("expire");
  const expired = await check("unconfirmed", ["retry"]);
  assert.match(expired, /Încercarea a expirat/);
  assert.doesNotMatch(expired, /Primire confirmată|Am preluat/);
  if (reference || width === 320) await capture("expired-" + width);
  await click("retry");
  assert.match(await waiting(), /Încercarea a expirat[\s\S]*Retrimit aceeași alertă.[\s\S]*Așteptăm confirmarea/);
  await click("receive");
  const received = await check("received", ["take"]);
  assert.match(received, /Dispecerat\s+Primire confirmată/);
  assert.doesNotMatch(received, /Am preluat/);
  if (reference) await capture("received");
  await click("take");
  assert.match(await check("taken", []), /Dispecerat\s+Primire confirmată[\s\S]*Operator\s+Am preluat cazul tău/);
  if (reference || width === 320) await capture("taken-" + width);
  await click("reset");
  assert.equal(await ready(), "");
  assert.equal(await evaluate("document.querySelector('main').scrollTop"), 0);
  await click("other");
  assert.match(await waiting(), /Ajut pe altcineva/);
  await click("reset");
  assert.equal(await ready(), "");
  console.log("OK", width, height, "· ambele alegeri, expirare, reîncercare, confirmări, resetare");
}

async function twoAlerts() {
  const first = await openPage(390, 844);
  const second = await openPage(390, 844);
  for (const page of [first, second]) {
    await page.click("send");
    await page.click("receive");
    await page.check("received", ["take"]);
  }
  await first.click("take");
  assert.match(await first.check("taken", []), /Am preluat cazul/);
  assert.doesNotMatch(await second.check("received", ["take"]), /Am preluat cazul/);
  await first.click("reset");
  await first.check("ready", ["send", "other"]);
  await second.check("received", ["take"]);
  console.log("OK · două pagini independente, numai prima primește preluarea");
}

const limit = setTimeout(() => chrome.kill(), 60000);
try {
  console.log((await call("Browser.getVersion")).product);
  for (const size of [[390, 844], [320, 568], [360, 640], [375, 667], [414, 736], [430, 932], [1366, 768], [1280, 900]]) {
    await exercise(...size);
  }
  await twoAlerts();
  assert.deepEqual(problems, []);
  console.log("OK · numai fișiere locale și date în pagină, fără erori JavaScript");
} finally {
  if (chrome.exitCode === null && !chrome.signalCode) await call("Browser.close");
  await stopped;
  clearTimeout(limit);
  rmSync(profile, { recursive: true, force: true });
}
