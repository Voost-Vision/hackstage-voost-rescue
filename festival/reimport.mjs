import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

mkdirSync('build',{recursive:true});
if(!process.argv.includes('--prepared')){
  const {build}=await import('esbuild');
  await build({stdin:{contents:`
    import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
    import {Box3} from 'three';
    window.reimport=async file=>{
      const {scene}=await new GLTFLoader().parseAsync(await file.arrayBuffer(),'');
      scene.updateMatrixWorld(true);
      const bounds=new Box3().setFromObject(scene);
      let meshes=0,instances=0,invalid=0,materials=new Set();
      scene.traverse(o=>{
        if(!o.isMesh)return;
        meshes++;
        materials.add(o.material);
        if(o.isInstancedMesh){
          instances+=o.count;
          if(o.instanceMatrix.count!==o.count || !o.instanceMatrix.array.every(Number.isFinite))invalid++;
          if(o.instanceColor&&o.instanceColor.count!==o.count)invalid++;
        }
        if(!o.matrixWorld.elements.every(Number.isFinite))invalid++;
      });
      return {meshes,instances,invalid,materials:materials.size,bounds:[...bounds.min.toArray(),...bounds.max.toArray()]};
    };`,resolveDir:process.cwd()},bundle:true,format:'iife',minify:true,outfile:'build/loader.js'});
}
if(!process.argv.includes('--bundle')){
  const executablePath=process.env.CHROME || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/google-chrome');
  const browser=await chromium.launch({executablePath,headless:true,args:['--disable-background-networking']});
  try{
    const page=await browser.newPage({offline:true});
    await page.setContent('<input type=file>');
    await page.addScriptTag({path:'build/loader.js'});
    const record={};
    for(const name of ['decor','parc']){
      const path='build/'+name+'.glb',bytes=readFileSync(path);
      const data=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
      assert.ok(data.nodes.some(n=>n.name==='Muzeul Planetelor')===(name==='parc'));
      assert.ok(data.nodes.some(n=>n.name==='Scena principală')===(name==='decor'));
      assert.ok(!data.nodes.some(n=>n.name==='Cortul circular'||n.name==='Figurație'));
      assert.ok(data.scenes[0].name.includes('Exercițiu'));
      assert.ok(data.scenes[0].extras.atribuire.includes('WorldCover'));
      assert.ok(data.images.every(i=>i.bufferView!==undefined));
      let count=0;
      for(const node of data.nodes){
        const attrs=node.extensions?.EXT_mesh_gpu_instancing?.attributes;
        if(!attrs)continue;
        const sizes=Object.values(attrs).map(i=>data.accessors[i].count);
        assert.equal(new Set(sizes).size,1);
        count+=sizes[0];
      }
      await page.setInputFiles('input',path);
      const res=await page.locator('input').evaluate(input=>window.reimport(input.files[0]));
      assert.equal(res.invalid,0);
      assert.ok(res.meshes>=100 && res.instances>1000);
      assert.equal(res.instances,count);
      assert.ok(res.bounds.every(Number.isFinite));
      console.log(name,res);
      record[name]=res;
    }
    writeFileSync('build/reimport.json',JSON.stringify(record,null,2));
  }finally{await browser.close()}
}
