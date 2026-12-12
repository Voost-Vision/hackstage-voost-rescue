// Local, isolated Chrome. The debugging pipe connects the two processes without a server.
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdir, mkdtemp, rm, writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";

export const root = new URL("../", import.meta.url);

export async function inChrome(test) {
  const build = new URL("build/", root);
  await mkdir(build, {recursive:true});
  const profile = await mkdtemp(fileURLToPath(new URL("profile-", build)));
  const chrome = spawn(process.env.CHROME || "google-chrome", [
    "--headless", "--no-first-run", "--no-default-browser-check",
    "--user-data-dir=" + profile, "--disable-background-networking", "--disable-sync",
    "--disable-gpu", "--hide-scrollbars", "--remote-debugging-pipe", "about:blank"
  ], {stdio:["ignore","ignore","inherit","pipe","pipe"]});
  const pending = new Map();
  const errors = [];
  let id = 0, sessionId, buffer = "";
  chrome.stdio[4].setEncoding("utf8").on("data", data => {
    const messages = (buffer + data).split("\0");
    buffer = messages.pop();
    for (const raw of messages) {
      const event = JSON.parse(raw);
      const request = pending.get(event.id);
      if (request) {
        clearTimeout(request.timer);
        pending.delete(event.id);
        if (event.error) request.reject(new Error(event.error.message));
        else request.resolve(event.result);
      } else if (event.method === "Runtime.exceptionThrown") {
        errors.push(event.params.exceptionDetails.exception?.description ?? event.params.exceptionDetails.text);
      } else if (event.method === "Network.requestWillBeSent") {
        const {url} = event.params.request;
        if (!/^(file|data|blob|about):/.test(url)) errors.push("Cerere externă " + url);
      } else if (event.method === "Network.loadingFailed" && !event.params.canceled) {
        errors.push("Încărcare eșuată " + event.params.errorText);
      }
    }
  });
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timeout " + method)), 8000);
    pending.set(++id, {resolve,reject,timer});
    chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId}) + "\0");
  });
  async function evaluate(expression) {
    const {result,exceptionDetails} = await call("Runtime.evaluate", {expression, awaitPromise:true, returnByValue:true});
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }
  async function until(expression) {
    for (let attempt=0; attempt<100; attempt++) {
      if (await evaluate(expression)) return;
      await delay(35);
    }
    throw new Error("Condiție neîndeplinită " + expression + " " + await evaluate("document.body.innerText"));
  }
  async function resize(width, height, mobile = width < 600) {
    await call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile});
  }
  async function open(path, width=390, height=844) {
    await resize(width,height);
    const url = new URL(path, root).href;
    const nav = await call("Page.navigate",{url});
    assert.ok(!nav.errorText,nav.errorText);
    await until("location.href === " + JSON.stringify(url) + " && document.readyState === 'complete'");
    await evaluate("document.fonts.ready.then(()=>true)");
  }
  async function screenshot(path) {
    const {data} = await call("Page.captureScreenshot",{format:"png"});
    await writeFile(new URL(path, root), Buffer.from(data,"base64"));
  }
  async function point(selector) {
    const query = "document.querySelector(" + JSON.stringify(selector) + ")";
    await until(query + "?.getClientRects().length");
    return evaluate(`(() => {
      const el = ${query};
      el.scrollIntoView({block:"center",behavior:"instant"});
      const r = el.getBoundingClientRect();
      const p = {x:r.x+r.width/2, y:r.y+r.height/2};
      const found = document.elementFromPoint(p.x,p.y);
      if (!el.contains(found)) throw Error(el.outerHTML + " acoperit de " + found?.outerHTML.slice(0,120));
      return p;
    })()`);
  }
  async function mouse(type, pos) {
    await call("Input.dispatchMouseEvent",{type,...pos,button:"left",clickCount:1});
  }
  async function click(selector) {
    const pos = await point(selector);
    await mouse("mousePressed",pos);
    await mouse("mouseReleased",pos);
  }
  async function action(name) {
    await click('[data-action="' + name + '"]');
  }
  async function state(name) {
    await until("document.body.dataset.state === " + JSON.stringify(name));
    const sizes = await evaluate("[innerWidth,document.documentElement.scrollWidth]");
    assert.equal(sizes[0],sizes[1],name + " depășește lățimea ferestrei");
  }
  try {
    const {targetInfos} = await call("Target.getTargets");
    const {targetId} = targetInfos.find(item => item.type === "page");
    ({sessionId} = await call("Target.attachToTarget",{targetId,flatten:true}));
    for (const domain of ["Page","Runtime","Network"]) await call(domain+".enable");
    await call("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    console.log((await call("Browser.getVersion")).product, "offline · file://");
    await test({open,resize,screenshot,click,action,state,evaluate,call,point,mouse,until});
    assert.deepEqual(errors,[]);
  } finally {
    const exit = once(chrome,"exit");
    if (chrome.exitCode === null) {
      chrome.kill();
      await exit;
    }
    await rm(profile,{recursive:true,force:true,maxRetries:4});
  }
}
