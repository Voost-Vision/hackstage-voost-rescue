import * as T from '../../festival/node_modules/three/build/three.module.js'
import {OrbitControls} from '../../festival/node_modules/three/examples/jsm/controls/OrbitControls.js'
import {studies,names,info,views,attachSources,paint} from './reference.mjs'
import {createGround} from './ground.mjs'
import {makeMesh} from './geometry.mjs'

const $=id=>document.getElementById(id)
const data=JSON.parse($('data').textContent)
const {parcel,project}=data
const sectors={...data.sectors,...names}
const groups=[...data.groups,...Object.entries(data.studies).flatMap(([ed,gs])=>gs.map(g=>({...g,edition:ed})))]
const study=()=>studies.includes(edition)
const map=()=>!study()||['site','zoning','bpmap','nbmap'].includes(edition)
const plot=()=>map()&&$('dtac').checked
const lot=()=>map()&&$('parcel').checked
const showOsm=()=>!study()&&$('context').checked

const fmt=(n,d=2)=>n.toLocaleString('ro-RO',{minimumFractionDigits:d,maximumFractionDigits:d})
const pressed=(id,b)=>$(id).setAttribute('aria-pressed',String(b))
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const compact=matchMedia('(max-width:820px)')
const status=$('status'), canvas=$('canvas'), view=$('view')
const ctx=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:false})
const fallback=!ctx
const scene = new T.Scene(), plan = fallback ? canvas.getContext('2d') : null
const camera = new T.OrthographicCamera(-1,1,1,-1,.1,18000)
const renderer = fallback ? null : new T.WebGLRenderer({canvas,context:ctx,antialias:true,alpha:true})
const controls=new OrbitControls(camera,canvas)
const projector=new T.Raycaster(), ground=new T.Plane(new T.Vector3(0,1,0),0)
const world=new T.Group(), marks=new T.Group()
const v=(x,y,z)=>new T.Vector3(x,y,z)
const objects=new Map(),disabled=new Set(),expanded=new Set()
let edition=['park',...studies].includes(location.hash.slice(1))?location.hash.slice(1):'festival',selected=null,isolated=false
let topView=fallback, measuring=false, points=[], down, queued=false, w,h, dpi, labels=[]
const satellite=new Image()
satellite.onload=frame
satellite.src=data.satellite.image
const showSat=()=>map()&&topView&&!isolated&&$('sat').checked
let hasShadows=true
const shade=new T.DirectionalLight(0xfff3d9,2.1)
const px=()=>w*camera.zoom/(camera.right-camera.left)
const background=()=>map()&&!isolated?$('groundSource').value:'none'
const geoLayer=()=>background()!=='none'
const substitute=g=>geoLayer()&&(g.sector==='coast'||g.id.endsWith('dtac-contur'))
const visible=g=>!substitute(g)&&active(g)&&!disabled.has(g.sector)&&(!isolated||g===selected)
const active=g=>(g.edition==='both'&&!study())||g.edition===edition
const tag=g=>['nbmap','bpmap','markers','fronturi','activitati'].includes(g.sector)?'Hartă ilustrată':['plaza','garden'].includes(g.sector)?'Studiu optic':g.sector==='zoning'?'Interpretare PUZ':g.sector==='project'?'Plan DTAC':g.sector==='mapping'?'Surse cartografice':g.sector==='catalog'?'Volum echivalent':g.sector==='retail'?'Studiu de formă':g.confidence==='photo'?'Suport vizual':'Estimare'
const theme=g=>g.sector==='coast'||g.bounds[5]<.1?'#ced6d2':g.confidence==='photo'?'#19a58f':'#e0ae6a'
const baseColor=g=>g.sector==='coast'?'#6a979e':g.parts[0].color

