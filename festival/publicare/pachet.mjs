import {readFileSync as read, writeFileSync as write, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const candidate=process.argv.includes('--candidat');
const output=resolve(root,candidate?'build/publicare/candidat':'build/publicare/site');
const file=path=>read(resolve(root,path),'utf8');
const park=JSON.parse(file('regie-parc.json'));
const walk=JSON.parse(file('regie-promenada.json'));
const festival=JSON.parse(file('regie-festival.json'));
for(const regie of [park,walk,festival])regie.settings.quality='low';
const openings={'/':park,'/festival':festival,'/promenada':walk,'/ansamblu':festival,'/statiune':festival};
const modules=['terrain','edge','main','arena','street','rides','crowd','commons','gate'];
const source=modules.map(s=>"import {create as "+s+"} from './"+(['commons','gate'].includes(s)?s:'sectors/'+s+'/index')+".js'").join('\n')
  +"\nimport {start} from './studio.js'\nstart({"+modules.join(',')+"},"+JSON.stringify(openings)+");";
const result=await build({stdin:{contents:source,resolveDir:root},bundle:true,format:'iife',target:'es2022',
  charset:'utf8',minify:true,legalComments:'inline',write:false});
const html=file('studio.html').replace('<title>', '<meta name="robots" content="noindex,nofollow,noarchive"><link rel="icon" href="data:,"><title>')
 .replace('/* STYLE */',()=>file('studio.css')+'\n'+file('exercitiu/panou.css'))
 .replace('/* LOGIC */',()=>'/*\n'+file('node_modules/three/LICENSE')+'\n*/\n'+result.outputFiles[0].text.replace(/[ \t]+$/gm,"").replaceAll('</script','<\\/script'));
for(const value of ['Exercițiu · Reconstrucție 3D','Fără date radio','WorldCover','The MIT License','Voost Rescue Mesh','NIBIRU','connect-src \'none\''])assert(html.includes(value),value);
assert(!/(?:\/home\/radu|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|sourceMappingURL|<script[^>]+src=|<iframe|<link[^>]*href="https?:|BEGIN [\w ]*PRIVATE KEY)/i.test(html));
// Numai fișierul autonom și regulile HTTP intră în lista publică.
const files={'public/_headers':file('publicare/_headers'),'wrangler.jsonc':file('publicare/wrangler.jsonc')};
for(const route of ['index','festival','promenada','descarca','ansamblu','statiune'])files['public/'+route+'.html']=html;
const approved=JSON.parse(file('publicare/aprobat.json'));
for(const [path,body] of Object.entries(files)){
  const digest=createHash('sha256').update(body).digest('hex');
  if(candidate)console.log(path,digest);
  else assert.equal(digest,approved[path],'Pachet diferit de versiunea verificată pentru '+path+' · '+digest);
}
mkdirSync(resolve(output,'public'),{recursive:true});
for(const [path,body] of Object.entries(files))write(resolve(output,path),body);
if(!candidate)for(const path of ['aprobat.json','verifica-pachet.mjs','package.json'])write(resolve(output,path),file('publicare/'+path));
console.log(candidate?'Candidat local':'Pachet static verificat',Buffer.byteLength(html),'octeți HTML');
