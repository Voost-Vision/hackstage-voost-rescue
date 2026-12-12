import {readFileSync,writeFileSync,mkdirSync,readdirSync,copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const source=fileURLToPath(new URL('.',import.meta.url))
const output=resolve(source,'../build/public-site')
const input=resolve(process.argv[2]||resolve(source,'../build/Lansare'),'Atlas.html')
const html=readFileSync(input,'utf8').replace('<title>Voost · Atlas CAD 2026</title>',
  '<meta name="robots" content="noindex,nofollow,noarchive"><link rel="icon" href="data:,"><title>Beach, Please! × NIBIRU · Atlas CAD 2026</title>')
for(const check of ['The MIT License','OpenStreetMap','Copernicus','EXERCIȚIU','Beach, Please! × NIBIRU','id="festival"','id="canvas"'])assert(html.includes(check),check)
assert(!/\/home\/radu|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|sourceMappingURL|<script[^>]+src=|<iframe|BEGIN [\w ]*PRIVATE KEY|CLOUDFLARE_API_TOKEN|localhost|file:\/\//i.test(html))
const cinema=readFileSync(resolve(input,'../Studio.html'),'utf8')
for(const check of ['The MIT License','OpenStreetMap','Copernicus','Exercițiu','Beach, Please! × NIBIRU','id="cad"','id="view"','id="atlas"','id="map"','connect-src \'none\''])assert(cinema.includes(check),check)
assert(!/\/home\/radu|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|sourceMappingURL|<script[^>]+src=|<iframe|BEGIN [\w ]*PRIVATE KEY|CLOUDFLARE_API_TOKEN|localhost|file:\/\//i.test(cinema))
const assets=resolve(output,'public')
mkdirSync(assets,{recursive:true})
const routes=['index','festival','parc','ansamblu','statiune','promenada','descarca']
const files=['public/atlas.html','public/_headers','wrangler.jsonc',...routes.map(k=>'public/'+k+'.html')]
writeFileSync(resolve(assets,'atlas.html'),html)
for(const route of routes)writeFileSync(resolve(assets,route+'.html'),cinema)
for(const name of ['_headers','wrangler.jsonc','verifica.mjs','package.json']){
  copyFileSync(resolve(source,name),resolve(name==='_headers'?assets:output,name))
}
assert.deepEqual(readdirSync(assets).sort(),files.filter(f=>f.startsWith('public/')).map(f=>f.slice(7)).sort())
const digests=Object.fromEntries(files.map(f=>[f,createHash('sha256').update(readFileSync(resolve(output,f))).digest('hex')]))
writeFileSync(resolve(output,'amprente.json'),JSON.stringify(digests,null,2))
console.log(digests)
