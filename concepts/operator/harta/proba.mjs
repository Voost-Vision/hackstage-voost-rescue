// node --test proba.mjs
// Chrome local, profil temporar și două conducte anonime. Fără server sau port.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

async function browser(t) {
  const profile = await mkdtemp(join(tmpdir(), "harta-"));
  const chrome = spawn(process.env.CHROME || "google-chrome", [
    "--headless", "--no-first-run", "--no-default-browser-check", "--disable-sync",
    "--disable-background-networking", "--disable-default-apps", "--remote-debugging-pipe",
    `--user-data-dir=${profile}`, "about:blank"
  ], { stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"] });
  t.after(async () => {
    if (chrome.pid && chrome.exitCode === null && chrome.signalCode === null) {
      const closed = once(chrome, "close");
      chrome.kill();
      await closed;
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  });
  await once(chrome, "spawn");
  let serial = 0;
  let received = "";
  const pending = new Map();
  const issues = [];
  chrome.stdio[4].setEncoding("utf8").on("data", chunk => {
    const packets = (received + chunk).split("\0");
    received = packets.pop();
    for (const packet of packets) {
      const { id, result, error, method, params } = JSON.parse(packet);
      if (id) {
        pending.get(id)(result, error);
        pending.delete(id);
      }
      if (method === "Runtime.exceptionThrown") issues.push(params.exceptionDetails);
      if (method === "Network.requestWillBeSent" && !/^(data:|file:)/.test(params.request.url)) {
        issues.push("Resursă externă " + params.request.url);
      }
    }
  });
  chrome.once("exit", () => {
    for (const reply of pending.values()) reply(null, { message: "Chrome s-a închis" });
  });

  let sessionId;
  function call(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++serial;
      pending.set(id, (result, error) => error ? reject(new Error(error.message)) : resolve(result));
      chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });
  }
  const { targetId } = await call("Target.createTarget", { url: "about:blank" });
  ({ sessionId } = await call("Target.attachToTarget", { targetId, flatten: true }));
  await call("Page.enable");
  await call("Runtime.enable");
  await call("Network.enable");
  await call("Network.emulateNetworkConditions", {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0
  });
  async function evaluate(expression) {
    const { result, exceptionDetails } = await call("Runtime.evaluate", {
      expression, returnByValue: true, awaitPromise: true
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
    return result.value;
  }
  return { call, evaluate, issues };
}

const url = new URL("index.html", import.meta.url).href;
const frames = "new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))";
const screens = [[1440, 900], [1280, 720], [1024, 768], [768, 1024]];

test("Podul Iris, două alerte de exercițiu", { timeout: 120000 }, async t => {
  const { call, evaluate, issues } = await browser(t);
  await call("Page.navigate", { url });
  for (let i = 0; i < 100; i++) {
    if (await evaluate(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`)) break;
    await evaluate(frames);
  }

  for (const [width, height] of screens) {
    const touch = width <= 1024;
    await t.test(`${width} × ${height} · ${touch ? "atingere" : "clic"}`, async () => {
      await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: touch });
      await call("Emulation.setTouchEmulationEnabled", { enabled: touch });
      await evaluate(frames);

      async function press(selector) {
        const { x, y, free } = await evaluate(`(() => {
          const el = document.querySelector('${selector}');
          const b = el.getBoundingClientRect();
          const x = b.left + b.width / 2, y = b.top + b.height / 2;
          return { x, y, free: el.contains(document.elementFromPoint(x,y)) && !el.disabled };
        })()`);
        assert.equal(free, true, `Control inaccesibil ${selector}`);
        if (touch) {
          await call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
          await call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        } else {
          for (const type of ["mousePressed", "mouseReleased"]) {
            await call("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
          }
        }
      }

      async function verify(taken = "", delivered = "", connected = true) {
        const result = await evaluate(`(() => {
          const all = selector => [...document.querySelectorAll(selector)];
          return {
            ids: all("[data-alert]").map(el => el.dataset.alert),
            taken: all('[data-alert][data-state="preluata"]').map(el => el.dataset.alert).join(""),
            pins: all('.pin[data-state="preluata"]').map(el => el.dataset.id).join(""),
            phones: all("[data-phone]").map(el => el.dataset.phone + " " + el.innerText.replace(/\\s+/g," ").trim()),
            connected: document.querySelector(".relay").dataset.connected === "true",
            count: document.querySelector("#count").textContent,
            labels: all(".exercise span").map(el => el.innerText),
            outstanding: all('.taken[data-pending="true"]:not([hidden])').length,
            buttons: all(".take:not([hidden])").map(el => el.dataset.take)
          };
        })()`);
        assert.deepEqual(result, {
          ids: ["A", "B"], taken, pins: taken,
          phones: ["A", "B"].map(id => id + " Telefon " + id +
            (delivered.includes(id) ? " Preluată de operator" : " Primită la dispecerat")),
          connected, count: "2", labels: ["EXERCIȚIU", "SIMULARE"],
          outstanding: taken.length - delivered.length,
          buttons: ["A", "B"].filter(id => !taken.includes(id))
        });
      }

      await verify();
      const bounds = await evaluate(`(() => {
        const box = selector => document.querySelector(selector).getBoundingClientRect();
        const marks = [...document.querySelectorAll("#places button")].map(el => el.getBoundingClientRect());
        const visible = [".exercise", ".relay", "#phones [data-phone=A] span", "#phones [data-phone=B] span", "#cases"]
          .every(selector => box(selector).bottom <= innerHeight && box(selector).top >= 0);
        const inside = marks.every(r => r.bottom < box(".relay").top && r.top > box(".map-head").bottom
          && r.left > 0 && r.right < box("#map").right);
        return { visible, inside, distinct: box("[data-id=A]").right < box("[data-id=B]").left,
          overflow: document.documentElement.scrollWidth > innerWidth };
      })()`);
      assert.deepEqual(bounds, { visible: true, inside: true, distinct: true, overflow: false });

      const overview = await evaluate('document.querySelector("#island").getAttribute("viewBox")');
      await press("#plus");
      assert.notEqual(await evaluate('document.querySelector("#island").getAttribute("viewBox")'), overview);
      await press("#minus");
      await press("#places .bridge");
      await press("#center");
      assert.equal(await evaluate('document.querySelector("#island").getAttribute("viewBox")'), overview);

      for (const id of ["A", "B"]) {
        await press(`[data-id=${id}]`);
        assert.equal(await evaluate('document.querySelector("article.selected").dataset.alert'), id);
        await verify();
        await press(`[data-alert=${id}] .locate`);
        await press("#relay");
        await verify("", "", false);
        await press(`[data-take=${id}]`);
        await verify(id, "", false);
        await press("#relay");
        await verify(id, id);
        assert.match(await evaluate('document.querySelector("#transmission").innerText'), /2 alerte retransmise/);
        await press("#relay");
        await verify(id, id, false);
        await press("#relay");
        await verify(id, id);
        await press("#reset");
        await verify();
        await press(`[data-take=${id}]`);
        await verify(id, id);
        await press("#reset");
      }

      // Confirmarea deja primită nu se pierde când a doua așteaptă.
      await press("[data-take=A]");
      await press("#relay");
      await press("[data-take=B]");
      await verify("AB", "A", false);
      await press("#relay");
      await verify("AB", "AB");
      await press("#reset");

      // Două confirmări în așteptare, abandonate prin resetare.
      await press("#relay");
      await press("[data-take=B]");
      await press("[data-take=A]");
      await verify("AB", "", false);
      await press("#reset");
      await press("#relay");
      await press("#relay");
      await verify();
      assert.deepEqual(issues, []);
    });
  }
});
