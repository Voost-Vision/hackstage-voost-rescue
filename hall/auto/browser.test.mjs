import { test } from "node:test";
import assert from "node:assert/strict";
import { openSimulator } from "../../tests/ui/chrome.mjs";

const url = new URL("index.html", import.meta.url).href;
const small = { width: 320, height: 640, mobile: true };
const large = { width: 1366, height: 768, mobile: false };

function inspect() {
  const issues = [];
  if (document.documentElement.scrollWidth > innerWidth) issues.push("Pagină prea lată");
  const badge = document.querySelector(".badge");
  const rect = badge.getBoundingClientRect();
  if (badge.innerText !== "EXERCIȚIU · SIMULARE" || rect.top < 0 ||
      !badge.contains(document.elementFromPoint(rect.x+rect.width/2, rect.y+rect.height/2))) {
    issues.push("Marcajul exercițiului nu se vede");
  }
  for (const el of document.querySelectorAll("main *, header *")) {
    if (!el.checkVisibility() || !(el instanceof HTMLElement)) continue;
    const r = el.getBoundingClientRect();
    const label = el.id || el.innerText.slice(0,40);
    if (r.left < -1 || r.right > innerWidth + 1 ||
        (el.clientWidth && el.scrollWidth > el.clientWidth + 1)) issues.push("Depășire " + label);
    if (el.matches("button, summary, .fields input") &&
        (r.height < 44 || r.width < 44 || parseFloat(getComputedStyle(el).fontSize) < 14)) {
      issues.push("Control mic " + label);
    }
  }
  const bounds = document.querySelector("#drawing").getBoundingClientRect();
  const labels = [...document.querySelectorAll("#drawing > text")].map(el => el.getBoundingClientRect());
  if (labels.length !== 4 || labels.some((r,i) => r.left < bounds.left || r.right > bounds.right ||
      i && r.left < labels[i-1].right)) issues.push("Etichete de dispozitive suprapuse sau tăiate");
  return issues;
}

function read() {
  const value = selector => document.querySelector(selector).textContent.trim();
  return {
    step: value("#step"), detail: value("#explain"), count: value("#counter"),
    phase: value("#phase"), status: value("#routeState"), station: value("#station"),
    end: value('#ends [aria-pressed="true"]'), play: value("#play"),
    disabled: document.querySelector("#play").disabled,
    cap: [...document.querySelectorAll("#drawing .end")].map(el => el.textContent),
    labels: [...document.querySelectorAll("#drawing > text")].map(el => el.textContent),
    paths: value("#announcements"),
  };
}

for (const viewport of [small,large]) {
  test(`${viewport.width} × ${viewport.height} · așezări, capăt, legături, moduri, note și resetare`, async t => {
    const { evaluate,click } = await openSimulator(t, viewport, url);
    const check = async () => assert.deepEqual(await evaluate(inspect), []);
    await check();
    assert.equal(await evaluate(() => document.querySelector("#play").getBoundingClientRect().bottom <= innerHeight), true);
    assert.deepEqual(await evaluate(() => performance.getEntriesByType("resource").map(e => e.name)), []);
    for (const code of ["123","132","213","231","312","321"]) {
      await click("#order"+code);
      const screen = await evaluate(read);
      assert.deepEqual(screen.labels, ["Motorola", ...[...code].map(n => "Sunmi "+n)]);
      assert.equal(screen.end, "Sunmi "+code[2]);
      assert.deepEqual(screen.cap, ["CAPĂT"]);
      assert.equal(screen.step, "Motorola → "+[...code].join(" → "));
      assert.equal(screen.count, "Pas 0 / 12");
      await click("#fixed");
      const fixed = await evaluate(read);
      assert.equal(fixed.end, "Sunmi 3");
      assert.equal(fixed.disabled, code !== "123");
      if (fixed.disabled) assert.match(fixed.detail, /nu știm dacă alerta a ajuns/);
      await check();
      await click("#auto");
      assert.equal((await evaluate(read)).step, screen.step);
    }
    await click("#order213");
    await click("#link23");
    assert.equal((await evaluate(read)).disabled, true);
    await click("#link13");
    assert.equal((await evaluate(read)).step, "Motorola → 2 → 3");
    assert.match((await evaluate(read)).paths, /1 → 2 → 3/);
    await click("#link13");
    assert.equal((await evaluate(read)).disabled, true);
    await click("#link23");
    for (const [end,n] of [[2,4],[1,8],[3,12]]) {
      await click("#end"+end);
      assert.equal((await evaluate(read)).count, "Pas 0 / "+n);
    }
    for (const link of ["02","13","03"]) await click("#link"+link);
    await click("#ip");
    assert.equal((await evaluate(read)).step, "Motorola → 3");
    await check();
    await click("#next");
    await click("summary");
    const before = await evaluate(read);
    await evaluate(() => {
      document.querySelectorAll(".fields input").forEach((el,i) => {
        el.value = ["0,1", "99999", ""][i];
        el.dispatchEvent(new Event("input", { bubbles: true }));
      });
    });
    assert.deepEqual(await evaluate(read), before);
    await check();
    if (viewport.mobile) await click("#jump");
    await click("#reset");
    assert.equal((await evaluate(read)).count, "Pas 0 / 12");
    assert.equal(await evaluate(() => [...document.querySelectorAll(".fields input")].every(el => !el.value)), true);
    await check();
  });
}

