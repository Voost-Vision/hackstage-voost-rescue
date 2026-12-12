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
    await click("#fieldLink");
    await click("#add");
    const fillSeries=async data=>{
      for(const [name,n] of Object.entries(data)) await change('.entry:last-child [name="'+name+'"]',n);
    };
    const summary=()=>read('.entry:last-child [role=status]');
    const blanks=()=>evaluate(()=>[...document.querySelectorAll(".entry:last-child input,.entry:last-child select")].every(e=>e.value===""));
    assert.ok(await blanks());
    await fillSeries({relays:3,layout:"line",size:5,cut:"1",start:"ready",distance:"13,5",distanceSource:"Măsurare",
      step0:"3.5",step0Source:"Măsurare",step1:4,step1Source:"Măsurare",step2:6,step2Source:"Estimare",
      condition0:"Liber",condition1:"Printre oameni",condition2:"Mobilier",success:3,expired:1,offline:1,stopped:1,p50:125,p95:970});
    assert.match(await summary(),/3\/4 confirmate \(75%\)/);
    assert.match(await read(".interrupted"),/S1 – S2 · întrerupere/);
    assert.match(await read(".entry .route"),/13,5 m/);
    assert.match(await read(".journey"),/12 traversări/);
    await fillSeries({cut:"off1"});
    assert.deepEqual(await evaluate(()=>Array.from(document.querySelectorAll(".interrupted b"),e=>e.innerText)),
      ["S1 – S2 · întrerupere","S2 – S3 · întrerupere"]);
    await fillSeries({cut:"restart1"});
    assert.equal(await evaluate(()=>document.querySelectorAll(".interrupted").length),0);
    await fillSeries({cut:"1"});
    await checkLayout();
    await fillSeries({step0:"0.02"});
    assert.match(await read(".entry .route"),/zecimală/);
    await fillSeries({step0:"3,4"});
    assert.match(await read(".entry .route"),/Verifică totalul/);
    assert.match(await summary(),/incompletă/);
    await fillSeries({step0:"3,5",offline:2});
    assert.match(await summary(),/incluse/);
    await fillSeries({offline:1,p95:124});
    assert.match(await summary(),/cel puțin p50/);
    await fillSeries({p95:10000});
    assert.match(await summary(),/9999/);
    await fillSeries({p95:970,success:4});
    assert.match(await summary(),/numărul de probe/);
    await fillSeries({success:3});
    assert.equal(await value("#radius"),"1");
    assert.equal(await read("#source"),"Ipoteză manuală");
    await click("#add");
    assert.ok(await blanks());
    await fillSeries({relays:2,layout:"table",size:10,start:"unknown",cut:"0",condition0:"Liber",condition1:"Perete",
      success:0,expired:0,offline:0,stopped:1});
    assert.match(await summary(),/Procent indisponibil/);
    await fillSeries({expired:9,offline:7,p50:1});
    assert.match(await summary(),/Lasă timpii goi/);
    await fillSeries({p50:""});
    assert.match(await summary(),/0\/9 confirmate \(0%\)/);
    assert.equal(await evaluate(()=>document.querySelectorAll(".entry:last-child [inputmode=decimal]:enabled").length),0);
    await checkLayout();
    await click("#add");
    await fillSeries({relays:3,layout:"line",cut:"2",step0:3,step1:4,step2:5,distance:12,distanceSource:"Estimare"});
    await fillSeries({relays:2});
    assert.equal(await value(".entry:last-child [name=distance]"),"");
    assert.equal(await value(".entry:last-child [name=distanceSource]"),"");
    assert.equal(await value(".entry:last-child [name=step2]"),"");
    await fillSeries({relays:1});
    assert.equal(await value(".entry:last-child [name=cut]"),"");
    await fillSeries({size:5,start:"ready",cut:"none",step0:"0,1",step0Source:"Estimare",condition0:"Liber",
      success:5,expired:0,offline:0,stopped:0,p50:0,p95:9999});
    assert.match(await summary(),/5\/5 confirmate \(100%\)/);
    assert.match(await read(".entry:last-child .route"),/0,1 m \(estimare\).*ultima Sunmi/);
    assert.equal(await value("#radius"),"1");
    assert.equal(await evaluate(()=>document.querySelectorAll(".entry:last-child .segment:not([hidden])").length),1);
    await fillSeries({original:"0,2"});
    await fillSeries({layout:"table"});
    for (const name of ["step0","step0Source","original"])
      assert.equal(await value(`.entry:last-child [name=${name}]`),"");
    await click("#add");
    assert.ok(await blanks());
    await fillSeries({relays:3,layout:"field",size:5,cut:"na",original:18,step0:18,step0Source:"Estimare",
      condition0:"Liber",condition1:"Necunoscute",condition2:"Necunoscute",success:0,expired:5,offline:5,stopped:0});
    assert.match(await summary(),/conexiunii la pornire/);
    await fillSeries({start:"remote"});
    assert.match(await summary(),/0\/5 confirmate \(0%\)/);
    await fillSeries({step0:"11.7",step0Source:"Măsurare"});
    assert.equal(await value(".entry:last-child [name=original]"),"18");
    const route=await read(".entry:last-child .route");
    assert.match(route,/Etichetă inițială 18 m.*Motorola – S1 · 11,7 m \(măsurare\)/);
    assert.match(route,/S1 – S2 · necunoscută.*S2 – S3 · necunoscută.*Total necunoscut/);
    assert.match(await summary(),/0\/5 confirmate \(0%\)/);
    for(const name of ["step1","step2","distance"])
      assert.equal(await value(`.entry:last-child [name=${name}]`),"");
    assert.equal(await value("#radius"),"1");
    await checkLayout();
    await click("#modeC");
    assert.equal(await value("#radius"),"20");
    assert.match(await read("#scopeInfo"),/1–3 Sunmi/);
    await reset(true);
    assert.equal(await read("#need"),"8");
    const printed = await evaluate(() => {
      window.dispatchEvent(new Event("beforeprint"));
      const text = document.getElementById("printSheet").textContent;
      const meta = document.getElementById("printData").textContent;
      window.dispatchEvent(new Event("afterprint"));
      return {text,meta};
    });
    assert.match(printed.text,/13,5 m/);
    assert.match(printed.text,/Starea traseului · Întrerupere S1 – S2/);
    assert.match(printed.text,/S1 – S2 · Distanță 4 m \(măsurare\) · Condiții · Printre oameni/);
    assert.match(printed.text,/S2 – S3 · Distanță 6 m \(estimare\)/);
    assert.match(printed.text,/Stare inițială · Conexiune pregătită/);
    assert.match(printed.text,/p50 125 ms · p95 970 ms/);
    assert.match(printed.text,/Pe masă · Total nemăsurat/);
    assert.match(printed.text,/Stare inițială · Necunoscută/);
    assert.match(printed.text,/0\/9 confirmate/);
    assert.doesNotMatch(printed.text,/S2 – S3 · Distanță 5 m/);
    assert.match(printed.text,/5\/5 confirmate/);
    assert.match(printed.text,/Seria 4 · 3 Sunmi · În teren · Total necunoscut/);
    assert.match(printed.text,/Stare inițială · Pornire de la distanță/);
    assert.match(printed.text,/Motorola – S1 · Etichetă inițială 18 m · Distanță 11,7 m \(măsurare\)/);
    assert.match(printed.text,/S1 – S2 · Distanță necunoscută.*S2 – S3 · Distanță necunoscută/);
    assert.match(printed.text,/0\/5 confirmate/);
    assert.match(printed.text,/EXERCIȚIU/);
    assert.match(printed.meta,/ipoteză/);
    await click("#openSheet");
    await evaluate(()=>{
      window.print=()=>{
        window.dispatchEvent(new Event("beforeprint"));
        window.sheetOnly=document.body.classList.contains("only-sheet")&&document.querySelectorAll("#printSheet article").length===4;
        window.dispatchEvent(new Event("afterprint"));
      };
    });
    await click("#printOnly");
    assert.ok(await evaluate(()=>window.sheetOnly&&!document.body.classList.contains("only-sheet")));
    await reload();
    assert.equal(await evaluate(()=>document.getElementById("rows").childElementCount),0);
    assert.equal(await evaluate(()=>performance.getEntriesByType("resource")
      .filter(e=>e.name.startsWith("http")).length),0);
  });
}

