// Exercițiu local. Node.js, Chrome cu profil temporar și două pipe-uri private.
import {spawn} from "node:child_process";
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {once} from "node:events";
import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
mkdirSync("build", {recursive:true});
const profile = mkdtempSync(fileURLToPath(new URL("./build/profil-", import.meta.url)));
const chrome = spawn(process.env.CHROME || "google-chrome", [
  "--headless", "--no-first-run", "--disable-extensions", "--disable-background-networking",
  "--disable-sync", "--disable-component-update", "--host-resolver-rules=MAP * ~NOTFOUND",
  "--user-data-dir=" + profile, "--remote-debugging-pipe", "about:blank"
], {stdio:["ignore","ignore","inherit","pipe","pipe"]});
const exit = once(chrome,"exit");
let seq = 0, page, remaining = "";
const pending = new Map(), errors = [];
chrome.stdio[4].setEncoding("utf8").on("data", bytes => {
  const packets = (remaining + bytes).split("\0");
  remaining = packets.pop();
  for (const packet of packets) {
    const {id, result, error, method, params} = JSON.parse(packet);
    if (method === "Runtime.exceptionThrown") errors.push(params.exceptionDetails.text);
    if (method === "Network.requestWillBeSent" && !params.request.url.startsWith("file:")) errors.push(params.request.url);
    if (method === "Log.entryAdded" && params.entry.level === "error") errors.push(params.entry.text);
    if (!pending.has(id)) continue;
    const {resolve,reject,timeout} = pending.get(id);
    clearTimeout(timeout);
    pending.delete(id);
    if (error) reject(new Error(error.message));
    else resolve(result);
  }
});
function send(method, params = {}, sessionId = page) {
  return new Promise((resolve,reject) => {
    const id = ++seq;
    const timeout = setTimeout(() => reject(new Error(method + " fără răspuns")), 12000);
    pending.set(id, {resolve,reject,timeout});
    chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId}) + "\0");
  });
}
async function run(expression) {
  const {result,exceptionDetails} = await send("Runtime.evaluate", {expression, returnByValue:true, awaitPromise:true, userGesture:true});
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
}
async function until(expression) {
  for (let i=0; i<100; i++) {
    if (await run(expression)) return;
    await delay(50);
  }
  throw new Error("Condiție neîndeplinită " + expression);
}
async function open(path) {
  const url = new URL(path, import.meta.url).href;
  await send("Page.navigate", {url});
  await until(`location.href === ${JSON.stringify(url)} && document.readyState === "complete"`);
  await run("document.fonts.ready.then(() => true)");
}
async function size(width,height) {
  await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
}
async function key(key) {
  for (const type of ["keyDown","keyUp"]) await send("Input.dispatchKeyEvent",{type,key});
}
const content = () => run("document.querySelector('main').innerText");
const click = selector => run(`document.querySelector(${JSON.stringify(selector)}).click()`);
async function capture(file,format="png") {
  await run("Promise.all(Array.from(document.images, i => i.decode())).then(() => true)");
  const {data} = await send("Page.captureScreenshot", {format, ...(format === "jpeg" ? {quality:94} : {})});
  writeFileSync(file,Buffer.from(data,"base64"));
}
async function pdf(file) {
  const {data} = await send("Page.printToPDF", {preferCSSPageSize:true,printBackground:true,
    paperWidth:210/25.4,paperHeight:297/25.4,marginLeft:0,marginRight:0,marginTop:0,marginBottom:0});
  writeFileSync(file,Buffer.from(data,"base64"));
}

