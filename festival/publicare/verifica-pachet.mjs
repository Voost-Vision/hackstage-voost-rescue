import {readFileSync as read, readdirSync, lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const manifest=JSON.parse(read('aprobat.json','utf8'));
assert.deepEqual(readdirSync('public').sort(),['_headers','ansamblu.html','descarca.html','festival.html','index.html','promenada.html','statiune.html']);
for(const item of ['wrangler.jsonc', ...readdirSync('public').map(f=>'public/'+f)]) {
  assert(lstatSync(item).isFile());
  assert.equal(createHash('sha256').update(read(item)).digest('hex'),manifest[item],item);
}
console.log('Pachet verificat · exclusiv studioul 3D și regulile HTTP.');
