"use strict";

// Profil temporar, serverul proiectului pe loopback și o singură punte BLE simulată.
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { mkdtempSync, rmSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { setTimeout: wait } = require("node:timers/promises");
require("../../../web/mesh.js");

async function until(read) {
  for (let i = 0; i < 100; ++i) {
    if (await read()) return;
    await wait(50);
  }
  assert.fail("Nu a apărut starea așteptată");
}

async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exit = once(child, "close");
  child.kill();
  await exit;
}

async function service(t) {
  let process, origin, port = 0;
  async function start() {
    process = spawn("python3", ["-B", "-u", "-c",
      "from network.mac.screen import console\n" +
      "with console(" + port + ") as server:\n" +
      " print(server.authority)\n server.serve_forever()"
    ], { cwd: path.join(__dirname, "../../.."), stdio: ["ignore", "pipe", "inherit"] });
    const [chunk] = await Promise.race([
      once(process.stdout, "data"), once(process, "exit").then(() => [null])
    ]);
    assert.ok(chunk, "Serviciul local nu a pornit");
    const address = chunk.toString().trim();
    assert.match(address, /^127\.0\.0\.1:\d+$/);
    port = Number(address.split(":")[1]);
    origin = "http://" + address;
  }
  t.after(() => stop(process));
  await start();
  async function visible(total, taken, ready) {
    await until(async () => {
      const response = await fetch(origin + "/screen", {
        method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: "{}"
      });
      const view = await response.json();
      return view?.cards.length === total && view.cards.filter(card => !card[6]).length === taken &&
        view.ready === ready;
    });
  }
  return { url: origin + "/mentor#bluetooth", start, stop: () => stop(process), visible };
}

