import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {inChrome,root} from "./chrome.mjs";

const manifest = JSON.parse(await readFile(new URL("variants.json",root),"utf8"));
await inChrome(async ({open,click,call,screenshot,until,evaluate,resize}) => {
  // Any request for a sibling file would break when the HTML is copied alone.
  await call("Network.setBlockedURLs",{urls:["*/*.js","*/*.css","*/*.png","*/*.svg","*/index.html"]});
  await open("build/Voost-Rescue-Mesh.html",390,844);
  assert.ok(await evaluate("[...document.images].every(i => i.complete && i.naturalWidth===390)"));
  for (const {id,title} of manifest) {
    await click("#"+id);
    await until("!document.querySelector('#viewer').hidden && location.hash==='#propunere-"+id+"'");
    await until(`document.querySelector("#viewer iframe").contentDocument?.body?.dataset.state === "ready"`);
    assert.equal(await evaluate("document.querySelector('#viewer strong').textContent"),title);
    const check = await evaluate(`(() => {
      const doc = document.querySelector('#viewer iframe').contentDocument;
      return [doc.documentElement.clientWidth,doc.documentElement.scrollWidth,
        doc.querySelectorAll('script[src],link[rel=stylesheet],img:not([src^="data:"])').length];
    })()`);
    assert.deepEqual(check,[390,390,0]);
    await until(`[...document.querySelector("#viewer iframe").contentDocument.images]
      .every(image => image.complete && image.naturalWidth>0)`);
    await screenshot("build/pachet-"+id+".png");
    await click("#viewer .back");
    await until("!document.querySelector('#gallery').hidden");
  }
  await click("#compare");
  await until(`[...document.querySelectorAll(".panels iframe")].every(f=>f.contentDocument?.body?.dataset.state==='ready')`);
  const first = "document.querySelector('#first iframe').contentDocument";
  await evaluate(first+".querySelector('#alternative').click()");
  await evaluate(first+`.querySelector('[data-action="send"]').click()`);
  await click('[aria-controls="second"]');
  await until("document.querySelector('#second iframe').contentDocument.body.dataset.state==='ready'");
  await click('[aria-controls="first"]');
  await until(first+".body.dataset.state==='waiting'");
  await resize(1280,900);
  await screenshot("build/pachet-comparatie.png");
  // Two interactive copies, one operator action. No shared radio is implied here.
  const doc = panel => "document.querySelector('#"+panel+" iframe').contentDocument";
  const act = async (panel,action,phase) => {
    await evaluate(doc(panel)+`.querySelector('[data-action="${action}"]').click()`);
    await until(doc(panel)+".body.dataset.state==='"+phase+"'");
  };
  for (const {id} of manifest) {
    for (const panel of ["first","second"]) {
      await evaluate(`new Promise(resolve => {
        const select = document.querySelector('#${panel} select');
        document.querySelector('#${panel} iframe').addEventListener('load',()=>resolve(true),{once:true});
        select.value = '${id}';
        select.dispatchEvent(new Event('change'));
      })`);
      await until(doc(panel)+".body?.dataset.state==='ready'");
      if (id==="orbita") await evaluate(doc(panel)+".querySelector('#alternative').click()");
      await act(panel,"send","waiting");
      await act(panel,"receive","received");
    }
    await act("first","take","taken");
    assert.equal(await evaluate(doc("second")+".body.dataset.state"),"received");
    await screenshot("build/pachet-"+id+"-doua.png");
    await act("first","reset","ready");
    assert.equal(await evaluate(doc("second")+".body.dataset.state"),"received");
    console.log(id,"· preluare numai în prima dintre cele două instanțe OK");
  }
  await click("#second .toolbar a");
  await until("location.hash==='#propunere-ecou'");
  console.log("Pachet · deschidere individuală, navigare și păstrarea stării în comparație OK");
});
