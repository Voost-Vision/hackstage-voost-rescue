import {build} from '../../festival/node_modules/esbuild/lib/main.js'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const src=fileURLToPath(new URL('.',import.meta.url))
const dir=process.argv[2]
const data=JSON.parse(await readFile(join(dir,'model.json'),'utf8'))
data.satellite.image='data:image/png;base64,'+(await readFile(join(dir,'Proiect/sentinel.png'))).toString('base64')
data.license=await readFile(join(src,'../../festival/node_modules/three/LICENSE'),'utf8')
const result=await build({entryPoints:[join(src,'app.mjs')],write:false,minify:true,bundle:true,
  legalComments:'inline',format:'iife',target:'es2022'})
result.css=await readFile(join(src,'style.css'),'utf8')
const file=(await readFile(join(src,'index.html'),'utf8'))
  .replace('/*STYLE*/',()=>result.css)
  .replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
  .replace('/*BUNDLE*/',()=>result.outputFiles[0].text.replaceAll('</script','<\\/script'))
await writeFile(join(dir,'Atlas.html'),file)
