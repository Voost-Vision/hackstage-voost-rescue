import {readFile, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {Scene, Box3} from '../../festival/node_modules/three/build/three.module.js'
import {GLTFExporter} from '../../festival/node_modules/three/examples/jsm/exporters/GLTFExporter.js'
import {GLTFLoader} from '../../festival/node_modules/three/examples/jsm/loaders/GLTFLoader.js'
import validator from '../../festival/node_modules/gltf-validator/index.js'
import {makeMesh} from './geometry.mjs'

// GLTFExporter utilizează FileReader pentru bucățile binare dintr-un Blob.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
const dir=process.argv[2]
const data=JSON.parse(await readFile(join(dir,'model.json'),'utf8'))
const summary={}
for(const [ed,title] of Object.entries({...data.editions,...data.names})){
  const s=new Scene()
  s.name=title
  s.userData={units:'m',notice:data.notice,credit:data.credit}
  const index=new Map()
  for(const g of data.studies[ed]||data.groups){
    if(g.edition!=='both' && g.edition!==ed)continue
    const obj=makeMesh(g)
    index.set(g.id,obj)
    s.add(obj)
  }
  const glb=await new GLTFExporter().parseAsync(s,{binary:true,onlyVisible:false})
  const path=data.names[ed]?join(dir,'Proiect',title+'.glb'):join(dir,ed+'.glb')
  await writeFile(path,Buffer.from(glb))
  const raw=await readFile(path)
  const checks=await validator.validateBytes(new Uint8Array(raw),{uri:ed+'.glb',maxIssues:20})
  const {numErrors,numWarnings}=checks.issues
  if(numErrors||numWarnings)throw new Error(JSON.stringify(checks.issues))
  const parsed=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'')
  let triangles=0, solids=0, maxError=0
  parsed.scene.traverse(m=>{
    if(!m.isMesh) return
    const source=index.get(m.name)
    if(!source || m.userData.solids!==source.userData.solids)throw new Error(m.name)
    const original=source.geometry.boundingBox, copy=new Box3().setFromObject(m)
    maxError=Math.max(maxError,original.min.distanceTo(copy.min),original.max.distanceTo(copy.max))
    solids+=m.userData.solids
    triangles+=m.geometry.index.count/3
    index.delete(m.name)
  })
  if(index.size||maxError>.00001)throw new Error('Geometrie schimbată la reimport')
  summary[ed]={numErrors,numWarnings,groups:s.children.length,solids,triangles,maxError,bytes:raw.length}
  console.log(ed,summary[ed])
}
await writeFile(join(dir,'glb-check.json'),JSON.stringify(summary,null,2))
