import {build} from '../../festival/node_modules/esbuild/lib/main.js'
import {openSet} from '../../festival/browser.mjs'
import {mkdirSync,copyFileSync,writeFileSync,readFileSync,existsSync,renameSync} from 'node:fs'
import {resolve} from 'node:path'

const args=process.argv.slice(2),test=args[0]==='test'
import {jury,mesh,out} from './editie.mjs'
const dir=out+(test?'/stills':'/scene')
mkdirSync(dir,{recursive:true})
const bundle=await build({entryPoints:['regie.js'],bundle:true,format:'iife',target:'es2022',write:false,
 nodePaths:[resolve('../../festival/node_modules')],legalComments:'inline',plugins:[{name:'focus',setup(b){
 b.onLoad({filter:/sectors\/crowd\/index\.js$/},({path})=>({contents:readFileSync(path,'utf8').replace('const layout=zones(rng)','const layout=zones(rng);layout[0].people=layout[0].people.filter(p=>Math.hypot(p.x-38,p.z-35)>1.86)')}))
 b.onLoad({filter:/festival\/light\.js$/},({path})=>({contents:readFileSync(path,'utf8')
  .replace('uniform float power,exposure;',`uniform float power,exposure,focus;
  vec3 bokeh(vec3 sharp){
    float z=-positionAt(v).z;
    float amt=smoothstep(.04,.66,abs(z-focus)/max(.1,z));
    if(amt<.01)return sharp;
    vec3 acc=sharp;float w=1.;
    vec2 d=vec2(1.,0.);mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
    for(int i=1;i<=27;i++){
      d=turn*d;
      vec3 sampleC=texture2D(src,v+d*sqrt(float(i))*vec2(.00142,.00252)*amt).xyz;
      float weight=1.+min(3.,dot(sampleC,vec3(.44)));
      acc+=sampleC*weight;w+=weight;
    }
    return acc/w;
  }`)
  .replace('if(contact)c*=ao();','if(contact)c*=ao(); if(focus>0.)c=bokeh(c);')
  .replace('const uniforms={sunInCamera','const uniforms={focus:{value:0},sunInCamera').replace('uniforms.power.value=ramp','uniforms.focus.value=window.focal||0; uniforms.power.value=ramp')}))
 }}]})
const html=dir+'.html'
writeFileSync(html,'<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><canvas></canvas><script>window.jury='+jury+';window.mesh='+mesh+';/*'+readFileSync('../../festival/node_modules/three/LICENSE','utf8')+'*/\n'+bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
const {browser,page,errors}=await openSet(test?1024:1920,test?576:1080,html)
try{
const frames=test?args.slice(1).map(t=>Math.round(t*24)):Array.from({length:Math.round((+args[1]-args[0])*24)},(_,i)=>i+Math.round(args[0]*24))
let m=Date.now(),done=0
for(const i of frames){
 const name=dir+'/'+String(i).padStart(4,'0'),f=name+'.jpg'
 if(!test&&existsSync(f)&&existsSync(name+'.json')&&!args.includes('again'))continue
 // Pot fi reutilizate numai cadrele 3D comune, înainte de montaj și text.
 if(mesh&&!test&&args.includes('--reuse')){
   const src=i<348||i>=1164?i:i>=420&&i<528?i-72:null
   const ref='build/juriu/scene/'+String(src).padStart(4,'0')
   if(src!==null&&existsSync(ref+'.jpg')&&existsSync(ref+'.json')){
     for(const ext of ['.jpg','.json'])copyFileSync(ref+ext,name+ext)
     continue
   }
 }
 // Reluarea gestului pe ecranul dispeceratului folosește chiar secvența 3D anterioară.
 if(jury&&!mesh&&i>=44.5*24&&i<47.25*24){
   const f='build/juriu/scene/'+String(i-7*24).padStart(4,'0')+'.jpg'
   const src=existsSync(f)?f:'build/scene/'+String(i+12*24).padStart(4,'0')+'.jpg'
   if(!test&&!existsSync(f))throw Error('Randează mai întâi gestul din secvența 37,5–40,25 s')
   await page.evaluate(async data=>{
    window.replay??=new Image()
    window.replay.src='data:image/jpeg;base64,'+data
    await window.replay.decode()
   },readFileSync(src).toString('base64'))
 }
 const {data,markers}=await page.evaluate(i=>window.cadre(i/24),i)
 if(errors.length||data.length<9000)throw Error('Cadru incomplet '+i+' '+errors.join(' '))
 writeFileSync(f+'.part',Buffer.from(data,'base64'));renameSync(f+'.part',f)
 writeFileSync(name+'.json',JSON.stringify(markers))
 done++;if(test||done%72===1)console.log(i,(i/24).toFixed(2),Math.round((Date.now()-m)/100)/10)
}
}finally{await browser.close()}
