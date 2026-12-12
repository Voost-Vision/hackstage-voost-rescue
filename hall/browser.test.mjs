import test from "node:test";
import assert from "node:assert/strict";
import { openSimulator } from "../tests/ui/chrome.mjs";

const url = new URL("index.html", import.meta.url).href;
for (const width of [320,390,1366]) {
  const mobile = width < 600;
  test(`Plan deschis local, ${width} px, ${mobile?"atingere":"mouse"}`, async t => {
    const { click, evaluate, reset, reload, capture } = await openSimulator(t, {
      width, mobile, height: mobile ? 760 : 860,
    }, url);
    const value = selector => evaluate(s => document.querySelector(s).value, selector);
    const read = selector => evaluate(s => document.querySelector(s).innerText, selector);
    const change = (selector, value) => evaluate((s, v) => {
      const field = document.querySelector(s);
      field.value = v;
      field.dispatchEvent(new Event("input", {bubbles:true}));
    }, selector, value);
    async function checkLayout() {
      const issues = await evaluate(() => {
        const bad = [];
        if (document.documentElement.scrollWidth > innerWidth) bad.push("pagină prea lată");
        for (const e of document.querySelectorAll("button,input,.stat,select,.entry,.legend,#map,header")) {
          if (!e.checkVisibility()) continue;
          const box = e.getBoundingClientRect();
          if (box.left < -1 || box.right > innerWidth + 1) bad.push(e.id || e.outerHTML);
          if (e.matches("button,.stat,.legend") && e.scrollWidth > e.clientWidth+1) bad.push(e.innerText);
        }
        const rect = document.querySelector("#inside rect");
        if (Math.abs(rect.width.baseVal.value / rect.height.baseVal.value -
          document.querySelector("#length").value / document.querySelector("#width").value) > .0001) bad.push("scară");
        if (document.querySelector("#map").innerHTML.includes("NaN")) bad.push("desen invalid");
        return bad;
      });
      assert.deepEqual(issues, []);
    }
    assert.equal(await read("#need"), "8");
    assert.equal(await read("#gap"), "80 m");
    assert.equal(await read("#source"), "Ipoteză");
    assert.equal(await evaluate(() => document.getElementById("rows").childElementCount), 0);
    assert.ok((await capture()).length > 10000);
    await checkLayout();
    await click("#fill");
    assert.equal(await read("#gap"), "0 m");
    await click("#failure");
    assert.equal(await read("#live"), "7");
    assert.equal(await read("#gap"), "40 m");
    await change("#cutIndex",1);
    assert.match(await read("#phoneText"),/afara/);
    await click("#failure");
    await click('[data-move="tablet"]');
    await change("#posY",72);
    assert.equal(await read("#gap"),"8 m");
    await click("#realign");
    assert.equal(await read("#gap"),"0 m");
    await click('[data-move="phone"]');
    await click("#map");
    assert.ok(Math.abs(+await value("#posX")-160)<2);
    await click('[data-scope="floor"]');
    assert.equal(await read("#need"),"50");
    await click("#fill");
    assert.equal(await read("#gap"),"0 m²");
    await click("#failure");
    assert.match(await read("#gap"),/≈/);
    await checkLayout();
    await click("#modeA");
    assert.equal(await read("#need"),"1");
    assert.equal(await read("#live"),"1");
    await click('[data-move="desk"]');
    await change("#posX",0);
    assert.equal(await read("#need"),"1");
    await click("#minus");
    await click("#plus");
    await click("#failure");
    assert.equal(await read("#live"),"0");
    await click("#modeC");
    assert.match(await read("#scopeInfo"),/teoretic/);
    assert.equal(await value("#radius"),"15");
    await change("#radius",20);
    await change("#margin",0);
    await click("#fill");
    assert.match(await read("#phoneText"),/continuu/);
    await click("#failure");
    assert.match(await read("#phoneText"),/întrerupt/);
    await checkLayout();
    await click("#modeB");
    assert.equal(await value("#radius"),"25");
    await change("#stock",0);
    assert.equal(await read("#live"),"0");
    await change("#posX",19);
    assert.match(await evaluate(()=>document.getElementById("map").getAttribute("aria-label")),/Telefon la 19 m/);
    await change("#length",-1);
    assert.equal(await evaluate(()=>document.querySelector("#result").hidden), true);
    await change("#length",1000);
    await change("#width",1000);
    await change("#radius",1);
    await change("#margin",75);
    await click("#fill");
    assert.match(await read("#dense"),/Grilă densă/);
    await click("#failure");
    assert.equal(await read("#gap"),"1");
    await checkLayout();
    await click("#openSheet");
    await click("#add");
    for (const [name,n] of [["distance",13.5],["success",3],["expired",1],["stopped",1]]) {
      await change('[name="'+name+'"]',n);
    }
    assert.equal(await value('[name="time"]'), "10");
    assert.match(await read("#rows .info"),/3\/4 confirmate \(75%\)/);
    assert.equal(await evaluate(()=>document.querySelector(".apply").disabled),true);
    await change('[name="expired"]',0);
    assert.equal(await evaluate(()=>document.querySelector(".apply").disabled),true);
    await change('[name="success"]',0);
    assert.match(await read("#rows .info"),/indisponibil/);
    await change('[name="stopped"]',0);
    await change('[name="success"]',5);
    await checkLayout();
    await click(".apply");
    assert.equal(await value("#radius"),"13.5");
    assert.equal(await read("#source"),"Din fișă");
    await click("#openSheet");
    await click("#add");
    await change(".entry:last-child select", "pair");
    assert.equal(await value('.entry:last-child [name="distance"]'), "");
    for (const [name,n] of [["distance",7],["time",9],["success",10],["expired",0],["stopped",0]]) {
      await change('.entry:last-child [name="'+name+'"]',n);
    }
    await click(".entry:last-child .apply");
    assert.equal(await value("#radius"),"7");
    assert.match(await read("#scopeInfo"),/teoretic/);
    await click("#modeA");
    assert.equal(await value("#radius"),"13.5");
    await reset(true);
    assert.equal(await read("#need"),"8");
    const printed = await evaluate(() => {
      window.dispatchEvent(new Event("beforeprint"));
      const text = document.getElementById("printSheet").textContent;
      const meta = document.getElementById("printData").textContent;
      window.dispatchEvent(new Event("afterprint"));
      return {text,meta};
    });
    assert.match(printed.text,/13,5/);
    assert.match(printed.meta,/ipoteză/);
    await reload();
    assert.equal(await evaluate(()=>document.getElementById("rows").childElementCount),0);
    assert.equal(await evaluate(()=>performance.getEntriesByType("resource")
      .filter(e=>e.name.startsWith("http")).length),0);
  });
}