test("320 px · urmărim fiecare traversare și întoarcerea pe aceeași ramură", async t => {
  const { evaluate,click } = await openSimulator(t, small, url);
  const out = ["Motorola","Sunmi 2","Sunmi 1","Sunmi 3"];
  const back = out.toReversed();
  for (const ip of [false,true]) {
    await click(ip ? "#ip" : "#echo");
    const start = await evaluate(read);
    assert.match(start.station, ip ? /Dispecerat IP.*calculator separat/ : /Stația e tot pe Motorola.*în afara traseului/);
    const request = ip ? [...out,"Dispecerat IP"] : [...out,...back.slice(1)];
    const reply = ip ? request.toReversed() : request.slice();
    let n = 0;
    for (const track of [request, reply]) {
      for (let i=1; i < track.length; ++i) {
        await click("#next");
        const frame = await evaluate(read);
        assert.equal(frame.step, track[i-1] + " → " + track[i]);
        assert.equal(frame.count, `Pas ${++n} / ${ip ? 8 : 12}`);
        assert.equal(frame.status, n === (ip ? 8 : 12) ? "Primire confirmată" :
          track === request ? "Cerere" : "Răspuns");
        assert.deepEqual(await evaluate(inspect), []);
      }
    }
    assert.equal((await evaluate(read)).play, "Repetă");
    await click("#previous");
    assert.equal((await evaluate(read)).status, "Răspuns");
    await click("#silent");
    for (let i=1; i < request.length; ++i) await click("#next");
    const silent = await evaluate(read);
    assert.equal(silent.status, "Fără confirmare");
    assert.match(silent.detail, /Stația primește cererea.*nu poate confirma livrarea/);
    await click("#silent");
  }
});

test("390 px · pornire, pauză, redare completă, repetare și anulare la schimbarea configurației", async t => {
  const { evaluate,click } = await openSimulator(t, {width:390,height:844,mobile:true}, url);
  await click("#link03");
  await click("#play");
  assert.equal((await evaluate(read)).play, "Pauză");
  await click("#play");
  assert.equal((await evaluate(read)).play, "Continuă");
  await new Promise(resolve => setTimeout(resolve, 2300));
  assert.equal((await evaluate(read)).count, "Pas 1 / 4");
  await click("#play");
  const until = Date.now() + 8000;
  while ((await evaluate(read)).play !== "Repetă" && Date.now() < until) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal((await evaluate(read)).status, "Primire confirmată");
  await click("#play");
  assert.equal((await evaluate(read)).count, "Pas 1 / 4");
  await click("#link03");
  await new Promise(resolve => setTimeout(resolve, 2300));
  assert.equal((await evaluate(read)).count, "Pas 0 / 12");
  assert.deepEqual(await evaluate(inspect), []);
});

test("Scurtătura animată se parcurge la fiecare pas, inclusiv după primul retur", async t => {
  const { evaluate } = await openSimulator(t, large, url, `
    const query = window.matchMedia.bind(window);
    window.matchMedia = q => q.includes('reduced-motion') ? {matches:false} : query(q);
  `);
  const directions = await evaluate(() => {
    const drawing = document.querySelector("#drawing");
    drawing.pauseAnimations();
    document.querySelector("#link03").click();
    return [10,12,14,16].map(second => {
      drawing.setCurrentTime(second);
      document.querySelector("#next").click();
      const dot = drawing.querySelector("animateMotion").parentNode;
      function position(offset) {
        drawing.setCurrentTime(second + offset);
        return dot.getCTM().e;
      }
      return Math.sign(position(.7) - position(.3));
    });
  });
  assert.deepEqual(directions, [1,-1,1,-1]);
});
