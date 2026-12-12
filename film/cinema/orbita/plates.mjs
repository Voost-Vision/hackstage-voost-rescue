import {readFileSync as read, writeFileSync as write,existsSync,mkdirSync,renameSync} from 'node:fs';
import {createRequire} from 'node:module';
import {shot,stills} from './camera.mjs';
import {openSet} from '../build/orbita/festival/browser.mjs';
import {resolve} from 'node:path';

const dir=resolve('build/orbita/festival');
const {build}=createRequire(dir+'/package.json')('esbuild');
const names=['terrain','edge','main','arena','street','rides','crowd','commons','gate'];
const source=names.map(n=>"import {create as "+n+"} from './"+(n==='commons'||n==='gate'?n:'sectors/'+n+'/index')+".js';").join('\n')
  +"\nimport {start} from './studio.js';start({"+names.join(',')+"});";
// Expunem exclusiv imaginea intermediară a camerei. Marcajul filmului se aplică la montaj.
const renderOnly={name:'camera',setup(b){
  b.onLoad({filter:/\/studio\.js$/},args=>{
    const original=read(args.path,'utf8');
    const before="return photo().toDataURL('image/jpeg',.955)";
    if(!original.includes(before))throw Error('Interfața studioului s-a schimbat.');
    return {contents:original.replace(before,"frame(); return canvas.toDataURL('image/jpeg',.981)")};
  });
}};
const result=await build({stdin:{contents:source,resolveDir:dir},bundle:true,format:'iife',target:'es2022',
  charset:'utf8',minify:true,legalComments:'inline',write:false,plugins:[renderOnly]});
const script='/*\n'+read(dir+'/node_modules/three/LICENSE','utf8')+'\n*/\n'+result.outputFiles[0].text;
const html=read(dir+'/studio.html','utf8').replace('/* STYLE */',()=>read(dir+'/studio.css','utf8'))
  .replace('/* LOGIC */',()=>script.replaceAll('</script','<\\/script'));
write('build/orbita/set.html',html);
const plates='build/orbita/plates';
mkdirSync(plates,{recursive:true});
const {browser,page,errors}=await openSet(1920,1080,'build/orbita/set.html');
try {
  const start=Date.now();
  const frames=process.argv.includes('--stills')?stills:Array.from({length:1056},(_,i)=>i);
  let count=0;
  for(const i of frames){
    const dest=plates+'/'+i+'.jpg';
    if(existsSync(dest)&&!process.argv.includes('--force'))continue;
    const t=i/24;
    const options={shot:shot(t),t:7+t,params:{quality:'low',night:.945,haze:.65,exposure:1.13,crowd:1,edition:'festival'}};
    const image=await page.evaluate(opts=>window.film.frame(opts),options);
    if(errors.length||image.length<10000)throw Error(JSON.stringify(errors));
    write(dest+'.tmp',Buffer.from(image,'base64'));
    renameSync(dest+'.tmp',dest);
    count++;
    if(count%48===0||count===1||count===frames.length) console.log(i,'cadre noi',count,'timp (s)',(Date.now()-start)/1000);
  }
  const {triangles,objects,failures}=await page.evaluate(()=>window.film.inspect());
  if(failures.length)throw Error(JSON.stringify(failures));
  console.log({triangles,objects,failures});
}finally{await browser.close()}
