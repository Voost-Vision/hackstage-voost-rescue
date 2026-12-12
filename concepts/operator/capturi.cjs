// Recreează PNG-urile din starea inițială a variantelor locale.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');
const variants = require('./variants.json');

async function capture(browser, variant) {
  const page = await browser.newPage({offline: true, locale: 'ro-RO', viewport: {width: 1440, height: 900}});
  const failures = [];
  page.on('pageerror', e => failures.push(e.message));
  page.on('requestfailed', r => failures.push(r.url()));
  await page.goto(pathToFileURL(path.resolve(__dirname, variant.path)).href);
  await page.evaluate(() => document.fonts.ready);
  const raw = await page.screenshot({animations: 'disabled', type: 'png'});
  assert.deepEqual(failures, []);
  await page.close();

  // Păstrăm culorile originale dacă imaginea încape deja sub prag.
  const png = raw.length < 500000 ? raw : execFileSync('python3', ['-c', `
from PIL import Image
import sys
image = Image.open(sys.stdin.buffer).convert("RGB")
image.quantize(colors=256).save(sys.stdout.buffer, format="PNG", optimize=True)
`], {input: raw});
  assert.ok(png.length < 500000, 'Imaginea este prea mare ' + variant.preview);
  fs.writeFileSync(path.resolve(__dirname, variant.preview), png);
  console.log(variant.preview, png.length, 'octeți');
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'});
  try {
    for (const variant of variants) await capture(browser, variant);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