async function browser(t) {
  const temp = mkdtempSync(path.join(__dirname, ".probe-"));
  const probe = path.join(temp, "probe");
  let child;
  t.after(async () => {
    await stop(child);
    rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  });
  execFileSync(process.env.CC || "cc", ["-std=c11", "-Wall", "-Wextra", "-Werror", "-pedantic",
    path.join(__dirname, "probe.c"), "-o", probe]);
  const script = execFileSync(probe, { encoding: "utf8" });
  child = spawn(process.env.CHROME || "google-chrome", [
    "--headless", "--no-first-run", "--no-default-browser-check", "--disable-background-networking",
    "--disable-sync", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    "--user-data-dir=" + path.join(temp, "profile"), "--remote-debugging-pipe", "about:blank"
  ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  let id = 0, buffer = "";
  const pending = new Map();
  child.stdio[4].setEncoding("utf8").on("data", data => {
    const frames = (buffer + data).split("\0");
    buffer = frames.pop();
    for (const frame of frames) {
      const response = JSON.parse(frame);
      pending.get(response.id)?.(response);
      pending.delete(response.id);
    }
  });
  async function call(method, params = {}, sessionId) {
    const reply = new Promise(resolve => pending.set(++id, resolve));
    child.stdio[3].write(JSON.stringify({ id, sessionId, method, params }) + "\0");
    const response = await reply;
    if (response.error) throw Error(response.error.message);
    return response.result;
  }
  return async function open(url, fault) {
    const { targetId } = await call("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
    const send = (method, params) => call(method, params, sessionId);
    const close = () => call("Target.closeTarget", { targetId });
    await send("Page.enable");
    await send("Page.addScriptToEvaluateOnNewDocument", { source: script + `
      window.outbox = [];
      window.webkit = { messageHandlers: { voostRadio: { postMessage: m => outbox.push(m) } } };
      document.addEventListener("DOMContentLoaded", () => document.title = "Simulare BLE");
    ` });
    if (fault === "script") {
      await send("Network.enable");
      await send("Network.setBlockedURLs", { urls: ["*/screen.js"] });
    }
    const result = await send("Page.navigate", { url });
    if (fault === "offline") {
      assert.match(result.errorText || "", /CONNECTION_REFUSED/);
      return close();
    }
    assert.equal(result.errorText, undefined);
    async function read(expression) {
      const reply = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (reply.exceptionDetails) throw Error(reply.exceptionDetails.text);
      return reply.result.value;
    }
    await until(() => read("document.readyState === 'complete' && typeof window.voostRadio === 'function'"));
    assert.equal(await read("location.href"), url);
    return {
      read, close, emit: message => read("voostRadio(" + JSON.stringify(message) + ")"),
      actions: () => read("outbox.map(m => m.action)"),
      status: (start, enroll = 0) => read(`voostStatus(${start},${enroll})`)
    };
  };
}

test("Script lipsă, pornire manuală, anulare și revenire fără pornire BLE", { timeout: 20000 }, async t => {
  const open = await browser(t);
  const server = await service(t);
  let page = await open(server.url, "script");
  assert.equal(await page.status(1, 1), false);
  assert.deepEqual(await page.actions(), []);
  await page.close();

  page = await open(server.url);
  await page.read("document.getElementById('relay').click()");
  await page.status(1);
  assert.deepEqual(await page.actions(), ["start"]);
  await page.read("document.getElementById('relay').click()");
  await page.status(1); // o citire deja cerută înaintea anulării
  assert.deepEqual(await page.actions(), ["start", "stop"]);
  await page.close();

  page = await open(server.url);
  assert.deepEqual(await page.status(0), [true, true, 0, 0, ""]);
  assert.deepEqual(await page.actions(), []);
});

for (const chosen of [0, 1]) {
  const name = chosen === 0 ? "A" : "B";
  test("Două alerte, preluare doar pe " + name + " după revenire", { timeout: 25000 }, async t => {
    const open = await browser(t);
    const server = await service(t);
    let page = await open(server.url);
    const codes = await page.read("[0,1].map(i => document.getElementById('code'+i).textContent.replaceAll(' ',''))");
    assert.ok((await page.status(1, 1))[4] === codes[0], "Înscriere explicită în prima pagină");
    await page.status(1);
    assert.deepEqual(await page.actions(), ["start"]);
    await page.emit({ generation: 1, state: "Conectat" });
    await server.visible(0, 0, true);
    const phones = codes.map(code => new Mesh.Phone(code));
    for (const phone of phones) assert.ok(await phone.send(0, 2));
    async function exchange(generation) {
      for (const phone of phones) {
        await page.emit({ generation, slot: phone.slot, packet: phone.outgoing() });
      }
      const replies = await page.read("outbox.splice(0).filter(m => m.action === 'send')");
      assert.deepEqual(replies.map(r => [r.slot, r.generation]), [[0, generation], [1, generation]]);
      for (const phone of phones) {
        assert.equal(await phone.confirm(replies[1 - phone.slot].packet), false);
        let valid = false;
        await phone.confirm(replies[phone.slot].packet, () => { valid = true; });
        assert.ok(valid, "Telefonul a validat răspunsul de pe legătura curentă");
        assert.notEqual(phone.state.received, null);
      }
    }
    await server.stop();
    await exchange(1); // BLE continuă fără serviciul de afișare
    assert.deepEqual(phones.map(p => p.state.taken), [null, null]);
    assert.deepEqual(await page.status(1, 1), [true, true, 2, 0, ""]);
    await server.start();
    await server.visible(2, 0, true);
    await page.emit({ generation: 2, state: "Reîncerc conectarea" });
    await page.read(`[...document.querySelectorAll('article.case button')]
      .find(b => b.textContent.includes('cazul ${name}')).click()`);
    assert.deepEqual(await page.actions(), []);
    assert.deepEqual(phones.map(p => p.state.taken), [null, null]);
    await server.visible(2, 1, false);
    const saved = await page.read("localStorage.getItem('voost.network.1')");
    assert.ok(saved);
    await page.close();

    await server.stop();
    await open(server.url, "offline");
    await server.start();
    page = await open(server.url);
    assert.ok(await page.read("localStorage.getItem('voost.network.1')") === saved, "Runda inițială");
    assert.deepEqual(await page.status(1), [true, true, 2, 1, ""]);
    await page.status(1);
    assert.deepEqual(await page.actions(), ["start"]);
    await page.emit({ generation: 3, state: "Conectat" });
    await page.emit({ generation: 1, state: "Oprit" });
    await page.emit({ generation: 1, slot: chosen, packet: phones[chosen].outgoing() });
    assert.deepEqual(await page.actions(), ["start"]);
    await exchange(3);
    assert.deepEqual(phones.map(p => p.state.taken !== null), [chosen === 0, chosen === 1]);
    assert.ok(await page.read("localStorage.getItem('voost.network.1')") === saved, "Fără caz duplicat");
    await server.visible(2, 1, true);
  });
}
