// Probe independente de interfață, fără server sau conexiune la internet.
// Din directorul galeriei se poate folosi NODE_PATH="$PWD/build/node_modules" node verifica.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');
const variants = require('./variants.json');

const url = file => pathToFileURL(path.resolve(__dirname, file)).href;
const start = url('index.html');
const dimensions = [[1440,900], [1280,720], [1024,768], [768,1024], [820,1180]];
const exercises = {
  harta: {
    relay: '#relay',
    reset: '#reset',
    choose: id => [`[data-id="${id}"]`, `[data-take="${id}"]`],
    cases: '[data-alert]',
    status: id => `[data-alert="${id}"] :is(.taken, .take):not([hidden])`,
    phone: id => `[data-phone="${id}"] [data-status]`,
    inQueue: /^Preia alerta [AB]$/,
    claimed: /^Preluată/,
    receipt: /^Primită$/,
    takeover: /^Preluată$/,
  },
  lista: {
    relay: '#relay',
    reset: '#reset',
    choose: id => [`#take-${id}`],
    cases: '#alerts .alert',
    status: id => `#alert-${id} .state`,
    phone: id => `#phone-${id} p`,
    inQueue: /^De preluat$/,
    claimed: /^Preluată$/,
    receipt: /^Primită la dispecerat$/,
    takeover: /^Preluată de operator$/,
  },
  pupitru: {
    relay: '#switch',
    reset: '#restart',
    choose: id => [`[data-select="${id}"]`, '#accept'],
    cases: '[data-select]',
    status: id => `[data-select="${id}"] .state`,
    phone: id => `[data-phone="${id}"] p`,
    inQueue: /^De preluat$/,
    claimed: /^Preluată$/,
    receipt: /^Primire confirmată$/,
    takeover: /^Preluare confirmată$/,
  },
};

function validateManifest() {
  assert.deepEqual(variants.map(v => v.id).sort(), ['harta', 'lista', 'pupitru']);
  for (const {id, title, description, path: file, preview} of variants) {
    assert.equal(file, id + '/index.html');
    assert.equal(preview, 'previews/' + id + '.png');
    assert.ok(title.trim() && description.trim());
    assert.ok(fs.statSync(path.join(__dirname, file)).isFile());
    const png = fs.readFileSync(path.join(__dirname, preview));
    assert.ok(png.length < 500000, preview + ' depășește limita');
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], dimensions[0]);
  }
}

async function visibleText(page, selector) {
  const part = page.locator(selector);
  assert.ok(await part.isVisible(), 'Element ascuns sau absent ' + selector);
  return (await part.innerText()).trim();
}

async function checkPage(page) {
  const state = await page.evaluate(() => {
    const visible = document.body.innerText;
    const hasMarker = pattern => {
      const nodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      while (nodes.nextNode()) {
        if (!pattern.test(nodes.currentNode.textContent)) continue;
        range.selectNodeContents(nodes.currentNode);
        const box = range.getBoundingClientRect();
        if (box.height && box.top >= 0 && box.bottom <= innerHeight) return true;
      }
      return false;
    };
    return {
      language: document.documentElement.lang,
      overflow: Math.max(document.documentElement.scrollWidth - innerWidth, 0),
      exercise: hasMarker(/exercițiu/i),
      simulated: hasMarker(/simulare/i),
      project: /Voost\s+Rescue\s+Mesh/i.test(visible)
    };
  });
  assert.deepEqual(state, {language: 'ro', overflow: 0, exercise: true, simulated: true, project: true});
}

// Verificări automate limitate la stările pe care le traversăm în exercițiu.
async function accessibility(page) {
  if (!process.argv.includes('--axe')) return;
  if (!await page.evaluate(() => Boolean(window.axe))) {
    await page.addScriptTag({url: url(require.resolve('axe-core/axe.min.js'))});
  }
  const findings = await page.evaluate(async () => {
    const {violations} = await window.axe.run(document, {
      preload: false, // file:// permite stilurile locale, dar nu recitirea lor prin fetch.
      runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']}
    });
    return violations.map(v => ({rule: v.id, nodes: v.nodes.map(n => [n.target, n.failureSummary])}));
  });
  assert.deepEqual(findings, []);
}

async function gallery(page) {
  assert.equal(page.url(), start);
  await checkPage(page);
  const links = await page.locator('nav a').evaluateAll(nodes => nodes.map(node => {
    const image = node.querySelector('img');
    return {
      id: node.getAttribute('href').split('/')[0],
      title: node.querySelector('h2').textContent,
      description: node.querySelector('p').textContent,
      path: node.getAttribute('href'),
      preview: image.complete && image.naturalWidth ? image.getAttribute('src') : null
    };
  }));
  assert.deepEqual(links, variants);
}

async function scenario(page, controls, activate) {
  const verify = async (claimed, received) => {
    await checkPage(page);
    assert.equal(await page.locator(controls.cases).count(), 2);
    for (const name of ['A', 'B']) {
      const station = await visibleText(page, controls.status(name));
      const phone = await visibleText(page, controls.phone(name));
      assert.match(station, claimed === name ? controls.claimed : controls.inQueue);
      assert.match(phone, received === name ? controls.takeover : controls.receipt);
      if (received !== name) assert.doesNotMatch(phone, controls.takeover);
    }
  };
  await verify();
  await accessibility(page);
  for (const selected of ['A', 'B']) {
    await activate(controls.relay);
    await verify();
    for (const selector of controls.choose(selected)) await activate(selector);
    await verify(selected);
    if (selected === 'A') await accessibility(page);
    await activate(controls.relay);
    await verify(selected, selected);
    if (selected === 'A') await accessibility(page);
    await activate(controls.relay);
    await activate(controls.relay);
    await verify(selected, selected);
    await activate(controls.reset);
    await verify();
  }
}

async function run(browser, width, height) {
  const touch = width <= 1024;
  const page = await browser.newPage({viewport: {width, height}, offline: true, locale: 'ro-RO', hasTouch: touch});
  const activate = selector => touch ? page.tap(selector) : page.click(selector);
  const problems = [];
  page.setDefaultTimeout(4500);
  page.on('pageerror', e => problems.push(e.message));
  page.on('requestfailed', r => problems.push('Resursă indisponibilă ' + r.url()));
  page.on('request', r => {
    if (!r.url().startsWith(url('./') + '/')) problems.push('Resursă în afara galeriei ' + r.url());
  });
  await page.goto(start);
  await accessibility(page);
  for (const variant of variants) {
    await gallery(page);
    await activate(`nav a[href="${variant.path}"]`);
    await page.waitForURL(url(variant.path));
    await scenario(page, exercises[variant.id], activate);
    await activate('a[href="../index.html"]');
    await page.waitForURL(start);
    assert.deepEqual(problems, []);
    console.log(`OK · ${width} × ${height} · ${variant.title} · A, B, repetare și resetare`);
  }
  await gallery(page);
  await page.close();
}

(async () => {
  validateManifest();
  const browser = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});
  try {
    for (const dimensionsToTest of dimensions) await run(browser, ...dimensionsToTest);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
