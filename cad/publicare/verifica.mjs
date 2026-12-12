import {readFileSync,readdirSync,lstatSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const expected=['_headers','ansamblu.html','atlas.html','descarca.html','festival.html','index.html','parc.html','promenada.html','statiune.html']
assert.deepEqual(readdirSync('public').sort(),expected)
const sums=JSON.parse(readFileSync('amprente.json','utf8'))
for(const name of ['wrangler.jsonc',...expected.map(f=>'public/'+f)]){
  assert(lstatSync(name).isFile())
  assert.equal(createHash('sha256').update(readFileSync(name)).digest('hex'),sums[name],name)
}
