import { spawn } from "node:child_process";
import { EventEmitter, once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

// Chrome DevTools Protocol over the child's pipes. No listening socket.
export async function openSimulator(t, viewport, startURL, initScript, packaged = false) {
  const profile = await mkdtemp(join(fileURLToPath(new URL(".", import.meta.url)), ".chrome-"));
  const chrome = spawn(process.env.CHROME || "google-chrome", [
    "--headless", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-sync", "--disable-extensions",
    "--user-data-dir=" + profile, "--remote-debugging-pipe", "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] });
  const events = new EventEmitter();
  let diagnostics = "";
  chrome.stderr.setEncoding("utf8").on("data", chunk => diagnostics = (diagnostics + chunk).slice(-2000));
  const closed = new Promise(resolve => chrome.once("close", resolve));
  t.after(async () => {
    chrome.stdio[3].end();
    const force = setTimeout(() => chrome.kill("SIGKILL"), 3000);
    await closed;
    clearTimeout(force);
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  });

  const controller = new AbortController();
  const { signal } = controller;
  chrome.on("error", err => controller.abort(err));
  chrome.stdio[3].on("error", err => controller.abort(err));
  chrome.on("close", code => controller.abort(new Error(`Chrome (${code}) ${diagnostics}`)));
  let buffer = "";
  chrome.stdio[4].setEncoding("utf8").on("data", chunk => {
    const frames = (buffer + chunk).split("\0");
    buffer = frames.pop();
    for (const frame of frames) {
      const message = JSON.parse(frame);
      events.emit(message.id ?? message.method, message);
    }
  });

  let id = 0;
  let sessionId;
  async function waitFor(event) {
    const timeout = AbortSignal.timeout(10000);
    try {
      const [message] = await once(events, event, { signal: AbortSignal.any([signal, timeout]) });
      return message;
    } catch (error) {
      throw signal.reason || new Error(`Chrome nu răspunde la ${event}. ${diagnostics}`, { cause: error });
    }
  }
  async function send(method, params = {}) {
    const reply = waitFor(++id);
    chrome.stdio[3].write(JSON.stringify({ id, sessionId, method, params }) + "\0");
    const { error, result } = await reply;
    if (error) throw new Error(`${method} — ${error.message}`);
    return result;
  }

  await once(chrome, "spawn");
  const { targetInfos } = await send("Target.getTargets");
  const { targetId } = targetInfos.find(target => target.type === "page");
  ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
  await send("Page.enable");
  if (initScript) await send("Page.addScriptToEvaluateOnNewDocument", { source: initScript });
  await send("Emulation.setDeviceMetricsOverride", { ...viewport, deviceScaleFactor: 1 });
  if (viewport.mobile) await send("Emulation.setTouchEmulationEnabled", { enabled: true });

  const index = startURL || new URL("../../web/index.html", import.meta.url).href;
  let url = index;
  if (packaged) {
    // Match MainActivity's stable WebView origin without a web server. The
    // browser can discard file: storage across a reload even in one profile.
    const origin = "https://mesh.invalid/";
    const assets = new Map();
    for (const [mime, names] of [
      ["text/html", ["index.html"]],
      ["text/css", ["style.css","orbit.css","range.css"]],
      ["application/javascript", ["app.js","mesh.js","orbit.js","range.js","trial-log.js","sos-fix.js"]]
    ]) {
      for (const name of names) assets.set(origin + name, {
        responseCode: 200, responseHeaders: [
          {name:"Content-Type",value:mime + "; charset=utf-8"},
          {name:"Cache-Control",value:"no-store"}
        ],
        body: (await readFile(new URL(name, index))).toString("base64")
      });
    }
    events.on("Fetch.requestPaused", ({params: {requestId, request}}) => {
      const response = assets.get(request.url);
      send("Fetch.fulfillRequest", {requestId, ...(response || {responseCode: 404})})
        .catch(error => controller.abort(error));
    });
    await send("Fetch.enable", {patterns: [{urlPattern:"*"}]});
    url = origin + "index.html";
  }
  async function load(method, params) {
    await Promise.all([waitFor("Page.loadEventFired"), send(method, params)]);
  }
  await load("Page.navigate", { url });

  async function evaluate(fn, ...args) {
    const expression = `(${fn})(...${JSON.stringify(args)})`;
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression, returnByValue: true, awaitPromise: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  }

  async function center(selector) {
    return evaluate(selector => {
      const control = document.querySelector(selector);
      if (!control || control.disabled) throw new Error("Control indisponibil " + selector);
      control.scrollIntoView({ block: "center", behavior: "instant" });
      const rect = control.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      if (!control.contains(document.elementFromPoint(x, y))) throw new Error("Control acoperit " + selector);
      return { x, y };
    }, selector);
  }
  async function touch(type, point) {
    await send("Input.dispatchTouchEvent", { type, touchPoints: point ? [point] : [] });
  }

  async function click(selector) {
    const point = await center(selector);
    if (viewport.mobile) {
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      for (const type of ["mousePressed", "mouseReleased"]) {
        await send("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount: 1 });
      }
    }
  }

  async function enter(selector) {
    await evaluate(selector => {
      const control = document.querySelector(selector);
      control?.focus();
      if (!control || document.activeElement !== control) throw new Error("Control inaccesibil " + selector);
    }, selector);
    for (const type of ["keyDown", "keyUp"]) {
      await send("Input.dispatchKeyEvent", {
        type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: type === "keyDown" ? "\r" : "",
      });
    }
  }

  async function reset(accept) {
    const dialog = waitFor("Page.javascriptDialogOpening").then(({ params }) => {
      if (params.type !== "confirm") throw new Error("Dialog de resetare neașteptat");
      return send("Page.handleJavaScriptDialog", { accept });
    });
    await Promise.all([dialog, click("#reset")]);
  }

  async function capture() {
    return Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64");
  }

  return { evaluate, click, enter, center, touch, reset, capture, reload: () => load("Page.reload") };
}
