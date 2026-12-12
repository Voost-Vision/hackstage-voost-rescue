"use strict";

// Chrome local, controlat prin conducte. Niciun server, port sau dispozitiv.
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { EventEmitter, once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { pathToFileURL } = require("node:url");
const { setTimeout: wait } = require("node:timers/promises");

function simulate() {
  const byId = id => document.getElementById(id);
  window.ip = true;
  window.fetch = async () => ({ ok: window.ip, json: async () => [] });
  Object.defineProperty(navigator, "bluetooth", { value: { requestDevice() {} } });
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector(".labels span").textContent = "Simulare";
    DesktopBLE.Relay = class {
      constructor(_, receive, status) {
        window.link = { receive, status };
      }
      choose() { link.status("connected"); }
      stop() { link.status("idle"); }
    };
  });
  window.round = async () => {
    window.phones = [0, 1].map(i => new Mesh.Phone(byId("code" + i).textContent.replaceAll(" ", "")));
    await phones[0].send(0, 2, { x: 7, y: 29, quality: 3 });
    await phones[1].send(0, 0);
  };
  window.retry = async i => {
    const phone = phones[i];
    await phone.confirm(await link.receive(i, phone.outgoing()));
  };
  window.states = () => phones.map(p => p.state.taken !== null ? "preluată" :
    p.state.received !== null ? "primită" : "fără confirmare");
}

test("Proiecție · consola reală cu două telefoane simulate", { timeout: 30000 }, async t => {
  const build = path.join(__dirname, "build");
  fs.mkdirSync(build, { recursive: true });
  const dir = fs.mkdtempSync(path.join(build, "test-"));
  const file = path.join(dir, "index.html");
  const html = execFileSync("python3", ["-B", "-c", `
from show import attach, server
attach()
page = server.ASSETS["/mentor"][0].read_bytes().decode()
assert "<div hidden inert>" in page and "mentor.css" in page and "mentor.js" in page
assert "mentor.css" not in server.ASSETS["/"][0].read_text()
for route, (asset, _) in server.ASSETS.items():
    if route not in ("/", "/mentor"):
        page = page.replace('"' + route + '"', '"' + asset.as_uri() + '"')
print(page)
`], { cwd: __dirname, encoding: "utf8" });
  fs.writeFileSync(file, html);
  const chrome = spawn(process.env.CHROME || "google-chrome", [
    "--headless", "--no-first-run", "--disable-background-networking", "--disable-sync",
    "--disable-component-update", "--host-resolver-rules=MAP * ~NOTFOUND", "--disable-gpu",
    "--remote-debugging-pipe", "--user-data-dir=" + path.join(dir, "profile"), "about:blank"
  ], { stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"] });
  const closed = once(chrome, "close");
  const events = new EventEmitter();
  const errors = [];
  let buffer = "", id = 0, sessionId;
  chrome.stdio[4].setEncoding("utf8").on("data", data => {
    const parts = (buffer + data).split("\0");
    buffer = parts.pop();
    for (const part of parts) {
      const msg = JSON.parse(part);
      if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description);
      events.emit(msg.method || String(msg.id), msg);
    }
  });
  t.after(async () => {
    chrome.kill();
    await closed;
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    assert.deepEqual(errors, []);
  });
  async function send(method, params = {}) {
    const reply = once(events, String(++id));
    chrome.stdio[3].write(JSON.stringify({ method, params, sessionId, id }) + "\0");
    const [msg] = await reply;
    if (msg.error) throw Error(msg.error.message);
    return msg.result;
  }
  async function run(expression) {
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression, returnByValue: true, awaitPromise: true
    });
    if (exceptionDetails) throw Error(exceptionDetails.exception?.description);
    return result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 80; i++) {
      if (await run(expression)) return;
      await wait(50);
    }
    assert.fail(expression);
  }
  async function view(name, width, height) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    const { data } = await send("Page.captureScreenshot");
    fs.writeFileSync(path.join(build, name + "-" + width + ".png"), Buffer.from(data, "base64"));
    assert.deepEqual(await run(`[...document.querySelectorAll("body,main,.case,button,#status,#bluetooth")]
      .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.id || el.className || el.tagName)`), []);
    assert.equal(await run(`document.querySelectorAll(".codes, details").length === 4 &&
      [...document.querySelectorAll(".codes, details")].every(el => !el.getClientRects().length)
      && !/\\d{4} \\d{4} \\d{4} \\d{4}/.test(document.body.innerText)`), true);
    assert.ok(await run(`[...document.querySelectorAll(".case button,.case .good:not([hidden])")]
      .slice(0, innerWidth < 801 ? 1 : 2).every(el => el.getBoundingClientRect().bottom <= innerHeight)`), name + width);
  }
  async function key(key, code, text = "") {
    for (const type of ["keyDown", "keyUp"]) {
      await send("Input.dispatchKeyEvent", {
        type, key, code: key, windowsVirtualKeyCode: code, text: type === "keyDown" ? text : ""
      });
    }
  }
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${simulate})()` });
  for (const choice of ["A", "B"]) {
    const loaded = once(events, "Page.loadEventFired");
    await send("Page.navigate", { url: pathToFileURL(file).href + "?round=" + choice });
    await loaded;
    await until("window.link && document.querySelector('#status.good')");
    if (choice === "A") {
      await view("start", 1440, 900);
      await run('document.querySelector("details").open = true');
    }
    await run('document.querySelector("#relay").click(); round()');
    await run("retry(0)");
    await view("single", 1280, 720);
    await run("retry(1)");
    await run("retry(0)");
    assert.deepEqual(await run("states()"), ["primită", "primită"]);
    assert.equal(await run("totals.textContent"), "2 cazuri · 0 preluate");
    assert.equal(await run('document.querySelector(".latest").closest(".case").querySelector("h3").textContent'), "Caz B · #2");
    for (const [w, h] of [[1280, 660], [1366, 768], [1440, 900], [1512, 982], [390, 844]]) await view("pair", w, h);
    await run('link.status("retrying", 4); window.ip = false');
    await until('document.querySelector("#status.hint")');
    await view("offline", 1280, 800);
    await run('document.querySelector("#relay").focus()');
    await key("Tab", 9);
    assert.equal(await run("document.activeElement.textContent"), "Preiau cazul B · #2");
    if (choice === "A") {
      await key("Tab", 9);
      assert.equal(await run("document.activeElement.textContent"), "Preiau cazul A · #1");
    }
    await view("focus-" + choice, 1280, 720);
    await key("Enter", 13, "\r");
    assert.equal(await run("totals.textContent"), "2 cazuri · 1 preluat");
    assert.deepEqual(await run("states()"), ["primită", "primită"]);
    await run('link.status("connected"); window.ip = true');
    await until('document.querySelector("#status.good")');
    await run("Promise.all([retry(0),retry(1)])");
    const states = await run("states()");
    assert.deepEqual(states, choice === "A" ? ["preluată", "primită"] : ["primită", "preluată"]);
    assert.equal(await run("document.querySelectorAll('.case').length"), 2);
    console.log("Preluare", choice, "· A / B", states);
    await view("taken-" + choice, 1440, 900);
    await view("taken-" + choice, 390, 844);
    await run('link.status("unsupported")');
    assert.equal(await run('document.querySelector("#relay").hidden'), true);
    await view("unsupported", 390, 844);
    await run("localStorage.clear()");
  }
});
