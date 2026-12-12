"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");

async function probe(run) {
  process.chdir(__dirname);
  const temp = fs.mkdtempSync(path.join(__dirname, ".data-"));
  const child = spawn(process.env.CHROME || "google-chrome", [
    "--headless", "--no-first-run", "--no-default-browser-check", "--disable-extensions",
    "--disable-background-networking", "--disable-component-update", "--disable-sync",
    "--disable-dev-shm-usage", "--disable-gpu", "--disable-crash-reporter", "--mute-audio",
    "--host-resolver-rules=MAP * ~NOTFOUND", "--user-data-dir=" + temp, "--remote-debugging-pipe", "about:blank"
  ], { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"], env: { ...process.env, TMPDIR: "/proc/" + process.pid + "/cwd/" + path.basename(temp) } });
  let seq = 0, sessionId, incoming = "", errors = "", stopped = false;
  const waiting = new Map(), problems = [];
  for (const pipe of child.stdio.slice(3)) pipe.on("error", err => { errors += err.message; });
  child.stderr.on("data", data => { errors = (errors + data).slice(-2000); });
  const closed = once(child, "close").catch(e => { errors += e.message; }).then(() => {
    stopped = true;
    for (const { reject } of waiting.values()) reject(new Error("Chrome s-a oprit. " + errors));
  });
  const timer = setTimeout(() => child.kill("SIGKILL"), 35000);
  child.stdio[4].setEncoding("utf8").on("data", data => {
    incoming += data;
    let end;
    while ((end=incoming.indexOf("\0")) !== -1) {
      const msg = JSON.parse(incoming.slice(0,end));
      incoming = incoming.slice(end+1);
      const handler = waiting.get(msg.id);
      if (handler) {
        waiting.delete(msg.id);
        if (msg.error) handler.reject(new Error(JSON.stringify(msg.error)));
        else handler.resolve(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        problems.push(msg.params.exceptionDetails.exception?.description);
      } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
        problems.push(msg.params.args[0].description);
      } else if (msg.method === "Network.requestWillBeSent" && !/^(data:|file:)/.test(msg.params.request.url)) {
        problems.push(msg.params.request.url);
      }
    }
  });
  const send = (method,params={}) => new Promise((resolve,reject) => {
    if (stopped) return reject(new Error(errors));
    const id = ++seq;
    waiting.set(id, {resolve,reject});
    child.stdio[3].write(JSON.stringify({id,method,params,sessionId}) + "\0");
  });
  async function evaluate(expression) {
    const {result,exceptionDetails} = await send("Runtime.evaluate", {expression, awaitPromise:true, returnByValue:true});
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || expression);
    return result.value;
  }
  async function until(expression) {
    for(let i=0;i<80;i++) {
      if (await evaluate(expression)) return;
      if (problems.length) break;
      await delay(25);
    }
    throw new Error("Condiție neîndeplinită · " + expression + " · " + problems.join(" "));
  }
  const resize = async (width,height) => {
    await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
    await evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(()=>r(true))))");
  };
  const capture = async file => {
    const { data } = await send("Page.captureScreenshot", {format:"png"});
    fs.writeFileSync(path.join(__dirname,file),Buffer.from(data,"base64"));
  };
  try {
    const {targetInfos} = await send("Target.getTargets");
    const page = targetInfos.find(t => t.type === "page");
    sessionId = (await send("Target.attachToTarget",{targetId:page.targetId,flatten:true})).sessionId;
    await send("Runtime.enable");
    await send("Network.enable");
    await send("Network.emulateNetworkConditions", {offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    await resize(1536,960);
    await send("Page.navigate",{url:pathToFileURL(path.join(__dirname,"index.html")).href});
    await until("document.querySelector('main')?.hidden === false && document.querySelector('.pin') !== null");
    assert.equal(await evaluate("navigator.onLine"),false);
    await run({evaluate,send,until,resize,capture});
    assert.deepEqual(problems,[]);
    console.log("OK · fișier local, fără rețea, fără erori JavaScript");
  } finally {
    if (!stopped) {
      sessionId = undefined;
      await send("Browser.close").catch(() => child.kill());
    }
    await closed;
    clearTimeout(timer);
    fs.rmSync(temp,{recursive:true,force:true});
  }
}

module.exports = probe;