function sidebar(show){
  $('sidebar').hidden=!show
  $('show').hidden=show
}
function square(x,y){
  const q=v(x,0,-y).project(camera)
  return [(1+q.x)*w/2,(1-q.y)*h/2]
}
function pointer(e){
  const r=canvas.getBoundingClientRect()
  projector.setFromCamera(new T.Vector2((e.clientX-r.left)/w*2-1,1-(e.clientY-r.top)/h*2),camera)
  return projector.ray.intersectPlane(ground,v(0,0,0))
}
const online=location.protocol==='https:'
const groundCanvas=$('ground')
const drawGround=createGround(groundCanvas,data,state=>{
  $('mapStamp').dataset.state=state
  $('mapState').textContent=state==='loading'?'Se încarcă…':state==='error'?'Imagine indisponibilă · schimbă fundalul':''
})
const isPark=()=>['park','nbmap'].includes(edition)
function mapOptions(open){
  $('mapOptions').hidden=!open
  $('groundButton').setAttribute('aria-expanded',String(open))
}
function syncGround(){
  const mode=background(),active=geoLayer()
  const card=data.registration[['festival','bpmap'].includes(edition)?'bpmap':'nbmap'].image
  const label={osm:['© OpenStreetMap contributors',data.osm.license],official:['© '+card.title+' · hartă ilustrată',card.url],
    satellite:['Copernicus Sentinel-2B · 10.07.2026 · 10 m/px',data.satellite.catalog]}[mode]
  $('groundButton').hidden=!map()||isolated
  if($('groundButton').hidden)mapOptions(false)
  $('studio').hidden=!online
  $('studio').href=isPark()?'/parc':'/'
  $('groundSource').querySelector('[value=official]').textContent='Harta '+card.title+' · 2026'
  $('layoutRow').hidden=!['festival','park','bpmap','nbmap'].includes(edition)
  $('layout').value=study()?'placed':'complete'
  $('fadeRow').hidden=!active
  $('backgroundNote').textContent=active?'Poziții estimate. Fundalul înlocuiește relieful convențional.':
    online?'Alege o hartă pentru a o afișa sub construcții.':'În fișierul local este disponibilă imaginea Sentinel.'
  if(active){
    $('attribution').textContent=label[0]
    $('attribution').href=label[1]
  }
  $('mapStamp').hidden=groundCanvas.hidden=!active
  document.body.toggleAttribute('data-ground',active)
  pressed('groundButton',active)
  scene.background=active?null:new T.Color('#e3ebe7')
  $('fadeValue').textContent=$('fade').value+'%'
  canvas.style.opacity=active?String(Number($('fade').value)/100):'1'
}
function selectBackground(){
  $('sat').checked=false
  if(selected&&substitute(selected)){selected=null;details()}
  updateWorld();list()
  if(geoLayer()&&!topView)home()
}
function setupMap(){
  const source=$('groundSource')
  for(const opt of source.options)if(['osm','official'].includes(opt.value))opt.disabled=!online
  const value=new URLSearchParams(location.search).get('fundal')
  if([...source.options].some(o=>o.value===value&&!o.disabled))source.value=value
  $('groundButton').onclick=()=>mapOptions($('mapOptions').hidden)
  $('dismissMap').onclick=()=>mapOptions(false)
  $('layout').onchange=()=>{
    const full=$('layout').value==='complete',flat=topView
    season(isPark()?(full?'park':'nbmap'):(full?'festival':'bpmap'))
    changeView(flat);home()
  }
  source.onchange=selectBackground
  $('fade').oninput=()=>{syncGround();frame()}
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#mapOptions,#groundButton'))mapOptions(false)
  })
}
function frame(){
  if(queued)return
  queued=true
  requestAnimationFrame(()=>{
    queued=false
    camera.updateMatrixWorld()
    if(!groundCanvas.hidden||groundCanvas.dataset.shown){
      drawGround({mode:background(),edition,width:w,height:h,dpi,project:square})
      if(geoLayer())groundCanvas.dataset.shown='1'
      else delete groundCanvas.dataset.shown
    }
    if(fallback) drawFlat()
    else renderer.render(scene,camera)
    $('mixToggle').hidden=!showSat()
    const over=topView&&!$('checkToggle').hidden&&$('outside').checked?groups.filter(visible).map(g=>data.placement[g.id]).filter(d=>d?.fraction>0):[]
    paint({over,sat:showSat()?satellite:null,alpha:Number($('mix').value)/100,canvas:$('annot'),w,h,dpi,camera,edition,data,selected,showPlot:plot(),showParcel:lot(),osm:showOsm(),px:px(),flat:topView,isolated})
    const a=data.geodesy.bearing_deg*Math.PI/180
    const n=v(-Math.sin(a),0,-Math.cos(a)).applyQuaternion(camera.quaternion.clone().invert())
    $('needle').style.transform='rotate('+Math.atan2(n.x,n.y)+'rad)'
    const unit=10**Math.floor(Math.log10(104/px()))
    const len=[5,2,1].map(k=>k*unit).find(k=>k*px()<=105)||unit
    $('scale').hidden=!topView
    $('scale').firstElementChild.textContent=fmt(len,len<1?1:0)+' m'
    $('scale').lastElementChild.style.width=(px()*len)+'px'
  })
}
function resize(){
  w=Math.max(2,view.clientWidth)
  h=Math.max(2,view.clientHeight)
  dpi=Math.min(devicePixelRatio,2)
  for(const overlay of [$('annot'),groundCanvas]){overlay.width=w*dpi;overlay.height=h*dpi}
  if(renderer){
    renderer.setPixelRatio(dpi)
    renderer.setSize(w,h,false)
  }else{
    canvas.width=w*dpi
    canvas.height=h*dpi
  }
  camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2
  camera.updateProjectionMatrix()
  frame()
}
function fly(x,z,size,alt=0,all=false){
  const pos=topView?v(0,1,.000001):geoLayer()?v(.38,1.58,.91):edition==='plaza'?v(1,.78,.55):edition==='garden'?v(.16,1,-.86):v(-.43,1,-.82)
  const target=v(x,alt,z)
  const zoom=all ? (topView?Math.min(w/605,h/545):Math.min(w/730,h/590))
    :Math.min(w,h)*.79/Math.max(14,size)
  camera.zoom=T.MathUtils.clamp(zoom,controls.minZoom,controls.maxZoom)
  camera.updateProjectionMatrix()
  const occluded=compact.matches&&!$('card').hidden&&h>450
  if(occluded)target.addScaledVector(v(pos.x,0,pos.z).normalize(),Math.min(132,h*.18)/zoom)
  controls.target.copy(target)
  camera.position.copy(pos.normalize().multiplyScalar(7500).add(target))
  camera.lookAt(target)
  controls.update()
  frame()
}
function home(){
  if(geoLayer())fly(-30,-18,610,0,true)
  else if(['site','zoning','bpmap','nbmap'].includes(edition))fly(-15,30,685,0)
  else if(edition==='catalog')fly(0,0,455,0)
  else if(edition==='garden')fly(12,-132,topView?335:272,5)
  else if(edition==='plaza')fly(136,11,48,3)
  else if(edition==='retail')fly(1,0,88,3)
  else fly(0,0,610,0,true)
}
function aim(g){
  const [x,z,b,u,t,k]=g.bounds
  fly((x+u)/2,(z+t)/2,Math.hypot(u-x,t-z,k-b),(b+k)/2)
}
function changeView(flat){
  topView=flat||fallback
  if(!topView)$('sat').checked=$('outside').checked=false
  controls.enableRotate=!topView
  controls.mouseButtons.LEFT=topView ? T.MOUSE.PAN : T.MOUSE.ROTATE
  controls.touches.ONE=topView ? T.TOUCH.PAN : T.TOUCH.ROTATE
  controls.maxPolarAngle=topView?.00001:Math.PI*.49
  controls.minPolarAngle=topView?0:.1
  pressed('iso',!topView)
  pressed('top',topView)
  $('hint').textContent=topView?'Trage pentru deplasare  ·  Rotița schimbă scara  ·  Alege un obiect':
    'Trage pentru rotire  ·  Clic dreapta pentru deplasare  ·  Alege un obiect'
  const {x,z,y}=controls.target
  const zoom=camera.zoom
  fly(x,z,100,y)
  camera.zoom=zoom;camera.updateProjectionMatrix();controls.update();frame()
}

