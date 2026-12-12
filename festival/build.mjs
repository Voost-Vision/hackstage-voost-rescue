import {build} from 'esbuild';
import {readFileSync as read, writeFileSync as write,existsSync} from 'node:fs';
const sectors=['terrain','edge','main','arena','street','rides','crowd'];
const draft=process.argv.includes('--draft');
const modules=sectors.filter(s=>existsSync('sectors/'+s+'/index.js'));
if(!draft && modules.length!==sectors.length) throw Error('Lipsesc sectoare din decor');
const source=modules.map(s=>"import {create as "+s+"} from './sectors/"+s+"/index.js'").join('\n')
  +"\nimport {create as commons} from './commons.js'\nimport {create as gate} from './gate.js'\nimport {start} from './studio.js'\nstart({"+[...modules,'commons','gate'].join(',')+"});";
const result=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,format:'iife',target:'es2022',
  charset:'utf8',minify:true,legalComments:'inline',write:false});
const license=read('node_modules/three/LICENSE','utf8');
write(draft?'build/work.html':'index.html',read('studio.html','utf8')
  .replace('/* STYLE */',()=>read('studio.css','utf8')+'\n'+read('exercitiu/panou.css','utf8'))
  .replace('/* LOGIC */',()=>'/*\n'+license+'\n*/\n'+result.outputFiles[0].text.replace(/[ \t]+$/gm,"").replaceAll('</script','<\\/script')));
console.log('Sectoare incluse',modules.join(', '));
