import test from "node:test";
import assert from "node:assert/strict";
import { browser } from "./browser.mjs";

test("Dispecerat offline în Chrome", async t => {
  const { click, read, resize, until, capture } = await browser(t);
  const text = selector => read(`document.querySelector(${JSON.stringify(selector)}).textContent.trim()`);
  const selected = () => read(`[...document.querySelectorAll('[data-pick][aria-pressed=true]')].map(e => e.dataset.pick)`);
  const phones = () => read(`[...document.querySelectorAll('.phone strong')].map(e => e.textContent.trim())`);
  const both = ["Alertă primită", "Alertă primită"];
  const count = () => read("document.querySelectorAll('.row').length");
  const pixel = () => read("document.querySelector('.anchor.active').getAttribute('style')");

  await t.test("Fișier local, hartă, ambele telefoane, capturi și încadrare", async () => {
    assert.equal(await read("location.protocol"), "file:");
    assert.equal(await read("navigator.onLine"), false);
    assert.deepEqual(await phones(), both);
    assert.equal(await count(), 6);
    assert.equal(await text("#origin h3"), "Scena Licurici");
    assert.equal(await text("#last h3"), "Aleea Iris");
    assert.match(await text("#last"), /21:14:14 · acum 18 s/);
    assert.match(await text("#last"), /±8 m/);
    for (const [width, height, name] of [[1440,900,"dispecerat"], [1280,720,"laptop"], [1024,680], [1366,768], [1920,1080]]) {
      await resize(width, height);
      assert.equal(await read("document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight"), true);
      assert.equal(await read(`[...document.querySelectorAll('.marker,#take,.phone,.badge')].every(e=>{
        const r=e.getBoundingClientRect();
        return r.left>=0 && r.top>=0 && r.bottom<=innerHeight && r.right<=innerWidth &&
          e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      })`), true, String(width));
      if (name && process.env.CAPTURI === "1") await capture(name);
    }
    await resize(1280, 720);
  });

  await t.test("Actualizare, mesaj întârziat și SOS-uri noi. Litera și punctul rămân fixe", async () => {
    const fixed = await pixel();
    await click("#sort");
    await click("#add");
    await click("#add");
    assert.equal(await count(), 8);
    assert.deepEqual(await selected(), ["A", "A"]);
    assert.equal(await read("document.querySelector('.row').dataset.pick"), "H");
    await click("#update");
    assert.equal(await text("#last h3"), "Grădina Nova");
    const saved = await text("#last time");
    await click("#late");
    assert.match(await text("#feedback"), /ignorat/);
    assert.equal(await text("#last time"), saved);
    assert.equal(await pixel(), fixed);
    for (const id of "BGA") {
      await click(`.marker[data-pick="${id}"]`);
      assert.deepEqual(await selected(), [id, id]);
      assert.equal(await pixel(), fixed);
    }
    await click('.row[data-pick="B"]');
    await click("#update");
    assert.equal(await text("#last h3"), "Fântâna Mira");
    assert.equal(await read("!!document.querySelector('.anchor.shared')"), true);
    assert.match(await text(".age"), /^B ·/);
    await click('.marker[data-pick="H"]');
    assert.deepEqual(await selected(), ["H", "H"]);
  });

  await t.test("Reper fără coordonate, date vechi, lipsa preciziei, mărire și jurnal", async () => {
    await click('.row[data-pick="C"]');
    assert.match(await text("#origin"), /fără coordonate/);
    assert.equal(await text("#last h3"), "Fără poziție");
    assert.equal(await read("!!document.querySelector('.target')"), false);
    await click('.marker[data-pick="D"]');
    assert.match(await text("#last"), /Veche/);
    await click("#plus");
    await click("#plus");
    assert.deepEqual(await selected(), ["D", "D"]);
    await click("#fit");
    await click('.marker[data-pick="E"]');
    assert.match(await text("#last"), /Precizie necunoscută/);
    await click("#history");
    assert.match(await text("#content"), /ignorat/);
    await click("#close");
  });

  for (const id of ["A","B"]) {
    await t.test("Două alerte, preluare doar pe " + id + " și două reconectări", async () => {
      await click(id === "A" ? "#pair" : "#reset");
      await click("#confirm");
      await until("!document.querySelector('dialog').open");
      assert.deepEqual(await phones(), both);
      assert.equal(await count(), 2);
      await click(`.marker[data-pick="${id}"]`);
      await click("#relay");
      await click("#take");
      assert.equal(await text("#taken"), "1");
      assert.deepEqual(await phones(), both);
      assert.match(await text("#action"), /așteptare/);
      const expected = [...both];
      expected["AB".indexOf(id)] = "Alertă preluată";
      await click("#relay");
      assert.deepEqual(await phones(), expected);
      await click("#relay");
      await click("#relay");
      assert.deepEqual(await phones(), expected);
      assert.deepEqual(await selected(), [id, id]);
      assert.equal(await count(), 2);
      assert.equal(await text("#taken"), "1");
      t.diagnostic("A → " + expected[0] + " · B → " + expected[1]);
    });
  }

  await t.test("Expirare și reluare fără a crea alt caz", async () => {
    await click('.row[data-pick="A"]');
    await click("#advance");
    assert.match(await text("#last"), /Veche/);
    await click("#take");
    assert.deepEqual(await phones(), ["Alertă primită", "Alertă preluată"]);
    await click("#phoneA button");
    assert.deepEqual(await phones(), ["Alertă preluată", "Alertă preluată"]);
    assert.equal(await count(), 2);
  });
});