function updateWorld(){
  syncGround()
  let n=0,count=0
  for(const g of groups){
    if(visible(g)){n++;count+=g.parts.length}
    if(fallback) continue
    const obj=objects.get(g.id)
    obj.visible=visible(g)
    const evidence=!study()&&$('confidence').checked
    obj.material.vertexColors=!evidence
    obj.material.color.set(evidence?theme(g):'#ffffff')
    obj.material.emissive.set(g===selected?'#164e46':'#000000')
    obj.material.needsUpdate=true
  }
  $('counts').textContent=n+(n===1?' grup · ':' grupuri · ')+fmt(count,0)+(count===1?' solid':' solide')
  $('checkToggle').hidden=study()&&!['bpmap','nbmap'].includes(edition)
  $('evToggle').hidden=study()
  $('osmToggle').hidden=study()
  $('satToggle').hidden=isolated||!map()
  $('dtacToggle').hidden=$('parcelToggle').hidden=$('north').hidden=!map()
  $('legend').hidden=study()||!$('confidence').checked
  $('study').hidden=!study()
  $('brief').hidden=!study()||!!selected||measuring
  $('views').hidden=study()||measuring
  $('listTitle').textContent=study()?({nbmap:'Amplasare în parc',bpmap:'Amplasare la festival',site:'Plan de referință',plaza:'Piațeta Space Theater',garden:'Grădina Arenei',zoning:'Zonificare estimată',catalog:'Volume echivalente',retail:'Studiu de hală'})[edition]:'Sectoare'
  if(study()){
    const [label,title,note]=info[edition]
    $('refTag').textContent=label
    $('refMain').textContent=title
    $('refText').textContent=note
  }
  pressed('docs',study())
  for(const key of studies)pressed(key,key===edition)
  $('parcelLine').hidden=!lot()
  if(!fallback){
    renderer.shadowMap.needsUpdate=true
  }
  pressed('festival',edition==='festival')
  pressed('park',edition==='park')
  pressed('isolate',isolated)
  $('isolate').textContent=isolated?'Revino':'Izolează'
  frame()
}
function details(){
  $('card').hidden=!selected
  if(!selected)return
  $('title').textContent=selected.name
  $('tag').textContent=tag(selected)+' · '+(selected.parts.length===1?'1 solid':selected.parts.length+' solide')
  $('source').textContent=selected.source
  const ratio=data.placement[selected.id]?.fraction
  $('coverage').hidden=ratio===undefined
  if(ratio!==undefined){
    $('coverage').classList.toggle('warn',ratio>.005)
    $('coverage').textContent=fmt(100*ratio,1)+' % din proiecția grupului cade în afara conturului DTAC.'
  }
  const b=selected.bounds
  $('dims').replaceChildren()
  for(const [i,t] of ['X · m','Y · m','H · m'].entries()){
    const item=document.createElement('div')
    const dim=document.createElement('dt'),value=document.createElement('dd')
    dim.textContent=t;value.textContent=fmt(b[i+3]-b[i])
    item.append(dim,value);$('dims').append(item)
  }
}
function select(g,focus=false){
  if(g){
    disabled.delete(g.sector)
    expanded.add(g.sector)
    if(compact.matches)sidebar(false)
  }else isolated=false
  selected=g
  details();updateWorld();list()
  if(g&&focus)aim(g)
}
function list(){
  const target=$('list'),last=target.scrollTop
  target.replaceChildren()
  const query=norm($('query').value.trim())
  for(const [key,title] of Object.entries(sectors)){
    const entries=groups.filter(g=>!substitute(g)&&g.sector===key&&active(g)&&norm(g.name+' '+title+' '+g.id).includes(query))
    if(!entries.length)continue
    const row=document.createElement('div'),toggle=document.createElement('button')
    const n=document.createElement('i'),box=document.createElement('input')
    row.className='row layer'
    toggle.textContent=title
    n.textContent=entries.length
    toggle.append(n)
    const open=expanded.has(key)||!!query
    toggle.setAttribute('aria-expanded',String(open))
    toggle.onclick=()=>{
      if(query){$('query').value='';expanded.delete(key)}
      else if(open)expanded.delete(key)
      else expanded.add(key)
      list()
    }
    box.type='checkbox'
    box.checked=!disabled.has(key)
    box.setAttribute('aria-label','Afișează '+title)
    box.onchange=()=>{
      if(box.checked)disabled.delete(key)
      else disabled.add(key)
      isolated=false
      if(selected?.sector===key&&!box.checked)select(null)
      else updateWorld()
    }
    row.append(toggle,box);target.append(row)
    if(!open)continue
    const sub=document.createElement('div')
    sub.className='items'
    for(const g of entries){
      const b=document.createElement('button')
      b.style.setProperty('--dot',!study()&&$('confidence').checked?theme(g):baseColor(g))
      b.textContent=g.name
      b.dataset.id=g.id
      b.setAttribute('aria-pressed',String(selected===g))
      b.onclick=()=>{tool(false);select(g,true)}
      sub.append(b)
    }
    target.append(sub)
  }
  if(!target.children.length){
    const p=document.createElement('p');p.className='empty';p.textContent='Niciun grup în această ediție.';target.append(p)
  }
  target.scrollTop=query?0:last
}