async function simulator() {
  await size(1440,900);
  await open("../../web/index.html");
  await until('document.querySelector("#switch")');
  assert.match(await run('document.querySelector("#mode").innerText'),/Simulare/i);
  const state = () => run(`["#phone0 [role=status] strong","#phone1 [role=status] strong","#total"].map(sel=>document.querySelector(sel)?.textContent)`);
  await run('for(const i of [0,1]) document.getElementById("place"+i).value = "1"');
  for(const slot of [0,1]) {
    await click(`[data-send="${slot}"]`);
    await until(`document.querySelector("#phone${slot} [role=status] strong")`);
  }
  assert.deepEqual((await state()).slice(0,2),["Livrare neconfirmată","Livrare neconfirmată"]);
  await click("#switch");
  await until('document.querySelectorAll(".good[role=status]").length === 2');
  const received = "Primire confirmată";
  assert.deepEqual(await state(),[received,received,"2 cazuri · 0 preluate"]);
  await click("#switch");
  await run('Array.from(document.querySelectorAll("[data-take]")).find(b => b.textContent.endsWith(" A")).click()');
  await delay(1600);
  assert.deepEqual(await state(),[received,received,"2 cazuri · 1 preluat"]);
  await click("#switch");
  await until('document.querySelector("#phone0 [role=status] strong").innerText === "Preluare confirmată"');
  await click("#repeat");
  await click("#wrong");
  await delay(1700);
  assert.deepEqual(await state(),["Preluare confirmată",received,"2 cazuri · 1 preluat"]);
  console.log("Simulator local, pauză, apoi reconectare și copie", await state());
  await run('localStorage.removeItem("voost.simulation.1")');
  await open("index.html");
  await open("../../web/index.html");
  await until('document.querySelector("#place0")');
  await run('for(const i of [0,1]) document.getElementById("place"+i).value = "1"');
  await click('[data-send="0"]');
  await until('document.querySelector("#phone0 [role=status] strong")');
  assert.equal((await state())[0],"Livrare neconfirmată");
  await click("#switch");
  await until('document.querySelector("#phone0 .good[role=status]")');
  assert.deepEqual(await state(),[received,null,"1 caz · 0 preluate"]);
  await click("#switch");
  await click('[data-take="0"]');
  await click('[data-send="1"]');
  await until('document.querySelector("#phone1 [role=status] strong")');
  await delay(1600);
  assert.deepEqual(await state(),[received,"Livrare neconfirmată","1 caz · 1 preluat"]);
  await click("#switch");
  await until('document.querySelector("#phone0 [role=status] strong").innerText === "Preluare confirmată" && document.querySelector("#phone1 .good[role=status]")');
  await delay(1700);
  assert.deepEqual(await state(),["Preluare confirmată",received,"2 cazuri · 1 preluat"]);
  console.log("Simulator local, B trimite în pauză, apoi reconectare", await state());
}