test("Fișă · aceeași etichetă, două porniri, valori lipsă și corecții fără extrapolare", async t => {
  const { click, evaluate } = await openSimulator(t, {width:320,height:640,mobile:true}, url);
  const printRows = () => evaluate(() => {
    window.dispatchEvent(new Event("beforeprint"));
    const records=Array.from(document.querySelectorAll("#printSheet article"),e=>e.textContent);
    window.dispatchEvent(new Event("afterprint"));
    return records;
  });
  const fill = values => evaluate(data => {
    const form=document.querySelector(".entry:last-child");
    for (const [name,value] of Object.entries(data)) {
      const field=form.elements[name];
      if(field.disabled) throw new Error("Câmp inactiv "+name);
      field.value=value;
      field.dispatchEvent(new Event("input",{bubbles:true}));
    }
    return form.querySelector("[role=status]").innerText;
  },values);
  const blank=await printRows();
  assert.equal(blank.length,4);
  assert.match(blank[0],/Etichetă inițială _____ m · Distanță _____ m \(E \/ M\)/);
  assert.match(blank[0],/pregătită \/ de la distanță \/ necunoscută/);
  await click("#fieldLink");
  await click("#add");
  const setup={relays:2,layout:"line",size:5,cut:"na",condition0:"Liber",condition1:"Mixte",
    original:"24,5",step0:"19,1",offline:0,stopped:0};
  assert.match(await fill({...setup,start:"remote",success:0,expired:5}),/estimare sau măsurare/);
  assert.match(await fill({step0Source:"Măsurare"}),/0\/5 confirmate/);
  assert.match(await fill({original:"reper-fictiv"}),/zecimală/);
  assert.doesNotMatch((await printRows())[0],/reper-fictiv/);
  await fill({original:setup.original,step1:"2.4",step1Source:"Estimare"});
  const [first]=await printRows();
  assert.match(first,/Total necunoscut.*Pornire de la distanță.*0\/5 confirmate/);
  assert.doesNotMatch(first,/21,5 m/);
  assert.match(await fill({distance:"21,5",distanceSource:"Măsurare"}),/0\/5 confirmate/);
  await fill({distance:""});
  await click("#add");
  assert.match(await fill({...setup,layout:"field",start:"ready",step0Source:"Măsurare",
    success:4,expired:1,p50:133,p95:907}),/4\/5 confirmate/);
  const [unchanged,second]=await printRows();
  assert.equal(first,unchanged);
  assert.match(second,/Total necunoscut.*Conexiune pregătită.*24,5 m.*19,1 m.*4\/5 confirmate/);
  assert.match(await fill({step0:"",distance:12,distanceSource:"Estimare"}),/4\/5 confirmate/);
  const lastOnly=(await printRows())[1];
  assert.match(lastOnly,/Total 12 m \(estimare\).*Etichetă inițială 24,5 m · Distanță necunoscută/);
  assert.doesNotMatch(lastOnly,/19,1 m|măsurare/);
  assert.equal(await evaluate(()=>localStorage.length+sessionStorage.length),0);
});