function season(ed){
  const was=study(), previous=edition
  edition=ed
  selected=null;isolated=false;disabled.clear();expanded.clear()
  $('query').value=''
  $('views').replaceChildren()
  for(const [name,x,z,size,y,mode] of views){
    if(mode&&mode!==ed)continue
    const btn=document.createElement('button')
    btn.textContent=name
    btn.onclick=()=>{tool(false);select(null);disabled.clear();updateWorld();list();fly(x,z,size,y)}
    $('views').append(btn)
  }
  document.body.toggleAttribute('data-study',study())
  if(['site','zoning','bpmap','nbmap'].includes(edition))$('dtac').checked=true
  if(study())expanded.add(ed==='site'?'mapping':ed)
  if(compact.matches)sidebar(false)
  tool(false)
  details();list();updateWorld()
  if(study()||was||previous!==ed){
    changeView(['catalog','site','zoning','bpmap','nbmap'].includes(ed)||(!was&&!study()&&topView))
    home()
  }
}
function line(points,color,loop=false){
  const geo=new T.BufferGeometry().setFromPoints(points)
  const mat=new T.LineBasicMaterial({color,depthTest:false,depthWrite:false,transparent:true})
  const obj=loop?new T.LineLoop(geo,mat):new T.Line(geo,mat)
  obj.renderOrder=10
  return obj
}

