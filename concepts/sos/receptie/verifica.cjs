"use strict";

const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { mkdirSync } = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const modes = ["panorama", "detaliu", "simultan"];
const points = [
  {lat:44.434716,lon:26.096951,accuracy:19.9,ageMs:1820},
  {lat:44.434247,lon:26.099476,accuracy:25.9,ageMs:1310}
];
const viewport = {width:1440,height:860};
const errors = [];
const shots = path.join(__dirname, "build");
mkdirSync(shots,{recursive:true});
const shot = async (page, name) => {
  await page.waitForTimeout(500);
  await page.screenshot({path:path.join(shots,name+".png")});
};
const text = (page, id) => page.locator("#" + id).textContent();
const expectCase = (page, n) => page.waitForFunction(n => document.getElementById("caseName").textContent.endsWith("#" + n), n);
const waitMap = page => page.waitForFunction(() => !document.getElementById("marker").hidden &&
  document.querySelector("#streets canvas") && performance.getEntriesByType("resource").some(r => r.name.endsWith(".pbf") && r.decodedBodySize > 1000));

async function openContext(browser, base) {
  const ctx = await browser.newContext({viewport, locale:"ro-RO", reducedMotion:"reduce"});
  ctx.setDefaultTimeout(5800);
  ctx.on("page", tab => tab.on("pageerror", err => errors.push(err.stack)));
  await ctx.route("**/*",route => {
    const url = route.request().url();
    if (url.startsWith(base + "/") || url.startsWith("file:")) return route.continue();
    errors.push("Cerere externă");
    return route.abort();
  });
  return ctx;
}

async function launchStation(ctx, base) {
  const app = await ctx.newPage();
  await app.addInitScript(() => {
    window.framesOut = [];
    window.webkit = {messageHandlers:{voostRadio:{postMessage:value => {
      if (value.action === "send") window.framesOut.push(value);
    }}}};
  });
  await app.goto(base + "/mentor#bluetooth");
  await app.waitForFunction(() => window.voostRadio && window.Mesh && document.querySelector("#code1").textContent.trim().length >= 16);
  await app.evaluate(async () => {
    window.phone = [];
    window.generation = 1;
    document.getElementById("relay").click();
    await voostRadio({generation, state:"Conectat"});
    window.transmit = async slot => {
      await voostRadio({generation,slot,packet:phone[slot].outgoing()});
      const answer = framesOut.shift();
      if (!answer || answer.slot !== slot || (phone[1-slot] && await phone[1-slot].confirm(answer.packet)))
        throw Error("Răspuns livrat incorect");
      return phone[slot].confirm(answer.packet);
    };
  });
  const send = (slot,fix,legacy=false) => app.evaluate(async ({slot,fix,legacy}) => {
    const code = document.getElementById("code" + slot).textContent.replaceAll(" ","");
    const client = phone[slot] = new Mesh.Phone(code);
    const ok = legacy ? await client.send(1,slot) : await client.sendGeo(slot,fix);
    if (!ok || !(await transmit(slot))) throw Error("Lipsește primirea");
    return client.state.geo;
  },{slot,fix,legacy});
  const state = () => app.evaluate(() => phone.map(p => p.state.taken !== null ? "preluată" : p.state.received !== null ? "primită" : "fără confirmare"));
  const radio = state => app.evaluate(state => voostRadio({generation:++generation,state}),state);
  return {app,send,state,radio};
}

async function display(ctx,base,mode) {
  const ui = await ctx.newPage();
  // Marcaj pe capturile probelor cu transport simulat. Fluxul /screen rămâne cel real.
  await ui.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("sim").hidden = false;
  }));
  await ui.goto(base + "/receptie#" + mode);
  await ui.waitForSelector('body[data-radio=ok]');
  return ui;
}

async function centered(ui) {
  await ui.waitForFunction(() => {
    const element = s => document.querySelector(s).getBoundingClientRect();
    const m = element("#streets"), p = element(".dot");
    const left = getComputedStyle(document.getElementById("map")).position === "absolute" ? element("#detail").right : m.left;
    return p.width && Math.abs((left+m.right-p.left-p.right)/2) < 3 && Math.abs((m.top+m.bottom-p.top-p.bottom)/2) < 3;
  });
}

