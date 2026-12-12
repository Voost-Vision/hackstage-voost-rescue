"use strict";

const assert = require("node:assert/strict");
const probe = require("./browser.cjs");
const screenshots = process.argv.includes("--capturi");

probe(async ({evaluate,send,until,resize,capture}) => {
  const selector = css => "document.querySelector(" + JSON.stringify(css) + ")";
  const read = css => evaluate(selector(css) + ".textContent");
  const rect = css => evaluate(selector(css) + ".getBoundingClientRect().toJSON()");
  const click = async css => {
    const box = await rect(css);
    const x = box.x + box.width/2, y = box.y + box.height/2;
    assert.ok(box.width && box.height && await evaluate(selector(css) +
      ".contains(document.elementFromPoint(" + x + "," + y + "))"), "Control acoperit · " + css);
    for(const type of ["mousePressed","mouseReleased"]) {
      await send("Input.dispatchMouseEvent",{type,x,y,button:"left",clickCount:1});
    }
  };
  const expected = (css, text) => until(selector(css) + "?.textContent.includes(" + JSON.stringify(text) + ")");
  const scenario = async action => {
    await click("#scenarios");
    await click('[data-action="' + action + '"]');
  };
  const phones = async (a,b) => {
    const actual = await evaluate("Array.from(document.querySelectorAll('.phone span'), el=>el.innerText)");
    assert.deepEqual(actual,[a,b]);
    console.log("A · " + actual[0] + "    B · " + actual[1]);
  };
  const reset = async mode => {
    await click("#reset");
    await click('[data-start="' + mode + '"]');
    await expected("#count",mode === "normal" ? "2" : "0");
    await expected("#clock","21:14:36");
  };

  function layout() {
    const box = q => document.querySelector(q)?.getBoundingClientRect();
    const outside = [];
    const intersects = (a,b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const disjoint = (a,b) => { if (intersects(box(a),box(b))) outside.push(a+" ∩ "+b); };
    const rail = document.querySelector("aside");
    if (rail.scrollHeight > rail.clientHeight+1) outside.push("panou mai înalt cu " + (rail.scrollHeight-rail.clientHeight));
    if (document.body.scrollWidth > innerWidth) outside.push("depășire pe orizontală");
    for(const q of [".exercise","#relay","#phone0","#phone1",".tag.cyan",".tag:not(.cyan)",".pin",".overview",".triggers"]) {
      const r = box(q);
      if (!r || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || !r.width) outside.push(q);
    }
    for (const q of [".tag:not(.cyan)",".pin",".mapTools",".overview",".mapTitle",".halo.cyan"]) disjoint(".tag.cyan",q);
    disjoint(".tag:not(.cyan)",".halo.red");
    disjoint(".tag:not(.cyan)",".pin");
    return outside;
  }
  async function checkLayout(context) {
    const problems = await evaluate("(" + layout.toString() + ")()");
    assert.deepEqual(problems,[],context + " · " + problems.join(", "));
  }

  assert.match(await read(".exercise"),/Exercițiu.*Simulare/);
  await phones("Alertă primită","Alertă primită");
  assert.match(await read(".point.initial"),/21:13:47.*14 m est.*8 m sud.*±4 m.*49 s/);
  assert.match(await read(".point.latest"),/21:14:28.*36 m est.*6 m nord.*±7 m.*8 s.*21:14:30/);
  if (screenshots) await capture("detaliu.png");
  const sizes = [[1920,1080],[1536,960],[1440,900],[1440,840],[1366,768],[1280,720],[1024,768]];
  for (const slot of [0,1]) {
    await click('[data-slot="'+slot+'"]');
    for (const [w,h] of sizes) {
      await resize(w,h);
      await checkLayout(w+"×"+h+" · "+"AB"[slot]);
    }
    for (const step of [1,0,-1,0]) {
      await click('[data-zoom="'+step+'"]');
      await checkLayout("Zoom " + step);
    }
  }
  console.log("OK · ambele cazuri, " + sizes.length + " dimensiuni, trei scări");
  await resize(1280,720);
  await expected(".gap","Pozițiile coincid");
  assert.ok(Math.abs((await rect(".halo.cyan")).width - (await rect(".halo.red")).width*2) < .05);
  await click('[data-slot="0"]');

  // Întreruperea, preluarea și reconectarea se pot controla separat.
  const fixed = await rect(".pin");
  const last = await read(".point.latest time");
  await click("#relay");
  await expected("#relay","oprit");
  await click("#take");
  await expected("#total","1 preluată");
  await phones("Alertă primită","Alertă primită");
  await click("#next");
  await expected("#queue","1");
  assert.equal(await read(".point.latest time"),last);
  await click("#relay");
  await expected("#phone0","Alertă preluată");
  await phones("Alertă preluată","Alertă primită");
  assert.equal(await read("#count"),"2");
  const updated = await read(".point.latest time");
  assert.notEqual(updated,last);
  assert.deepEqual(await rect(".pin"),fixed);
  await scenario("late");
  await expected("#notice","mai vechi");
  assert.equal(await read(".point.latest time"),updated);
  await click("#history");
  await expected("#modalBody","Raport întârziat ignorat");
  await expected("#modalBody","Preluare confirmată pe A");
  await click("#close");
  await scenario("same");
  await checkLayout("Suprapunere A");
  await scenario("uncertain");
  assert.match(await read(".latest"),/Precizie necunoscută/);
  assert.equal(await evaluate("document.querySelectorAll('.halo.cyan').length"),0);
  assert.deepEqual(await rect(".pin"),fixed);

  // Reluarea inversează alegerea, cu preluarea numai pe B.
  await reset("normal");
  await phones("Alertă primită","Alertă primită");
  await click('[data-slot="1"]');
  await click("#take");
  await expected("#phone1","Alertă preluată");
  await phones("Alertă primită","Alertă preluată");
  await click('[data-slot="0"]');
  await click('[data-slot="1"]');
  await checkLayout("Preluarea lui B");
  if (screenshots) await capture("coincidenta.png");
  await scenario("old");
  await expected(".latest","Date vechi");
  assert.match(await read(".latest"),/3 min 15 s/);
  await checkLayout("Date vechi");
  await scenario("landmark");
  await click('[data-start="landmark"]');
  await expected("#kind","Doar reperul");
  assert.equal(await evaluate("document.querySelectorAll('.pin,.halo,.dot').length"),0);
  await expected(".latest","Nicio actualizare");
  await click("#next");
  await expected(".latest","Primită la");
  assert.equal(await evaluate("document.querySelector('.pin')"),null);

  await reset("disconnected");
  await phones("Aștept confirmarea","Aștept confirmarea");
  await click("#relay");
  await expected("#count","2");
  await phones("Alertă primită","Alertă primită");
  await scenario("old");
  await click("#take");
  await expected("#total","1 preluată");
  await phones("Alertă primită","Alertă primită");
  await click('[data-resume="0"]');
  await expected("#phone0","Alertă preluată");
  await phones("Alertă preluată","Alertă primită");
  assert.equal(await read("#count"),"2");
  console.log("OK · jurnal, coadă, ordine, vechime, suprapunere, lipsa poziției și a preciziei, reluare");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
