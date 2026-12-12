// Exercițiu · Simulare. Test local, prin pipe, fără server sau pachete npm.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { once } from 'node:events';

const root = fileURLToPath(new URL('.', import.meta.url));
const target = resolve(process.argv[2] || root);
const archive = existsSync(resolve(target, 'concepts/sos/index.html'));
const folder = archive ? resolve(target, 'concepts/sos') : target;
const single = process.argv[3];
const profile = mkdtempSync(resolve(root, '.profil-'));
const chrome = spawn(process.env.CHROME || 'google-chrome', [
  '--headless', '--disable-gpu', '--disable-background-networking', '--disable-sync',
  '--disable-extensions', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
  '--remote-debugging-pipe', '--user-data-dir=' + profile, 'about:blank'
], { stdio: ['ignore', 'ignore', 'inherit', 'pipe', 'pipe'] });

const pending = new Map();
const errors = [];
let buffer = '', id = 0, sessionId;
chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
  const messages = (buffer + chunk).split('\0');
  buffer = messages.pop();
  for (const raw of messages) {
    const message = JSON.parse(raw);
    if (message.id) {
      pending.get(message.id)?.(message);
      pending.delete(message.id);
    } else if (message.method === 'Runtime.exceptionThrown') {
      errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    } else if (message.method === 'Network.requestWillBeSent') {
      const url = message.params.request.url;
      if (!/^(file|data|blob):/.test(url)) errors.push('Cerere externă ' + url);
    } else if (message.method === 'Network.loadingFailed' && !message.params.canceled) {
      errors.push(message.params.errorText);
    }
  }
});

function send(method, params = {}) {
  return new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error('Timp depășit la ' + method)), 8000);
    pending.set(++id, message => {
      clearTimeout(timer);
      if (message.error) fail(new Error(message.error.message));
      else ok(message.result);
    });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
}
async function read(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression, returnByValue: true, awaitPromise: true
  });
  assert(!exceptionDetails, result.description);
  return result.value;
}
async function until(expression) {
  for (let attempt = 0; attempt < 75; attempt++) {
    if (await read(expression)) return;
    await new Promise(done => setTimeout(done, 60));
  }
  throw new Error('Condiție neîndeplinită ' + expression);
}
const local = file => pathToFileURL(resolve(folder, file)).href;
async function loaded(file) {
  await until(`location.href === ${JSON.stringify(local(file))} && document.readyState === 'complete'`);
}
async function visit(file, start = file) {
  const { errorText } = await send('Page.navigate', { url: local(start) });
  assert.equal(errorText, undefined);
  await loaded(file);
}
async function size(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
}
async function capture(file) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(resolve(root, file), Buffer.from(data, 'base64'));
}
async function key(key) {
  const windowsVirtualKeyCode = { Escape: 27, ArrowLeft: 37, ArrowRight: 39 }[key];
  for (const type of ['keyDown', 'keyUp']) {
    await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode });
  }
}
async function click(selector) {
  const query = 'document.querySelector(' + JSON.stringify(selector) + ')';
  await until(`${query}?.checkVisibility() && !${query}.disabled`);
  const { x, y, visible } = await read(`(() => {
    const element = ${query};
    element.scrollIntoView({block: 'nearest', behavior: 'instant'});
    const rect = element.getBoundingClientRect();
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    return { x, y, visible: element.contains(document.elementFromPoint(x, y)) };
  })()`);
  assert(visible, 'Control acoperit ' + selector);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  }
}
const proposals = {
  panorama: {
    select: i => '#phone' + i, relay: '#switch', report: '#report',
    initial: '#place', last: '#details', taken: '#taken', phones: ['#phone0', '#phone1']
  },
  detaliu: {
    select: i => `#tabs [data-slot="${i}"]`, relay: '#relay', report: '#next',
    initial: '.initial p', last: '.latest time', taken: '#total', phones: ['#phone0', '#phone1']
  },
  simultan: {
    select: i => `#openCases [data-pick="${'AB'[i]}"]`, relay: '#relay', report: '#update',
    initial: '#origin h3', last: '#last time', taken: '#taken', phones: ['#phoneA', '#phoneB']
  }
};