function clean(){
  points=[]
  for(const m of [...marks.children]){
    marks.remove(m);m.geometry.dispose();m.material.dispose()
  }
}
function tool(active){
  measuring=active
  canvas.style.cursor=active?'crosshair':'grab'
  clean()
  pressed('ruler',active)
  $('measurement').hidden=!active
  $('brief').hidden=!study()||!!selected||measuring
  $('views').hidden=study()||measuring
  if(active){
    if(selected)select(null)
    changeView(true)
    $('measurement').textContent='Alege primul punct în plan.'
  }
  frame()
}
function snap(pt){
  let limit=8/px(),best=pt,name=''
  function test(x,z,label){
    const d=Math.hypot(pt.x-x,pt.z-z)
    if(d<limit){best=v(x,0,z);limit=d;name=label}
  }
  if(plot())project.local.slice(0,-1).forEach(([x,y],i)=>test(x,-y,'DTAC P'+(i+1)))
  if(lot())parcel.local.slice(0,-1).forEach(([x,y],i)=>test(x,-y,'114172 P'+(i+1)))
  for(const g of groups){
    if(!visible(g))continue
    for(const p of g.parts){
      const a=p.args
      if(p.kind==='box'){
        const [x,z,,w,d,,deg]=a,t=deg*Math.PI/180
        if(Math.max(w,d)<1)continue
        for(const s of [-1,1])for(const q of [-1,1])
          test(x+(s*w*Math.cos(t)-q*d*Math.sin(t))/2,z+(s*w*Math.sin(t)+q*d*Math.cos(t))/2,'colț')
      }else if(p.kind==='perforated'){
        for(const loop of [a[0],...a[1]])for(const [x,z] of loop)test(x,z,'pavaj OSM')
      }else if(p.kind==='prism'||p.kind==='panel'){
        for(const [x,z] of a[0])test(x,z,'vârf')
      }else if(p.kind==='cylinder'||p.kind==='sphere'||p.kind==='ring'){
        test(a[0],a[1],'centru')
      }
    }
  }
  return {point:best,name}
}
function measure(pos){
  if(points.length===2)clean()
  const {point,name}=snap(pos)
  points.push(point)
  const mark=new T.Mesh(new T.SphereGeometry(4/px(),14,9),new T.MeshBasicMaterial({color:0xb82445,depthTest:false,transparent:true}))
  mark.renderOrder=15;mark.position.copy(point);marks.add(mark)
  const m=$('measurement')
  m.textContent=points.length===1?'Alege capătul distanței. ':''
  if(points.length===2){
    marks.add(line(points,'#b82445'))
    const a=points[0],b=points[1]
    const btag=document.createElement('b')
    btag.textContent=fmt(a.distanceTo(b),3)+' m'
    m.append(btag,'ΔX '+fmt(b.x-a.x)+' m  ·  ΔY '+fmt(a.z-b.z)+' m')
  }
  if(name)m.append(' · '+name)
  frame()
}