async function presentation() {
  await size(1440,810);
  await open("index.html");
  const layout = [];
  const checks = [[1440,810],[1920,1080],[1366,768],[1280,720],[1280,1024],[1024,768],[800,600],[640,360],[390,844],[320,568],[844,390]];
  for (const [width,height] of checks) {
    await size(width,height);
    for(const choice of ["1","2","3"]) {
      await key(choice);
      for(let step=0;step<6;step++) {
        const name = `${width}x${height}.${choice}.${step}`;
        const info = await run(`(() => {
          const doc = document.documentElement;
          const box = s => document.querySelector(s).getBoundingClientRect();
          const title = document.querySelector("h1");
          return [
            doc.scrollWidth - innerWidth,doc.scrollHeight - innerHeight,
            Math.round(box("h1").height / parseFloat(getComputedStyle(title).lineHeight)),
            box("h1 em").right > box(".art").left + 1 && innerWidth > 620 && innerWidth/innerHeight > .9,
            document.querySelector(".mark").innerText.toLowerCase().replace(/\\s+/g," "),
            document.getElementById("counter").textContent,
            Array.from(document.querySelectorAll(".role"), e => e.innerText.replace(/\\s+/g," "))
          ];
        })()`);
        if (info[0] > 1 || (width>=640 && width/height>.9 && info[1]>1) || info[2]!==2 || info[3]) layout.push([name,...info.slice(0,4)]);
        assert.match(info[4],/exercițiu\s*simulare/);
        assert.equal(info[5],`${step+1} / 6`);
        if([2,4,5].includes(step)) {
          const first = choice==="1" && step!==5;
          const b = first ? (step===2 ? "B Încă nu a trimis" : "B Livrare neconfirmată") : "B Primire confirmată";
          assert.deepEqual(info[6],[step===5 ? "A Preluare confirmată" : "A Primire confirmată",b]);
          const count = first ? "1 caz" : "2 cazuri";
          assert.ok((await content()).includes(count + (step===2 ? " · 0 preluate" : " · 1 preluat · A")));
        }
        if ([1440,390].includes(width) && (choice==="1" || [0,2,3,4].includes(step))) await capture(`build/${name}.png`);
        await key("ArrowRight");
      }
      assert.equal(await run("counter.textContent"),"6 / 6");
    }
  }
  await size(1440,810);
  await key("r");
  await key("PageDown");
  await key(" ");
  await key("ArrowRight");
  await key("PageUp");
  assert.equal(await run("counter.textContent"),"3 / 6");
  await key("l");
  await key("ArrowRight");
  assert.match(await content(),/FĂRĂ RĂSPUNS NOU/i);
  assert.doesNotMatch(await content(),/Preluare confirmată/);
  await key("l");
  assert.equal(await run("counter.textContent"),"3 / 6");
  await key("n");
  assert.ok(await run("document.querySelector('dialog').open"));
  await key("ArrowRight");
  await key("n");
  assert.equal(await run("counter.textContent"),"3 / 6");
  await click("#notes");
  await click("#lack");
  assert.equal(await run("counter.textContent"),"Pauză");
  await click("#next");
  assert.equal(await run("counter.textContent"),"3 / 6");
  await key("t");
  await until("clock.innerText.includes('0:01')");
  await key("t");
  assert.equal(await run('clock.getAttribute("aria-pressed")'),"false");
  await key("t");
  await run("const base = performance.now(); performance.now = () => base + 61000;");
  await until("clock.innerText.includes('1:00')");
  assert.equal(await run("counter.textContent"),"3 / 6");
  await key("0");
  assert.ok(await run("clock.querySelector('span').hidden"));
  await key("f");
  await until("!!document.fullscreenElement");
  await capture("build/proiectie.png");
  await key("f");
  await until("!document.fullscreenElement");
  await click('[data-choice="1"]');
  await click("#next");
  assert.equal(await run("counter.textContent"),"2 / 6");
  await click("#prev");
  await run('document.querySelector("#next").focus()');
  await key(" ");
  assert.equal(await run("counter.textContent"),"2 / 6");
  // Verificăm toate titlurile și pe un sistem care folosește un font generic.
  for (const variant of ["1","2","3"]) {
    await key(variant);
    const time = await run("proposals[choice].times || standardTimes");
    const start = time.map(t=>t.split("–").map(Number));
    assert.deepEqual(start.map(t=>t[0]),[0,...start.slice(0,-1).map(t=>t[1])]);
    assert.equal(start.at(-1)[1],60);
    for(let i=0;i<6;i++) {
      const rows = await run(`(() => {
        const h = document.querySelector("h1");
        h.style.fontFamily = "Arial, sans-serif";
        return Math.round(h.offsetHeight / parseFloat(getComputedStyle(h).lineHeight));
      })()`);
      assert.equal(rows,2,"Font generic " + variant + " / " + i);
      await key("ArrowRight");
    }
  }
  console.log("Pași, tastatură, butoane, lipsă răspuns, note, cronometru și ecran complet verificate.");
  if(layout.length) console.log("Cadre pentru ajustare", layout);
  assert.equal(layout.length,0);
  console.log(checks.length*18,"cadre fără depășiri orizontale, toate proiecțiile pe lat încap vertical.");
}

async function poster() {
  await size(1920,1080);
  await open("index.html");
  await run(`document.querySelector('.tools').remove();
    document.querySelector('.pages').remove();
    document.querySelector('.steps').remove();
    document.querySelector('nav').outerHTML = '<div class="label">Trei propuneri de scenă</div>' +
      '<div class="label">Votul　 /　 Două voci　 /　 Plicul</div>'`);
  await capture("poster.png");
  await capture("poster.jpg","jpeg");
}
try {
  const {targetInfos} = await send("Target.getTargets");
  page = (await send("Target.attachToTarget",{targetId:targetInfos.find(t=>t.type==="page").targetId,flatten:true})).sessionId;
  for(const domain of ["Page","Network","Runtime","Log"]) await send(domain+".enable");
  await send("Page.bringToFront");
  await send("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
  await simulator();
  await presentation();
  if (process.argv.includes("--poster")) await poster();
  if (process.argv.includes("--print")) {
    for (const [source,output] of [["fisa.html","fisa"],["plic/plic.html","plic"],["voluntari/fisa.svg","voluntari"]]) {
      await open(source);
      await pdf("build/" + output + ".pdf");
    }
  }
  assert.deepEqual(errors,[]);
  console.log("Fără cereri externe sau erori de pagină.");
} finally {
  chrome.kill();
  await exit;
  rmSync(profile,{recursive:true,force:true});
}