const label = selector => `document.querySelector(${JSON.stringify(selector)})?.innerText`;
async function exercise(name, slot) {
  const ui = proposals[name];
  const letter = 'AB'[slot];
  await until(`${label(ui.phones[0])}?.includes("Alertă primită")`);
  if (name === 'simultan') {
    await click('#pair');
    await click('#confirm');
  }
  if (name === 'panorama') await click('#simulate');
  await until(`parseInt(${label('#count')}) === 2`);
  const phones = async selected => {
    for (const [i, selector] of ui.phones.entries()) {
      const state = i === selected ? 'Alertă preluată' : 'Alertă primită';
      await until(`${label(selector)}?.includes("${state}")`);
      assert(await read(`document.querySelector("${selector}").checkVisibility()`));
      const text = await read(label(selector));
      assert(text.includes('Telefon ' + 'AB'[i]));
      assert(!text.includes(i === selected ? 'Alertă primită' : 'Alertă preluată'));
    }
  };
  await phones(null);
  await click(ui.select(slot));
  await until(`${label('#take')}?.includes("Preiau cazul ${letter}")`);
  const origin = await read(label(ui.initial));
  const last = await read(label(ui.last));
  assert(origin);
  await click(ui.report);
  await until(`${label(ui.last)} && ${label(ui.last)} !== ${JSON.stringify(last)}`);
  assert.equal(await read(label(ui.initial)), origin);
  await click(ui.relay);
  await until(`${label(ui.relay)}.includes("${name === 'panorama' ? 'Pornește' : 'oprit'}")`);
  await click('#take');
  await until(`parseInt(${label(ui.taken)}) === 1`);
  await phones(null);
  await click(ui.relay);
  await phones(slot);
  assert.equal(parseInt(await read(label('#count'))), 2);
  assert.equal(parseInt(await read(label(ui.taken))), 1);
  assert.equal(await read(label(ui.initial)), origin);
  console.log(name, '· preluare', letter, '· cu releul oprit, A și B au doar primirea. După reconectare, doar', letter, 'are preluarea.');
}
async function gallery() {
  await visit('index.html', archive ? '../../index.html' : 'index.html');
  assert.equal(await read('document.querySelectorAll(".shot img").length'), 3);
  assert(await read('[...document.querySelectorAll(".shot img")].every(i => i.naturalWidth > 0)'));
  for (const [width, height] of [[320, 620], [390, 844], [644, 750], [820, 980], [1024, 768], [1280, 800], [1440, 900]]) {
    await size(width, height);
    assert(await read('document.documentElement.scrollWidth <= innerWidth'), 'Depășire la ' + width);
    await read('window.scrollTo(0, document.body.scrollHeight)');
    assert(await read('document.querySelector("header .flags").getBoundingClientRect().top >= 0'));
    await read('window.scrollTo(0, 0)');
  }
  assert(await read('document.querySelector(".grid").classList.contains("zoom")'));
  await click(".switch button:first-child");
  await read("Promise.all(document.getAnimations().map(a => a.finished))");
  if (process.env.CAPTURI) await capture('galerie.png');
  await click('.switch button:last-child');
  assert(await read('document.querySelector(".switch button:last-child").ariaPressed === "true"'));
  await until('[...document.querySelectorAll(".shot img")].every(i => i.offsetWidth * 1.5 < i.getBoundingClientRect().width)');
  if (process.env.CAPTURI) {
    await read('Promise.all(document.getAnimations().map(a => a.finished))');
    await capture('puncte.png');
  }
  await click('.shot');
  await until('document.querySelector("dialog").open && document.querySelector("#large").naturalWidth > 0');
  await key('ArrowLeft');
  assert.equal(await read('document.querySelector("dialog a").href'), local('simultan/index.html'));
  await key('ArrowRight');
  await click('#next');
  assert.equal(await read('document.querySelector("dialog a").href'), local('detaliu/index.html'));
  await click('#prev');
  await key('Escape');
  await until('!document.querySelector("dialog").open');
  await click('.switch button:first-child');
  assert(await read('!document.querySelector(".grid").classList.contains("zoom")'));
  console.log('Galerie · încadrare, derulare, mărire, tastatură și închidere verificate');
}

try {
  const { targetInfos } = await send('Target.getTargets');
  const targetId = targetInfos.find(info => info.type === 'page').targetId;
  ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
  for (const domain of ['Page', 'Runtime', 'Network']) await send(domain + '.enable');
  await send('Network.emulateNetworkConditions', {
    offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0
  });
  if (!single) await gallery();
  await size(1440, 900);
  for (const name of single ? [single] : Object.keys(proposals)) {
    const file = name + '/index.html';
    if (single) await visit(file);
    else {
      await visit('index.html');
      await click(`article a[href="${file}"]`);
      await loaded(file);
    }
    const text = await read('document.body.innerText');
    assert.match(text, /exercițiu/i);
    assert.match(text, /simulare/i);
    await exercise(name, 0);
    await visit(file);
    await exercise(name, 1);
  }
  assert.deepEqual(errors, []);
  console.log('Simulare offline · nicio cerere externă sau excepție în paginile verificate');
} finally {
  if (chrome.exitCode === null && chrome.pid) {
    const closed = once(chrome, 'close');
    sessionId = undefined;
    await send('Browser.close').catch(() => chrome.kill());
    await closed;
  }
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