function onTap(event){
  const pt=pointer(event)
  if(measuring&&pt){measure(pt);return}
  if(fallback){
    const pos=eventToPixel(event)
    const match=labels.findLast(([shape,g])=>g.sector!=='coast'&&plan.isPointInPath(shape,pos.x*dpi,pos.y*dpi))
    select(match?.[1]||null);return
  }
  const picked=projector.intersectObjects(world.children.filter(m=>m.visible),false)[0]
  select(picked?groups.find(g=>g.id===picked.object.name):null)
}
function eventToPixel(e){
  const r=canvas.getBoundingClientRect()
  return {x:e.clientX-r.left,y:e.clientY-r.top}
}
function zoom(f){
  camera.zoom=T.MathUtils.clamp(camera.zoom*f,controls.minZoom,controls.maxZoom)
  camera.updateProjectionMatrix()
  controls.update();frame()
}

// Plan 2D local când aparatul nu oferă WebGL 2.
function drawFlat(){
  plan.setTransform(dpi,0,0,dpi,0,0)
  if(geoLayer())plan.clearRect(0,0,w,h)
  else{plan.fillStyle='#e3ece7';plan.fillRect(0,0,w,h)}
  labels=[]
  for(const g of groups){
    if(!visible(g))continue
    for(const {kind,args:a,color} of g.parts){
      const path=new Path2D()
      if(kind==='box'){
        const [x,z,,ww,d,,deg]=a,t=deg*Math.PI/180
        for(const [s,q] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
          path.lineTo(...square(x+(s*ww*Math.cos(t)-q*d*Math.sin(t))/2,-z-(s*ww*Math.sin(t)+q*d*Math.cos(t))/2))
        }
      }else if(kind==='ring'){
        const [u,v]=square(a[0],-a[1])
        path.arc(u,v,a[3]*px(),0,Math.PI*2)
        path.moveTo(u+a[4]*px(),v)
        path.arc(u,v,a[4]*px(),0,-Math.PI*2,true)
      }else if(kind==='cylinder'||kind==='sphere'){
        path.arc(...square(a[0],-a[1]),a[3]*px(),0,Math.PI*2)
      }else if(kind==='perforated'){
        for(const [[x,z],...rest] of [a[0],...a[1]]){
          path.moveTo(...square(x,-z))
          for(const [u,v] of rest)path.lineTo(...square(u,-v))
          path.closePath()
        }
      }else if(kind==='prism'||kind==='panel'){
        for(const [x,z] of a[0])path.lineTo(...square(x,-z))
      }else if(kind==='beam'){
        path.moveTo(...square(a[0][0],-a[0][1]));path.lineTo(...square(a[1][0],-a[1][1]))
      }else if(kind==='hoop'){
        const [c,r,,normal]=a
        const axis=xyzFlat(normal).normalize()
        path.ellipse(...square(c[0],-c[1]),r*px(),Math.abs(axis.y)*r*px(),Math.atan2(axis.x,-axis.z),0,Math.PI*2)
      }
      plan.fillStyle=g===selected?'#22bd9e':!study()&&$('confidence').checked?theme(g):color
      plan.strokeStyle=plan.fillStyle
      if(['beam','hoop'].includes(kind)){
        plan.lineWidth=Math.max(.6,a[2]*2*px());plan.stroke(path)
      }else{
        path.closePath();plan.fill(path);labels.push([path,g])
      }
    }
  }
  plan.beginPath()
  for(const p of points)plan.lineTo(...square(p.x,-p.z))
  plan.strokeStyle='#c02742';plan.lineWidth=2;plan.stroke()
  for(const p of points){
    plan.fillStyle='#ba1734';plan.beginPath();plan.arc(...square(p.x,-p.z),4,0,2*Math.PI);plan.fill()
  }
}
function xyzFlat([x,z,h]){return v(x,h,z)}

