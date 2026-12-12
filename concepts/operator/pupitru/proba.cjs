// Exercițiu local în Chrome, cu două telefoane simulate în aceeași pagină.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');

async function exercise(page, touch) {
  const click = selector => touch ? page.tap(selector) : page.click(selector);
  const text = selector => page.locator(selector).innerText();
  const verify = async (claimed = '', delivered = '') => {
    assert.equal(await page.locator('[data-select]').count(), 2);
    assert.equal(await page.locator('[data-phone]').count(), 2);
    assert.equal(await text('#counts'), `2 alerte · ${2 - claimed.length} de preluat`);
    for (const id of ['A', 'B']) {
      assert.equal(await text(`[data-select="${id}"] .state`), claimed.includes(id) ? 'Preluată' : 'De preluat');
      assert.equal(await text(`[data-phone="${id}"] p`), delivered.includes(id) ? 'Preluare confirmată' : 'Primire confirmată');
    }
    const bounds = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      bottom: document.querySelector('.phones').getBoundingClientRect().bottom + scrollY,
      warning: document.querySelector('header .exercise').getBoundingClientRect().top
    }));
    assert.ok(bounds.width <= page.viewportSize().width && bounds.bottom <= page.viewportSize().height, JSON.stringify(bounds));
    assert.ok(bounds.warning >= 0);
  };

  for (const id of ['B', 'A']) {
    await verify();
    await click('#switch');
    await click(`[data-select="${id}"]`);
    assert.equal(await text('#accept'), 'Preiau alerta ' + id);
    await verify();
    await click('#accept');
    await verify(id);
    assert.ok(await page.isDisabled('#accept'));
    await click('#journal');
    assert.ok(await page.isDisabled('#repeat'));
    await click('form button');
    await click('#switch');
    await verify(id, id);
    await click('#journal');
    for (let i = 0; i < 3; i++) await click('#repeat');
    assert.equal(await text('#unique'), '2 cazuri distincte');
    const events = await page.locator('li span').allInnerTexts();
    assert.equal(events.filter(s => s.includes('copii ignorate')).length, 4);
    assert.deepEqual(events.filter(s => s.startsWith('Preluare confirmată')), [`Preluare confirmată pe telefonul ${id}.`]);
    await page.keyboard.press('Escape');
    await verify(id, id);
    await click('#switch');
    await click('#switch');
    await verify(id, id);
    await click('#restart');
  }

  // Resetarea în timpul întreruperii trebuie să elimine și confirmările în așteptare.
  await click('#switch');
  await click('#accept');
  await verify('A');
  await click('#restart');
  await click('#switch');
  await click('#switch');
  await verify();

  // Tastatura selectează separat de preluare. O a doua preluare cere o a doua acțiune.
  await page.focus('[data-select="B"]');
  await page.keyboard.press('Space');
  await verify();
  await page.keyboard.press('Tab');
  assert.ok(await page.locator('#accept:focus').count());
  await page.keyboard.press('Enter');
  await verify('B', 'B');
  await click('#switch');
  await click('[data-select="A"]');
  await click('#accept');
  await verify('AB', 'B');
  await click('#switch');
  await verify('AB', 'AB');
  await click('#restart');
  await verify();
  assert.equal(await text('#total'), '4');
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});
  try {
    for (const [width, height] of [[1440,900], [1280,720], [1024,768], [768,1024], [820,1180], [912,1368]]) {
      const touch = width <= 1024;
      const errors = [];
      const page = await browser.newPage({viewport: {width, height}, offline: true, hasTouch: touch, locale: 'ro-RO'});
      page.setDefaultTimeout(4000);
      page.on('pageerror', e => errors.push(e.message));
      page.on('requestfailed', r => errors.push(r.url()));
      await page.goto(pathToFileURL(path.resolve(__dirname, 'index.html')).href);
      await exercise(page, touch);
      assert.deepEqual(errors, []);
      console.log(`OK · pupitru · ${width} × ${height} · ${touch ? 'atingere simulată' : 'mouse'} și tastatură`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
