import {inChrome,root} from "./chrome.mjs";
import {access,readFile} from "node:fs/promises";
import assert from "node:assert/strict";

const variants = JSON.parse(await readFile(new URL("variants.json",root),"utf8"));
const screens = [[320,568],[360,740],[390,844],[430,932],[1280,800]];
const only = process.argv[2];
assert.deepEqual(variants.map(v=>v.id),["orbita","atlas","bilet","ecou"]);
assert.ok(!only || variants.some(v=>v.id===only));

async function verifyFiles(variant) {
  const {path,preview,id} = variant;
  assert.equal(path,id+"/index.html");
  assert.equal(preview,"previews/"+id+".png");
  await access(new URL(path,root));
  await access(new URL(id+"/README.md",root));
  const png = await readFile(new URL(preview,root));
  assert.equal(png.toString("hex",0,8),"89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16),390);
  assert.equal(png.readUInt32BE(20),844);
  assert.ok(png.length<350000);
  for (let offset=8;offset<png.length;offset+=12+png.readUInt32BE(offset)) {
    assert.ok(!["eXIf","iTXt","tEXt","zTXt"].includes(png.toString("ascii",offset+4,offset+8)),preview);
  }
  console.log(id,png.length+" B");
}

async function prototype(browser,variant) {
  const {open,evaluate,screenshot,state,action,click,until,point,mouse} = browser;
  const {path,id} = variant;
  const send = async () => {
    if (id==="orbita") await click("#alternative");
    await action("send");
  };
  for (const [width,height] of screens) {
    await open(path,width,height);
    const check = async phase => {
      await state(phase);
      const text = (await evaluate("document.body.innerText")).toLocaleLowerCase("ro");
      assert.match(text,/exercițiu/);
      assert.match(text,/simul/);
      if (phase==="ready") {
        assert.match(text,/voost rescue mesh/);
        assert.match(text,/scena lunei/);
        assert.match(text,/18\s*m/);
        assert.match(text,/12\s*s/);
      }
      if ([320,390,1280].includes(width)) {
        await evaluate("Promise.allSettled(document.getAnimations().filter(a=>Number.isFinite(a.effect.getComputedTiming().endTime)).map(a=>a.finished)).then(()=>true)");
        await screenshot("build/"+id+"-"+width+"-"+phase+".png");
      }
    };
    await check("ready");
    await send();
    await check("waiting");
    // Check an immediate second tap at the same coordinates before moving to the operator.
    const receipt = await point('[data-action="receive"]');
    for (let i=0;i<2;i++) {
      await mouse("mousePressed",receipt);
      await mouse("mouseReleased",receipt);
    }
    await check("received");
    await action("take");
    await check("taken");
    await action("reset");
    await state("ready");
    await send();
    await action("expire");
    await check("unconfirmed");
    await action("retry");
    await state("waiting");
    await action("reset");
    await state("ready");
    await until("document.fonts.status==='loaded'");
    console.log(id,width+"×"+height,"· primire, preluare, expirare, reîncercare, reset OK");
  }
}

async function gallery(browser) {
  const {open,click,evaluate,call,until,screenshot,resize} = browser;
  await open("index.html",1280,800);
  const links = await evaluate(`[...document.querySelectorAll(".cards a")].map(card => ({
    id:card.id,title:card.querySelector("h2").textContent,description:card.querySelector("p").textContent,
    path:card.getAttribute("href"),preview:card.querySelector("img").getAttribute("src")
  }))`);
  assert.deepEqual(links,variants);
  assert.ok(await evaluate("[...document.images].every(i => i.complete && i.naturalWidth===390 && i.naturalHeight===844)"));
  for (const [w,h] of screens) {
    await resize(w,h);
    assert.ok(await evaluate("document.documentElement.scrollWidth===innerWidth"));
    await screenshot("build/galerie-"+w+".png");
  }
  await click("#compare");
  await until("!document.querySelector('#comparison').hidden");
  async function frames(left,right) {
    const expected = [left,right].map(id => new URL(id+"/index.html",root).href);
    for (let attempt=0;attempt<90;attempt++) {
      const {frameTree} = await call("Page.getFrameTree");
      const urls = (frameTree.childFrames ?? []).map(f=>f.frame.url).filter(url=>url!=="about:blank");
      if (urls.length===2 && urls.every((url,i)=>url===expected[i])) return;
      await evaluate("new Promise(r=>requestAnimationFrame(()=>r(true)))");
    }
    assert.fail("Nu s-au încărcat ambele prototipuri " + [left,right]);
  }
  await frames("orbita","atlas");
  await screenshot("build/comparatie-1280.png");
  await resize(320,568);
  await click('[aria-controls="second"]');
  await until("document.querySelector('#second').classList.contains('active')");
  for (const variant of variants) {
    await evaluate(`(() => {
      const select = document.querySelector('#second select');
      select.value = '${variant.id}';
      select.dispatchEvent(new Event('change'));
    })()`);
    await frames("orbita",variant.id);
    assert.equal(await evaluate("document.querySelector('#second a').href"),new URL(variant.path,root).href);
    assert.ok(await evaluate("document.documentElement.scrollWidth===innerWidth"));
  }
  await resize(390,844);
  await screenshot("build/comparatie-390.png");
  await click('[aria-controls="first"]');
  await click(".back");
  await until("!document.querySelector('#gallery').hidden");
  await click("#compare");
  await frames("orbita","ecou");
  await click(".back");
  await click("#orbita");
  await until("location.pathname.endsWith('/orbita/index.html') && document.body.dataset.state==='ready'");
  console.log("Galerie · manifest, imagini, comparație, comutare, navigare OK");
}

await inChrome(async browser => {
  for (const variant of variants) {
    if (only && variant.id!==only) continue;
    await verifyFiles(variant);
    await prototype(browser,variant);
  }
  if (!only) await gallery(browser);
});