async function hmi(ui,mode) {
  await waitMap(ui);
  if (mode === "simultan") {
    await ui.waitForSelector(".other");
    await ui.locator(".other").click();
    await expectCase(ui,1);
    await ui.locator(".row").first().click();
    await expectCase(ui,2);
  } else await centered(ui);

  await shot(ui,mode);
  const coords = await text(ui,"coords");
  const diameter = () => ui.evaluate(() => parseFloat(document.querySelector("#marker").style.getPropertyValue("--size")));
  const size = await diameter();
  await ui.click("#minus");
  assert.ok(await diameter() < size * .55);
  await ui.click("#home");
  await centered(ui);
  assert.equal(await text(ui,"coords"),coords);
  for (const [width,height] of [[1280,720],[1024,680],[900,630],[390,844],[320,640]]) {
    await ui.setViewportSize({width,height});
    await ui.waitForTimeout(100);
    const metrics = await ui.evaluate(() => ({
      scroll:document.documentElement.scrollWidth,
      width:innerWidth, clipped:[...document.querySelectorAll("header, #case, #detail, .position, .facts, .title, #legend, footer")]
        .filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.id || el.className || el.tagName),
      visible:document.getElementById("take").getBoundingClientRect().bottom <= innerHeight,
      height:document.getElementById("map").clientHeight
    }));
    if (width === 390 || width === 1024) await shot(ui,mode + "-" + width);
    assert.ok(metrics.scroll <= metrics.width && !metrics.clipped.length && (metrics.visible || width < 880) && metrics.height >= 265,
      mode + " " + width + " " + JSON.stringify(metrics));
  }
  await ui.setViewportSize(viewport);
  for (const variant of [...modes,mode]) {
    await ui.click('a[href="#'+variant+'"]');
    await ui.waitForSelector('[data-mode='+variant+']');
    assert.equal(await text(ui,"coords"),coords);
  }
  await ui.click("#home");
  await centered(ui);
}

async function scenario(browser, base, mode, choice) {
  const ctx = await openContext(browser,base), operator = await openContext(browser,base);
  try {
    const {app,send,state,radio} = await launchStation(ctx,base);
    const ui = await display(operator,base,mode);
    await ui.waitForFunction(() => !document.getElementById("empty").hidden && document.getElementById("totals").textContent.startsWith("0 "));
    await send(0,points[0]);
    await expectCase(ui,1);
    await waitMap(ui);
    const original = await text(ui,"coords");
    await app.evaluate(() => {
      const row = document.querySelector("article.case");
      row.voostFix = {...row.voostFix,lat:44.45};
    });
    await ui.waitForTimeout(600);
    assert.equal(await text(ui,"coords"),original);
    const before = await ui.locator("#take").boundingBox();
    await ui.mouse.move(before.x + 45,before.y + 20);
    await ui.mouse.down();
    const fix = await send(1,points[choice === 0 ? 1 : 0]);
    await expectCase(ui,2);
    await ui.mouse.up();
    assert.equal(await text(ui,"coords"),fix.lat.toFixed(6)+", "+fix.lon.toFixed(6));
    assert.match(await text(ui,"stamp"),/^\d\d:\d\d:\d\d$/);
    assert.equal(await text(ui,"accuracy"),"±"+fix.accuracy+" m");
    assert.equal(await text(ui,"totals"),"2 cazuri · 0 preluate");
    if (choice === 0) await hmi(ui,mode);
    else assert.match(await text(ui,"flag"),/\+1$/);
    assert.deepEqual(await state(),["primită","primită"]);
    await radio("Întrerupt");
    await ui.waitForSelector('[data-radio=off]');
    await ui.locator(".row").nth(1-choice).click();
    await expectCase(ui,choice+1);
    await ui.click("#take");
    await ui.waitForSelector("#taken");
    assert.equal(await ui.locator(".row").count(),1);
    assert.equal(await text(ui,"group"),"De preluat");
    assert.equal(await text(ui,"totals"),"2 cazuri · 1 preluat");
    assert.deepEqual(await state(),["primită","primită"]);
    assert.equal(await app.evaluate(() => framesOut.length),0);
    await radio("Conectat");
    await app.evaluate(async () => { await transmit(0); await transmit(1); });
    const answer = await state();
    assert.deepEqual(answer,choice ? ["primită","preluată"] : ["preluată","primită"]);
    assert.equal(await app.locator(".case").count(),2);
    await ui.reload();
    await ui.waitForSelector(".row");
    assert.equal(await text(ui,"totals"),"2 cazuri · 1 preluat");
    assert.equal(await ui.locator(".row").count(),1);
    await ui.click("#history");
    await ui.locator(".row").click();
    await ui.waitForSelector("#taken");
    assert.equal(await text(ui,"coords"),"44.434716, 26.096951");
    await send(choice,null);
    await expectCase(ui,3);
    await ui.waitForSelector("#fallback");
    assert.equal(await text(ui,"coords"),"Coordonate indisponibile");
    assert.ok(await ui.locator(".dot").isHidden());
    assert.equal(await ui.locator(".other").count(),0);
    if (!choice) await shot(ui,mode+"-fara");
    await ui.click("#take");
    await ui.waitForSelector("#taken");
    await app.waitForFunction(() => framesOut.length === 1);
    assert.equal(await app.evaluate(async slot => {
      const answer = framesOut.shift();
      return answer.slot === slot && !await phone[1-slot].confirm(answer.packet) && await phone[slot].confirm(answer.packet);
    },choice),true);
    await send(choice,{...points[0],lat:46.5});
    await expectCase(ui,4);
    assert.equal(await text(ui,"coords"),"46.500000, 26.096951");
    assert.ok(await ui.locator(".dot").isHidden());
    await send(choice,null,true);
    await expectCase(ui,5);
    assert.equal(await text(ui,"coords"),"Coordonate indisponibile");
    assert.doesNotMatch(await ui.locator("body").innerText(),/Licurici|Halo Event/);
    assert.equal(await ui.evaluate(() => localStorage.length),0);
    if (mode === "panorama" && !choice) {
      await ui.route("**/screen",r => JSON.parse(r.request().postData()).take ? r.fulfill({status:409}) : r.continue());
      await ui.click("#take");
      await ui.waitForSelector("#warning");
      assert.match(await text(ui,"warning"),/neconfirmată/);
      assert.ok(await ui.locator("#taken").isHidden());
      await ui.unroute("**/screen");
      await app.route("**/screen",r => r.abort());
      await ui.waitForSelector('[data-online=false]');
      assert.ok(await ui.locator("#take").isDisabled());
      assert.equal(await text(ui,"totals"),"5 cazuri · 2 preluate");
      await app.unroute("**/screen");
      await ui.waitForSelector('[data-online=true]');
      assert.ok(await ui.locator("#take").isEnabled());
      await ui.route("**/atlas/coverage.js",r => r.fulfill({contentType:"text/javascript",body:"globalThis.offlineBounds = null;"}));
      await ui.reload();
      await ui.waitForSelector(".row");
      await ui.locator(".row").last().click();
      assert.equal(await text(ui,"lack"),"Atlas local indisponibil");
      assert.ok(await ui.locator("#take").isEnabled());
    }
    console.log(mode, "·", "AB"[choice], "·", answer.join(" / "), "· OK");
  } finally { await ctx.close(); await operator.close(); }
}

