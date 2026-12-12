import {sunPosition} from './soare.js';
import {lightMeter} from './fotometrie.js';
import {cameraMatrix,cameras,flight,mark,matchAspect,guides,stations} from './perspectiva.js';
import {markers} from './labels.js';
import {houseLights,spill} from './effects.js';
import {bearing} from './geo.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {studio} from './light.js';
import {observation} from './observations.js';
import {views,tour,walk,pathAt,places,circuit,coast,detailsTour} from './paths.js';
import {download,makeGLB,printFrame} from './exports.js';
import {exercise} from './exercitiu/index.js';

const $=id=>document.getElementById(id);
const $$=s=>[...document.querySelectorAll(s)];
const clamp=T.MathUtils.clamp;
const rad=T.MathUtils.degToRad;
const V=T.Vector3;
const labels={terrain:'Teren',edge:'Perimetru',main:'Scenă mare',arena:'Arenă',street:'Promenadă',rides:'Atracții',crowd:'Figurație',gate:'Portal fictiv',commons:'Spații comune'};
const capture=new URLSearchParams(location.search).has('capture');
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function button(parent,label,fn) {
  const b=document.createElement('button');b.textContent=label;b.onclick=fn;$(parent).appendChild(b);return b;
}
let notifyTimer;
function notify(s){
  $('note').textContent=s;$('note').hidden=false;
  clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>$('note').hidden=true,3200);
}
function tab(name){
  $$('[data-tab]').forEach(el=>{
    const yes=el.dataset.tab===name;
    el.classList.toggle('selected',yes);
    $(el.dataset.tab).hidden=!yes;
  });
  $('scroll').scrollTop=0;
}
function slider(parent,name,min,max,step,get,set,format=String){
  const label=document.createElement('label'),out=document.createElement('output'),input=document.createElement('input');
  label.className='param';label.append(name,out,input);$(parent).append(label);
  Object.assign(input,{type:'range',min,max,step});
  function sync(){input.value=get();out.textContent=format(get())}
  input.oninput=()=>{set(+input.value);sync()};
  sync();return sync;
}
export function start(modules,openings) {
  const canvas=$('view');
  let renderer;
  try {renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'})}
  catch(e){$('loading').textContent='Este necesar WebGL 2. Deschide fișierul în Chrome cu accelerarea grafică activată.';throw e}
  renderer.info.autoReset=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,16/9,.16,8500);
  const controls=new OrbitControls(camera,canvas);
  controls.mouseButtons.RIGHT=null;
  controls.maxDistance=5500;controls.minDistance=.8;
  controls.zoomToCursor=true;controls.maxPolarAngle=Math.PI*.94;
  const state={camera,lamps:1,night:.45,azimuth:0,haze:.78,exposure:1,quality:'high',crowd:.6,edition:'festival'};
  const draw=studio(renderer,scene,camera,random(12));
  const roots={},changes=[],entries=[],ticks=[],enabled={};
  let roll=0,onFlight=false;
  let timer=2,progress=0,playing=false,paused=false,duration=16,shots=[],recorder=null;
  const keys=new Set();
  let crowdSnapshot=()=>[];
  for(const [id,create] of Object.entries(modules)){
    const root=new T.Group();
    root.name=labels[id];scene.add(root);roots[id]=root;
    enabled[id]=id!=='gate';
    const edit=(label,node)=>{
      const key=id+'-'+entries.filter(e=>e.id===id).length;
      node.name=label;
      const e={key,id,node,label,base:node.position.clone(),yaw:node.rotation.y,shown:node.visible};
      entries.push(e);
      $('object').add(new Option(labels[id]+' · '+label,key));
    };
    const update=create({root,edit,rng:random(id.split('').reduce((n,c)=>n*31+c.charCodeAt(0),11)),
      participantSource:fn=>{crowdSnapshot=fn}});
    ticks.push(t=>{root.visible=enabled[id] && (id!=='main'||state.edition==='festival') && (id!=='crowd'||state.crowd>0);
      if(root.visible)update?.(t,state)});
    const label=document.createElement('label'),box=document.createElement('input');
    box.type='checkbox';box.checked=true;
    box.onchange=()=>{enabled[id]=box.checked;redraw()};
    changes.push(()=>box.checked=enabled[id]);
    label.append(box,labels[id]);$('layers').append(label);
  }
  ticks.push(houseLights(roots.crowd),spill(scene,entries));
  const paintControl=guides(canvas,roots.commons);
  function redraw(){renderer.shadowMap.needsUpdate=true}
  function resize(){
    const w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight);
    const scale=capture?1:Math.min(devicePixelRatio,(state.quality==='high'?1920:1080)/w,1.5);
    renderer.setSize(Math.max(2,Math.round(w*scale)),Math.max(2,Math.round(h*scale)),false);
    camera.aspect=w/h;
    const key=$('places').value;
    if(['martor','nocturna','fileu','apus'].includes(key))pose(matchAspect(locations.get(key).shot,camera.aspect));
    else if(onFlight)pose(matchAspect(pathAt(flight,progress),camera.aspect));
    camera.updateProjectionMatrix();redraw();
  }
  const formatM=x=>x.toFixed(1).replace('.',',')+' m';
  const percent=x=>Math.round(x*100)+' %';
  const deg=x=>Math.round(x)+'°';
  function pose(a){
    if(!a)return;
    camera.position.fromArray(a);controls.target.fromArray(a,3);
    roll=a[7]??0;camera.fov=a[6];camera.updateProjectionMatrix();controls.update();
  }
  function current(){return [...camera.position.toArray(),...controls.target.toArray(),camera.fov,...(roll?[roll]:[])]}
  function route(){return {tour,walk,circuit,coast,detailsTour,flight,mine:shots}[$('sequence').value]}
  const locations=new Map();
  for(const [label,list] of places){
    const group=document.createElement('optgroup');group.label=label;
    for(const [key,title,shot,edition] of list){
      group.append(new Option(title,key));
      locations.set(key,{shot,edition});
    }
    $('places').append(group);
  }
  const names=markers(canvas,entries,visit);
  function visit(key){
    const location=locations.get(key);
    if(!location)return;
    stop();
    if(location.edition)state.edition=location.edition;
    if(state.edition==='festival'&&$('sequence').value==='flight'){
      $('sequence').value='tour';duration=16;progress=0;
      $('scrub').value=0;$('clock').textContent='0,0';
    }
    if(['sport','terenuri','martor','nocturna','fileu'].includes(key)){enabled.gate=false;enabled.commons=true}
    if(key==='apus'){
      state.night=.45;state.azimuth=0;state.haze=.42;state.exposure=1;
      state.crowd=.72;enabled.gate=false;enabled.commons=true;
    }
    if(['nocturna','fileu'].includes(key)){
      state.night=1;state.haze=.32;state.lamps=1;state.exposure=1;
      $('photometry').open=true;
    }
    if(key==='martor'){
      $('sequence').value='flight';duration=32;progress=mark;locateStation();$('scrub').value=progress;
      $('clock').textContent=(duration*progress).toFixed(1).replace('.',',');
      state.night=.45;state.haze=.42;state.azimuth=0;
    }
    const shot=location.shot.slice();
    if(['martor','nocturna','fileu','apus'].includes(key))shot[6]=matchAspect(shot,camera.aspect)[6];
    else if(camera.aspect<1){
      // Pe telefon lărgim câmpul vizual pentru a păstra ambele aripi ale scenei.
      shot[6]=Math.min(89,2*Math.atan(Math.tan(rad(shot[6]/2))/camera.aspect)*180/Math.PI);
      if(['ansamblu','plan','nord'].includes(key)){
        for(let i=0;i<3;i++)shot[i]=shot[i+3]+(shot[i]-shot[i+3])*Math.max(1,.72/camera.aspect);
      }
    }
    names.show(['ansamblu','plan','nord','festival','parc'].includes(key));
    pose(shot);$('places').value=key;sync();redraw();canvas.focus();
  }
  $('places').onchange=()=>visit($('places').value);
  function stop(){
    playing=false;onFlight=false;$('places').value='';$('play').textContent='▶';$('play').title='Redă traseul';
    $$('#views button').forEach(b=>b.classList.remove('selected'));
  }
  function seek(t){
    progress=clamp(t,0,1);
    const selected=route(),shot=pathAt(selected,progress);
    onFlight=selected===flight;
    if(onFlight){enabled.gate=false;state.edition='park';pose(matchAspect(shot,camera.aspect));locateStation()}
    else pose(shot);$('scrub').value=progress;
    $('clock').textContent=(duration*progress).toFixed(1).replace('.',',');
  }
  for(const [i,c] of cameras.entries()){
    const moment=(c.frame/30).toFixed(2).replace('.',',');
    $('station').add(new Option(String(i+1).padStart(2,'0')+' / 48 · '+moment+' s'+(stations[i]===mark?' · martor':''),String(i)));
  }
  function locateStation(){
    const i=stations.reduce((a,t,i)=>Math.abs(t-progress)<Math.abs(stations[a]-progress)?i:a,0);
    if($('station').selectedIndex!==i)$('station').selectedIndex=i;
    $('prevStation').disabled=i===0;
    $('nextStation').disabled=i===stations.length-1;
  }
  function setStation(i){
    if(i<0||i>=stations.length)return;
    const orbit=$('sequence').value==='flight';
    stop();names.show(false);
    if(!orbit){duration=32;state.night=.45;state.haze=.42;state.azimuth=0}
    $('sequence').value='flight';
    enabled.commons=true;
    seek(stations[i]);sync();redraw();
    if(stations[i]===mark)$('places').value='martor';
  }
  $('station').onchange=()=>setStation($('station').selectedIndex);
  $('prevStation').onclick=()=>setStation($('station').selectedIndex-1);
  $('nextStation').onclick=()=>setStation($('station').selectedIndex+1);
  locateStation();
  function play(){
    if(playing){stop();return}
    names.show(false);
    if(route().length<2){notify('Memorează întâi cel puțin două cadre.');return}
    stop();if(progress>=1)progress=0;
    seek(progress);sync();playing=true;$('play').textContent='Ⅱ';$('play').title='Oprește traseul';
  }
  function place(name){
    stop();if(name==='Scenă')state.edition='festival';names.show(name==='Nord');if(name==='Portal'||name==='Sport')enabled.gate=name==='Portal';pose(views[name]);$('views').querySelectorAll('button').forEach(b=>b.classList.toggle('selected',b.textContent===name));
    sync();redraw();
  }
  for(const name of Object.keys(views))button('views',name,()=>place(name));
  function updateSun(){
    const pos=sunPosition(state.night,state.azimuth);
    $('sunProfile').textContent=pos.height>0?'Soare · azimut '+pos.azimuth.toFixed(1).replace('.',',')+'° · înălțime '+pos.height.toFixed(1).replace('.',',')+'°':'Soarele este sub orizont';
  }
  function adjustNight(n){
    state.night=n;updateMeter();updateSun();
    $$('[data-n]').forEach(b=>b.classList.toggle('selected',+b.dataset.n===n));
  }
  $$('[data-n]').forEach(b=>b.onclick=()=>{adjustNight(+b.dataset.n);sync()});
  $$('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
  function field(parent,id,name,min,max,step,format,fn=v=>state[id]=v){
    changes.push(slider(parent,name,min,max,step,()=>state[id],fn,format));
  }
  field('skyParams','night','Întuneric',0,1,.01,percent,adjustNight);
  field('skyParams','azimuth','Rotire soare',-180,180,1,deg,v=>{state.azimuth=v;updateSun()});
  field('skyParams','exposure','Expunere',.3,2,.01,percent);
  field('skyParams','haze','Ceață',0,2,.01,percent);
  const meter=lightMeter($('profile'),$('lampLevel'));
  function updateMeter(){if($('photometry').open)meter(state)}
  changes.push(updateMeter);
  $('photometry').ontoggle=updateMeter;
  $('closeUp').onclick=()=>visit('fileu');
  $('courtView').onclick=()=>visit('nocturna');
  field('power','lamps','Proiectoare terenuri',0,2,.01,percent,v=>{state.lamps=v;updateMeter()});
  field('people','crowd','Densitate',0,1,.01,percent);
  changes.push(slider('optics','Unghi vertical',20,110,1,()=>camera.fov,v=>{stop();camera.fov=v;camera.updateProjectionMatrix()},deg));
  changes.push(slider('optics','Înclinare laterală',-15,15,.1,()=>roll,v=>{stop();roll=v},v=>v.toFixed(1).replace('.',',')+'°'));
  $('checkFrame').onclick=()=>visit('martor');
  $('resetRoll').onclick=()=>{stop();roll=0;sync()};
  changes.push(slider('seconds','Durată',4,90,1,()=>duration,v=>{duration=v;$('end').textContent=v+' s'},v=>v+' s'));
  function sync(){
    changes.forEach(update=>update());adjustNight(state.night);
    $('currentEdition').textContent=state.edition==='festival'?'Festival 2026':'Parc 2026';
    $('quality').value=state.quality;$('edition').value=state.edition;$('end').textContent=duration+' s';
  }
  $('empty').onclick=()=>{state.crowd=0;sync()};
  $('full').onclick=()=>{state.crowd=1;sync()};
  $('edition').onchange=()=>{const key=$('places').value;
    state.edition=$('edition').value;
    if(state.edition==='festival'&&$('sequence').value==='flight'){stop();$('sequence').value='tour';duration=16;seek(0)}
    const other={main:'planete',planete:'main',central:'essence',essence:'central',festival:'parc',parc:'festival'};
    if(locations.get(key)?.edition)visit(other[key]||'festival');
    else{sync();redraw()}};
  $('quality').onchange=()=>{state.quality=$('quality').value;resize()};
  $('play').onclick=play;
  $('sequence').onchange=()=>{stop();
    const length={flight:32,detailsTour:36,circuit:56,coast:78,tour:16,walk:9}[$('sequence').value];
    if(length)duration=length;
    seek(0);sync()};
  $('scrub').oninput=()=>{stop();seek(+$('scrub').value);sync()};
  $('freeze').onclick=()=>{paused=!paused;$('freeze').textContent=paused?'Animă decor':'Pauză decor'};
  function eye(h) {
    stop();const d=camera.getWorldDirection(new V());d.y=h>4?-.6:0;
    if(d.length()<.05)d.z=-1;
    camera.position.y=h;controls.target.copy(camera.position).addScaledVector(d.normalize(),h>4?160:28);controls.update();
  }
  $('eye').onclick=()=>eye(1.7);$('fly').onclick=()=>eye(90);
  function showShots(){
    $('shots').replaceChildren();
    shots.forEach((s,i)=>{
      const row=document.createElement('div');row.className='row';row.id='s'+i;$('shots').append(row);
      button(row.id,'Cadru '+(i+1)+' · '+formatM(s[1]),()=>{stop();pose(s);sync()});
      button(row.id,'↑',()=>{[shots[i],shots[i-1]]=[shots[i-1],s];stop();showShots()}).disabled=i===0;
      button(row.id,'×',()=>{stop();shots.splice(i,1);showShots()}).title='Șterge cadrul';
    });
  }
  $('saveShot').onclick=()=>{
    stop();if(shots.length>=80){notify('Traseul are deja 80 de cadre.');return}
    shots.push(current());$('sequence').value='mine';showShots();progress=0;$('clock').textContent='0,0';$('scrub').value=0;
  };
  function selected(){return entries[$('object').selectedIndex]}
  function transform(){
    const e=selected();
    $('transform').replaceChildren();
    if(!e)return;
    const {node,base}=e;
    $('hide').textContent=node.visible?'Ascunde':'Arată';
    for(const [axis,label] of [['x','X · transversal'],['y','Y · sus'],['z','Z · longitudinal']])
      slider('transform',label,axis==='y'?-5:-150,axis==='y'?60:150,.1,()=>node.position[axis]-base[axis],
        v=>{node.position[axis]=base[axis]+v;redraw()},formatM);
    slider('transform','Rotire',-180,180,1,()=>T.MathUtils.radToDeg(node.rotation.y-e.yaw),v=>{node.rotation.y=e.yaw+rad(v);redraw()},deg);
  }
  $('object').onchange=transform;
  $('hide').onclick=()=>{const {node}=selected();node.visible=!node.visible;transform();redraw()};
  $('undo').onclick=()=>{
    const e=selected();e.node.position.copy(e.base);e.node.rotation.y=e.yaw;e.node.visible=e.shown;transform();redraw();
  };
  $('focus').onclick=()=>{
    stop();const e=selected();
    for(let o=e.node;o;o=o.parent)if(!o.visible){notify('Piesa este ascunsă în configurația curentă.');return}
    const sphere=new T.Box3().setFromObject(e.node).getBoundingSphere(new T.Sphere());
    const r=Math.max(4,sphere.radius*1.28/Math.sin(rad(camera.fov/2)));
    controls.target.copy(sphere.center);camera.position.copy(controls.target).addScaledVector(new V(.45,.32,-1).normalize(),r);controls.update();
  };
  function clean(on){document.body.classList.toggle('clean',on);canvas.focus();resize()}
  $('panel').onclick=()=>{document.body.classList.toggle('collapsed');resize()};
  $('clean').onclick=()=>clean(true);
  $('guide').onclick=()=>{
    const list=$('places');
    $('observedTitle').textContent=list.value?list.selectedOptions[0].textContent:'Precizia reconstrucției';
    $('observedBody').textContent=observation(list.value);
    $('manual').showModal();$('manual').scrollTop=0;
  };
  $('close').onclick=()=>$('manual').close();
  canvas.ondblclick=ev=>{
    if(sos.live)return;
    if(document.body.classList.contains('clean')){clean(false);return}
    const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(2*(ev.clientX-rect.left)/rect.width-1,1-2*(ev.clientY-rect.top)/rect.height),camera);
    const valid=entries.filter(e=>{for(let o=e.node;o;o=o.parent)if(!o.visible)return false;return true});
    const hit=ray.intersectObjects(valid.map(e=>e.node),true)[0];
    if(!hit)return;
    for(let o=hit.object;o;o=o.parent){
      const item=valid.find(e=>e.node===o);
      if(item){$('object').value=item.key;transform();tab('set');document.body.classList.remove('collapsed');resize();break}
    }
  };
  controls.addEventListener('start',stop);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointermove',ev=>{
    if(ev.buttons!==2)return;
    stop();
    const d=controls.target.clone().sub(camera.position),p=new T.Spherical().setFromVector3(d);
    p.theta-=ev.movementX*.004;p.phi=clamp(p.phi+ev.movementY*.004,.05,Math.PI-.05);
    controls.target.copy(camera.position).add(d.setFromSpherical(p));controls.update();
  });
  window.addEventListener('blur',()=>keys.clear());
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||$('manual').open)return;
    if(sos.live){
      if(e.code==='Escape'){sos.escape();return}
      if(e.code==='Space'||e.code==='KeyF'||e.target.matches('button,input,select,summary'))return;
    }
    if(e.code==='Escape'){clean(false);return}
    if(e.code==='KeyF'){
      e.preventDefault();
      if(!e.repeat)clean(!document.body.classList.contains('clean'));
      return;
    }
    if(e.target.matches('input,select') && !document.body.classList.contains('clean'))return;
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)play()}
    if(/^Key[WASDEQ]$/.test(e.code))stop();
    keys.add(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  function move(dt){
    if(!keys.size)return;
    const a=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),b=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    const up=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
    const f=camera.getWorldDirection(new V());f.y=0;f.normalize();
    const step=f.clone().multiplyScalar(a).addScaledVector(new V(-f.z,0,f.x),b);step.y=up;
    step.normalize().multiplyScalar((keys.has('ShiftLeft')||keys.has('ShiftRight')?43:camera.position.y>20?11:3.7)*dt);
    camera.position.add(step);controls.target.add(step);controls.update();
  }
  function serialize(){
    const {camera:_,prop:derived,grade:internalGrade,...settings}=state;
    return {format:'Voost Rescue Mesh · Exercițiu · Reconstrucție 3D',version:1,settings,enabled:{...enabled},
      time:timer,camera:current(),sequence:$('sequence').value,duration,shots:shots.slice(),
      objects:entries.map(({key,node,base,yaw})=>({key,position:node.position.clone().sub(base).toArray(),angle:node.rotation.y-yaw,visible:node.visible}))};
  }
  function restore(json){
    const data=JSON.parse(json),s={lamps:1,...data.settings};
    // Verificăm ordinea celor 69, 91 sau 96 de chei ale versiunilor vechi.
    // Numai piesele introduse ulterior primesc transformările de bază.
    if([69,91,96].includes(data.objects?.length)&&entries.length>data.objects.length){
      const counts={terrain:6,edge:4,main:11,arena:7,street:18,rides:9,crowd:5,commons:8,gate:1};
      if(data.objects.length===91)Object.assign(counts,{street:24,crowd:10,commons:19});
      if(data.objects.length===96)Object.assign(counts,{street:24,crowd:13,commons:21});
      const keys=Object.entries(counts).flatMap(([name,n])=>Array.from({length:n},(_,i)=>name+'-'+i));
      if(!keys.every((k,i)=>data.objects[i]?.key===k))throw Error('Inventar de decor incompatibil');
      const old=new Map(data.objects.map(o=>[o.key,o]));
      data.objects=entries.map(e=>old.get(e.key)??{key:e.key,position:[0,0,0],angle:0,visible:e.shown});
    }
    const good=(n,lo,hi)=>Number.isFinite(n)&&lo<=n&&n<=hi;
    const point=p=>Array.isArray(p)&&(p.length===7||p.length===8&&good(p[7],-15,15))&&p.slice(0,6).every(n=>good(n,-10000,10000))&&good(p[6],20,110);
    if(data.version!==1||data.format!==serialize().format||!point(data.camera)||
      !Array.isArray(data.shots)||data.shots.length>80||!data.shots.every(point)||
      !good(s.lamps,0,2)||!good(s.night,0,1)||!good(s.crowd,0,1)||!good(s.azimuth,-180,180)||!good(s.haze,0,2)||!good(s.exposure,.3,2)||
      !['festival','park'].includes(s.edition)||!['low','high'].includes(s.quality)||!['mine','walk','tour','circuit','coast','detailsTour','flight'].includes(data.sequence)||
      !good(data.duration,4,90)||!good(data.time,0,1e9)||Object.keys(enabled).some(id=>typeof data.enabled[id]!=='boolean')||
      !Array.isArray(data.objects)||data.objects.length!==entries.length||
      data.objects.some((o,i)=>o.key!==entries[i].key||typeof o.visible!=='boolean'||!good(o.angle,-3.15,3.15)||
        !Array.isArray(o.position)||o.position.length!==3||!o.position.every(n=>good(n,-151,151))))throw Error('Fișier de decor incompatibil');
    stop();names.show(false);
    for(const k of Object.keys(serialize().settings))state[k]=s[k];
    for(const id of Object.keys(enabled))enabled[id]=data.enabled[id];
    data.objects.forEach((o,i)=>{
      const e=entries[i];e.node.position.fromArray(o.position).add(e.base);e.node.rotation.y=e.yaw+o.angle;e.node.visible=o.visible;
    });
    timer=data.time;progress=0;$('scrub').value=0;$('sequence').value=data.sequence;
    $('clock').textContent='0,0';
    shots=data.shots;duration=data.duration;pose(data.camera);
    showShots();sync();transform();resize();
  }
  $('save').onclick=()=>download(JSON.stringify(serialize(),null,2),'regie-voost.json','application/json');
  $('load').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    try {
      const file=$('file').files[0];
      if(!file||file.size>2e6)throw Error();
      restore(await file.text());notify('Regia a fost încărcată.');
    }catch{notify('Fișier incompatibil. Decorul a rămas neschimbat.')}
    $('file').value='';
  };
  const still=document.createElement('canvas'),video=document.createElement('canvas');
  function frame(){
    renderer.info.reset();
    if(camera.position.y<.46){
      controls.target.y+=.46-camera.position.y;camera.position.y=.46;
    }
    // La altitudine crește precizia tamponului de adâncime pentru pavajele apropiate.
    const near=clamp((camera.position.y-38)*.06,.16,32);
    if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
    cameraMatrix(camera,controls.target,roll);
    state.prop=enabled.gate&&roots.gate?.children[0]?.visible;
    ticks.forEach(fn=>fn(timer,state));sos.paint();draw(timer,state);
    paintControl(camera,$('places').value==='martor'&&$('showControl').checked);
    if(recorder)printFrame(video,canvas,state.edition);
  }
  function photo(){
    frame();
    still.width=canvas.width;still.height=canvas.height;
    return printFrame(still,canvas,state.edition);
  }
  $('photo').onclick=()=>photo().toBlob(blob=>download(blob,'cadru-voost.png'));
  $('movie').onclick=()=>{
    if(recorder){recorder.stop();return}
    if(!window.MediaRecorder||!canvas.captureStream||!MediaRecorder.isTypeSupported('video/webm')){
      notify('Înregistrarea WebM necesită un browser compatibil.');return
    }
    video.width=canvas.width&~1;video.height=canvas.height&~1;
    const parts=[],stream=video.captureStream(30);
    recorder=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:10000000});
    recorder.ondataavailable=ev=>{if(ev.data.size)parts.push(ev.data)};
    recorder.onstop=()=>{
      stream.getTracks().forEach(t=>t.stop());recorder=null;
      $('movie').classList.remove('live');$('movie').textContent='● Video';
      download(new Blob(parts,{type:'video/webm'}),'filmare-voost.webm');
    };
    recorder.start(1000);$('movie').classList.add('live');$('movie').textContent='■ Stop';frame();
  };
  $('model').onclick=async()=>{
    const el=$('model');el.disabled=true;el.textContent='…';
    try{frame();download(await makeGLB(roots),'decor-voost.glb','model/gltf-binary')}
    catch(e){console.error(e);notify('Exportul GLB nu a reușit.')}
    finally{el.disabled=false;el.textContent='GLB'}
  };
  function status(){
    const d=camera.getWorldDirection(new V()),az=(Math.round(T.MathUtils.radToDeg(Math.atan2(d.x,-d.z))+bearing)+360)%360;
    names.paint(state);
    // Numai în plan aproape vertical. Lungimile sunt valabile în centrul
    // imaginii, pe planul platoului Y=0, pentru o cameră în perspectivă.
    const ruler=$('ruler');
    ruler.hidden=d.y>-.9999||camera.position.y<10;
    if(!ruler.hidden){
      const ppm=canvas.clientHeight/(-2*camera.position.y/d.y*Math.tan(rad(camera.fov/2)));
      const metres=[1,2,5,10,20,50,100,200,500,1000,2000].filter(x=>x*ppm<=145).at(-1)||1;
      ruler.firstChild.style.width=Math.round(metres*ppm)+'px';
      ruler.firstChild.textContent=metres+' m';
    }
    $('heading').textContent=['N','NE','E','SE','S','SV','V','NV'][Math.round(az/45)%8]+' '+az+'°';
    $('altitude').textContent='↑ '+formatM(camera.position.y);$('lens').textContent=deg(camera.fov);
  }
  function setFrame({view,t,at,params,shot,sequence}={}){
    if(params)Object.assign(state,params);
    if(sequence)$('sequence').value=sequence;
    if(t!=null)timer=t;
    if(at!=null)seek(at);
    if(view==='Portal'||view==='Sport')enabled.gate=view==='Portal';
    if(view)pose(views[view]);
    if(shot)pose(shot);
    return photo().toDataURL('image/jpeg',.955).split(',')[1];
  }
  function inspect(){
    const result={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
      objects:entries.length,sectors:{},camera:current(),failures:[]};
    for(const [id,r] of Object.entries(roots)){
      let meshes=0,instances=0;
      r.traverseVisible(o=>{
        if(!o.isMesh)return;
        meshes++;instances+=o.isInstancedMesh?o.count:1;
        if(!o.matrixWorld.elements.every(Number.isFinite)||!o.geometry.attributes.position.array.every(Number.isFinite)||
           o.isInstancedMesh&&!o.instanceMatrix.array.every(Number.isFinite))result.failures.push(id+'/'+o.name);
      });
      result.sectors[id]={meshes,instances};
    }
    return result;
  }
  const sos=exercise({canvas,scene,camera,pose,current,resize,redraw,stop,names,notify,sync,state,enabled,
    people:()=>crowdSnapshot(timer,state),recording:()=>!!recorder});
  if(capture)window.film={frame:setFrame,inspect,serialize,restore};
  canvas.addEventListener('webglcontextlost',()=>{$('loading').hidden=false;$('loading').textContent='Contextul grafic s-a oprit. Reîncarcă pagina.'});
  canvas.addEventListener('webglcontextrestored',()=>{
    try{resize();frame();$('loading').hidden=true}catch{notify('Reîncarcă pagina pentru a restabili grafica.')}
  });
  window.addEventListener('resize',resize);
  if(matchMedia('(max-width:760px)').matches){
    document.body.classList.add('collapsed');
    if(!capture)state.quality='low';
  }
  if(capture)clean(true);
  if(openings&&!capture){
    const path=location.pathname.replace(/\/$/,'');
    restore(JSON.stringify(openings[path]||openings['/']));
    if(path==='/ansamblu'){
      $('sequence').value='circuit';duration=56;state.night=.32;state.haze=.5;
      visit('ansamblu');
    }else if(path==='/statiune'){
      $('sequence').value='coast';duration=78;state.night=.24;state.haze=.41;
      visit('statiune');
    }
  }else{resize();place('Survol');transform()}
  const jump=()=>{
    if(location.hash==='#sos')return sos.open();
    if(sos.live)sos.close();
    if(location.hash==='#survol'){
      stop();names.show(false);state.night=.45;state.haze=.42;state.azimuth=0;
      state.crowd=.91;state.exposure=1;enabled.commons=true;
      $('sequence').value='flight';duration=32;seek(0);sync();redraw();return;
    }
    if(location.hash!=='#detalii')return visit(location.hash.slice(1));
    stop();names.show(false);state.edition='park';state.night=.24;state.haze=.47;
    $('sequence').value='detailsTour';duration=36;seek(0);sync();redraw();
  };
  window.addEventListener('hashchange',jump);jump();
  frame();status();$('loading').hidden=true;
  let previous=performance.now(),nextHUD=0;
  document.addEventListener('visibilitychange',()=>{previous=performance.now()});
  function loop(now){
    if(document.hidden){previous=now;requestAnimationFrame(loop);return}
    const elapsed=(now-previous)/1000;
    // Evităm redesenarea decorului la 120 Hz pe ecrane cu rată variabilă.
    if(!recorder&&!capture&&elapsed<1/60-.001){requestAnimationFrame(loop);return}
    const dt=Math.min(.4,Math.max(0,elapsed));previous=now;
    if(!paused)timer+=dt;
    move(Math.min(dt,.12));
    if(playing){seek(progress+dt/duration);if(progress>=1)stop()}
    frame();
    if(now>nextHUD){status();nextHUD=now+180}
    requestAnimationFrame(loop);
  }
  if(!capture)requestAnimationFrame(loop);
}
