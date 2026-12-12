import { spawn } from "node:child_process";
import { once } from "node:events";
import { open, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";

const directory = fileURLToPath(new URL("../", import.meta.url));

// O singură filă cu profil izolat în acest director. Chrome comunică prin pipe.
export async function browser(test) {
  const profile = await mkdtemp(join(directory, ".profile-"));
  await mkdir(join(profile, "tmp"));
  const tmp = await open(join(profile, "tmp"), "r");
  const child = spawn(process.env.CHROME || "google-chrome", [
    "--headless", "--no-first-run", "--disable-background-networking", "--disable-sync",
    "--disable-extensions", "--disable-default-apps", "--disable-component-update",
    "--host-resolver-rules=MAP * ~NOTFOUND", "--disable-breakpad",
    "--user-data-dir=" + profile, "--remote-debugging-pipe", "about:blank"
  ], { env: { ...process.env, HOME: profile, TMPDIR: "/proc/" + process.pid + "/fd/" + tmp.fd,
      XDG_CACHE_HOME: profile, XDG_CONFIG_HOME: profile, XDG_DATA_HOME: process.env.XDG_DATA_HOME || join(process.env.HOME, ".local", "share") },
    stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  const closed = once(child, "close");
  const pending = new Map(), errors = [], external = [];
  let sessionId, seq = 0, rest = "";
  test.after(async () => {
    child.stdio[3].end();
    const timeout = setTimeout(() => child.kill(), 3000);
    try { await closed; } finally {
      clearTimeout(timeout);
      await tmp.close();
      await rm(profile, { recursive: true, force: true, maxRetries: 3 });
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  });
  child.stdio[4].setEncoding("utf8").on("data", chunk => {
    const messages = (rest + chunk).split("\0");
    rest = messages.pop();
    for (const raw of messages) {
      const msg = JSON.parse(raw);
      if (msg.id) pending.get(msg.id)?.(msg);
      if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails);
      if (msg.method === "Network.requestWillBeSent" &&
          !/^(file|data):/.test(msg.params.request.url)) external.push(msg.params.request.url);
    }
  });
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++seq;
      const timer = setTimeout(() => reject(new Error("Chrome fără răspuns la " + method)), 8000);
      pending.set(id, msg => {
        pending.delete(id);
        clearTimeout(timer);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      });
      child.stdio[3].write(JSON.stringify({ id, sessionId, method, params }) + "\0");
    });
  }
  async function read(expression) {
    const data = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (data.exceptionDetails) throw new Error(data.exceptionDetails.exception?.description);
    return data.result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 80; i++) {
      if (await read(expression)) return;
      await pause(40);
    }
    throw new Error("Condiție neîndeplinită " + expression + " " + JSON.stringify(errors));
  }
  async function resize(width, height) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, mobile: false, deviceScaleFactor: 1 });
    await pause(70);
  }
  async function click(css) {
    const coords = await read(`(() => {
      const b = document.querySelector(${JSON.stringify(css)});
      if (!b || b.disabled) return null;
      b.scrollIntoView({block: "nearest"});
      const r = b.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (!b.contains(document.elementFromPoint(x,y))) return null;
      return { x, y };
    })()`);
    assert.ok(coords, "Control inaccesibil " + css);
    for (const type of ["mousePressed", "mouseReleased"])
      await send("Input.dispatchMouseEvent", { ...coords, type, button: "left", clickCount: 1 });
    await pause(35);
  }
  async function capture(name) {
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    await writeFile(join(directory, name + ".png"), Buffer.from(data, "base64"));
  }
  await once(child, "spawn");
  const { targetInfos } = await send("Target.getTargets");
  const { targetId } = targetInfos.find(info => info.type === "page");
  ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.emulateNetworkConditions", { offline: true, latency: 0,
    downloadThroughput: 0, uploadThroughput: 0 });
  await resize(1440, 900);
  await send("Page.navigate", { url: new URL("../index.html", import.meta.url).href });
  await until("document.getElementById('take') && document.querySelector('#park').naturalWidth > 0");
  await pause(100);
  return { read, until, click, capture, resize };
}
