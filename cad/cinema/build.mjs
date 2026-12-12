import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {build} from '../../festival/node_modules/esbuild/lib/main.js'
const src=fileURLToPath(new URL('.',import.meta.url))
const studio=resolve(src,'../../festival')
const dir=resolve(process.argv[2]||'cad/build/Lansare')
const file=path=>read(resolve(studio,path),'utf8')
const model=JSON.parse(read(resolve(dir,'model.json'),'utf8'))
const {groups,credit}=model
const data={groups,credit}
for(const [id,key] of [['festival','festival'],['park','parc'],['walk','promenada']]){
  const {objects,...scene}=JSON.parse(file('regie-'+key+'.json'))
  data[id]=scene
}
const script=await build({entryPoints:[resolve(src,'start.mjs')],write:false,minify:true,bundle:true,charset:'utf8',
  legalComments:'inline',format:'iife',target:'es2022'})
const json=JSON.stringify(data).replaceAll('<','\\u003c')
const html=file('studio.html')
  .replace('<title>Voost Rescue Mesh · Reconstrucție 3D</title>','<meta name="robots" content="noindex,nofollow,noarchive"><link rel="icon" href="data:,"><title>Beach, Please! × NIBIRU · Studio CAD 3D</title>')
  .replace('/* STYLE */',()=>file('studio.css')+'\n'+read(resolve(src,'style.css'),'utf8'))
  .replace('Exercițiu · Reconstrucție 3D <span>Fără date radio</span>','Exercițiu · Estimare 3D <span id="solidCount"></span>')
  .replace('class="division">Studio 3D</span>','class="division">Studio CAD 3D</span> <a id="map" href="/atlas?fundal=osm#bpmap">Hartă</a> <a id="atlas" href="/atlas">Atlas CAD</a>')
  .replace('<section id="light">','<section id="light"><div id="links"><a id="blueprint" href="/atlas?fundal=official#bpmap">Harta Beach, Please! ↗</a><a href="/descarca" id="download" download>Descarcă studioul CAD</a></div>')
  .replace('Configurație propusă','Model CAD · amplasare estimată')
  .replace('Portalul Mareelor este o recuzită fictivă.','Elementele construite provin din modelul CAD parametric. Oamenii și mișcarea atracțiilor sunt simulate. În Hartă poți compara amplasarea estimată cu planul organizatorilor. În Atlas CAD măsori modelul complet. Modificările de regie rămân doar în studio.')
  .replace('<script>/* LOGIC */</script>',()=>'<script type="application/json" id="cad">'+json+'</script><script>/*\n'+file('node_modules/three/LICENSE')+'\n*/\n'+script.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
write(resolve(dir,'Studio.html'),html)
console.log(groups.length,'grupuri CAD ·',Buffer.byteLength(html),'octeți')