function start(){
  setupMap()
  scene.add(world,marks)
  if(!fallback){
    renderer.shadowMap.enabled=hasShadows
    renderer.shadowMap.type=T.PCFShadowMap
    renderer.shadowMap.autoUpdate=false
    shade.position.set(-260,440,-200)
    shade.castShadow=true
    Object.assign(shade.shadow.camera,{left:-415,right:415,top:410,bottom:-410,near:1,far:1150})
    shade.shadow.camera.updateProjectionMatrix()
    shade.shadow.mapSize.set(2048,2048)
    shade.shadow.normalBias=.09;shade.shadow.bias=-.00015
    scene.add(shade,new T.HemisphereLight(0xecf6ff,0xd4e7e2,1.67))
    for(const g of groups){
      const mesh=makeMesh(g)
      world.add(mesh);objects.set(g.id,mesh)
    }
  }else{
    $('iso').disabled=true
    $('iso').title='3D necesită WebGL 2'
  }
  controls.minZoom=.04;controls.maxZoom=240
  controls.enableDamping=false
  controls.screenSpacePanning=false
  controls.zoomToCursor=true
  controls.addEventListener('change',frame)
  $('hide').onclick=()=>sidebar(false)
  $('show').onclick=()=>sidebar(true)
  $('close').onclick=()=>select(null)
  $('all').onclick=()=>{
    disabled.clear();expanded.clear();$('query').value=''
    select(null);tool(false);home()
    if(compact.matches)sidebar(false)
  }
  $('focus').onclick=()=>aim(selected)
  $('isolate').onclick=()=>{
    isolated=!isolated;updateWorld()
    if(isolated)aim(selected)
  }
  attachSources($('sources'),data)
  $('more').onclick=()=>$('help').showModal()
  $('docs').onclick=()=>season('site')
  $('sat').onchange=()=>{
    if($('sat').checked&&geoLayer()){$('groundSource').value='none';updateWorld();list()}
    if($('sat').checked&&!topView)changeView(true)
    frame()
  }
  $('mix').oninput=frame
  $('context').onchange=frame
  $('outside').onchange=()=>{
    if($('outside').checked){
      $('dtac').checked=true
      if(!topView)changeView(true)
    }
    frame()
  }
  $('dtac').onchange=()=>{if(!$('dtac').checked)$('outside').checked=false; frame()}
  for(const ed of studies)$(ed).onclick=()=>season(ed)
  $('about').onclick=()=>$('help').showModal()
  $('dismiss').onclick=()=>$('help').close()
  $('proof').textContent='Cadru de control '+data.audit.frames[0].frame+' · 9 repere la 1080 × 1080 px · abatere mediană '+fmt(data.audit.frames[0].median_px)+' px.'
  $('credit').textContent=data.credit
  $('licence').textContent=data.license
  const note=document.createElement('p')
  note.id='parcelLine';note.textContent='Reper cadastral · '+fmt(parcel.area_m2)+' m² înainte de alipire. Poziționare convențională.'
  $('legend').after(note)
  $('query').oninput=list
  $('parcel').onchange=updateWorld
  $('confidence').onchange=()=>{updateWorld();list()}
  for(const ed in data.editions)$(ed).onclick=()=>season(ed)
  $('iso').onclick=()=>{tool(false);changeView(false)}
  $('top').onclick=()=>{tool(false);changeView(true)}
  $('fit').onclick=()=>{select(null);tool(false);home()}
  $('ruler').onclick=()=>tool(!measuring)
  $('plus').onclick=()=>zoom(1.48)
  $('minus').onclick=()=>zoom(1/1.48)
  window.addEventListener('keydown',e=>{
    if($('help').open||document.activeElement===$('query'))return
    if(e.key==='Escape'){
      if(!$('mapOptions').hidden)mapOptions(false)
      else if(measuring)tool(false)
      else if(compact.matches&&!$('sidebar').hidden)sidebar(false)
      else select(null)
    }
    if(e.key==='+')zoom(1.4)
    if(e.key==='-')zoom(1/1.4)
  })
  canvas.addEventListener('pointerdown',e=>{down=e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null})
  canvas.addEventListener('pointerup',e=>{
    if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<4){
      if(compact.matches&&!$('sidebar').hidden)sidebar(false)
      else onTap(e)
    }
    down=null
  })
  canvas.addEventListener('pointercancel',()=>{down=null})
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return
    const p=pointer(e)
    if(p){
      const [e,n,c,t]=project.frame
      const x=p.x-260,y=-p.z
      $('coord').textContent=['site','zoning','bpmap','nbmap'].includes(edition)?'Stereo 70   /   E '+fmt(e+x*c+y*t)+'   N '+fmt(n-x*t+y*c):'X '+fmt(p.x)+' m   /   Y '+fmt(-p.z)+' m'
    }
  })
  canvas.addEventListener('pointerleave',()=>{$('coord').textContent='Grilă locală  /  metri'})
  sidebar(!compact.matches)
  compact.addEventListener('change',()=>sidebar(!compact.matches))
  resize();season(edition);changeView(fallback||(!geoLayer()&&['site','catalog','zoning','bpmap','nbmap'].includes(edition)));home()
  new ResizeObserver(resize).observe(view)
  status.hidden=true
  document.body.dataset.ready=fallback?'plan':'webgl'
}

try{start()}catch(err){
  status.textContent='Geometria nu s-a putut încărca. '+err.message
  console.error(err)
}