async function portable(browser) {
  const ctx = await openContext(browser,"file:");
  await ctx.setOffline(true);
  try {
    const ui = await ctx.newPage();
    ui.setDefaultTimeout(14000);
    const url = pathToFileURL(path.join(shots,"Voost.html")).href;
    for (const [index,mode] of modes.entries()) {
      if (index) await ui.reload();
      else await ui.goto(url);
      await ui.click('a[href="#'+mode+'"]');
      await ui.waitForSelector("#take");
      await ui.waitForSelector(".dot");
      assert.ok(await ui.locator("#sim").isVisible());
      await ui.waitForFunction(() => {
        const canvas = document.querySelector("#streets canvas");
        if (!canvas) return false;
        const pixels = canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
        const colors = new Set();
        for (let i=0;i<pixels.length;i+=2000) if (pixels[i+3]) colors.add(pixels[i]);
        return colors.size > 12;
      });
      assert.ok(await ui.locator("#tileError").isHidden());
      await ui.click("#stop");
      await ui.waitForSelector('[data-radio=off]');
      const chosen = index % 2;
      await ui.locator(".row").nth(1-chosen).click();
      await ui.click("#take");
      await ui.waitForSelector("#taken");
      assert.equal(await ui.locator(".row").count(),1);
      assert.equal(await text(ui,"count"),"1");
      for (const s of [0,1]) assert.match(await text(ui,"phone"+s),/primită/);
      await ui.click("#stop");
      await ui.waitForSelector('[data-radio=ok]');
      for (const s of [0,1]) assert.match(await text(ui,"phone"+s),s===chosen ? /preluată/ : /primită/);
      assert.equal(await text(ui,"totals"),"2 cazuri · 1 preluat");
      console.log("Fișier local ·", mode, "· fără rețea · OK");
    }
    await ui.click("#without");
    await ui.waitForSelector("#fallback");
    await expectCase(ui,2);
    assert.ok(await ui.locator(".dot").isHidden());
    assert.equal(await text(ui,"coords"),"Coordonate indisponibile");
    await ui.click("#take");
    await ui.waitForSelector("#taken");
    assert.match(await text(ui,"phone1"),/preluată/);
    await ui.click("#restart");
    await ui.waitForSelector("#take");
    assert.equal(await text(ui,"count"),"2");
  } finally { await ctx.close(); }
}

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROME || "/usr/bin/google-chrome",args:["--disable-gpu","--disable-background-networking"]});
  try {
    await portable(browser);
    for (const mode of modes) for (const choice of [0,1]) {
      const station = spawn("python3",["-B",path.join(__dirname,"porneste.py"),"--port","0",...process.argv.slice(2)],{stdio:["ignore","pipe","inherit"]});
      try {
        const [start] = await Promise.race([once(station.stdout,"data"),once(station,"exit").then(() => { throw Error("Stația s-a oprit"); })]);
        const base = start.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0];
        await scenario(browser,base,mode,choice);
      } finally { station.kill(); }
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}
main().catch(e => {console.error(e);process.exitCode = 1;});
