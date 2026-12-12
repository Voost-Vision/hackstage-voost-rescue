import {start} from '../../festival/studio.js'
import {views,places,circuit} from '../../festival/paths.js'
import {cadModules} from './scene.mjs'

const $=id=>document.getElementById(id)
const publicSite=location.protocol==='https:'
const model=JSON.parse($('cad').textContent)
const objects=[]
const factories=cadModules(model.groups,objects)
const counts={}
for(const ed of ['festival','park']){
  const list=model.groups.filter(g=>g.edition===ed||g.edition==='both')
  counts[ed]=list.reduce((n,g)=>n+g.parts.length,0)
}
const route=r=>({...r,objects,settings:{...r.settings,quality:'low'}})
const july=route(model.festival),summer=route(model.park),walk=route(model.walk)
const tall=innerWidth<760&&innerWidth<innerHeight
const wide=tall?[-420,455,-540,-20,0,-38,79]:[-328,267,-382,-29,3,-14,48]
const overview={...july,settings:{...july.settings,night:.38,haze:.38},duration:56,
  camera:wide,sequence:'circuit'}
circuit[0]=wide
delete views.Portal
views['Fântână']=[250,6,188,239,4.5,169,50]
// Camerele de context sunt trimise doar către obiectele modelate în CAD.
const descriptions={sud:'Cartierul sudic · volume orientative',carusele:'Malul vestic al lacului',forum:'Frontul litoral',terasa:'Pavilioane pe promenadă',lamele:'Frontul vitrinelor',pergola:'Terasele nordice'}
for(const [,list] of places)for(const item of list)if(descriptions[item[0]])item[1]=descriptions[item[0]]
const initial={'/':overview,'/festival':july,'/parc':summer,'/promenada':walk,'/ansamblu':july,'/statiune':july}
function atlasLinks(park){
  const href=publicSite?'/atlas':'https://voost-rescue-cad.ioan-cristian427.workers.dev/atlas'
  $('atlas').href=href+(park?'#park':'')
  $('map').href=href+'?fundal=osm'+(park?'#nbmap':'#bpmap')
  $('blueprint').href=href+'?fundal=official'+(park?'#nbmap':'#bpmap')
  $('blueprint').textContent=park?'Harta NIBIRU ↗':'Harta Beach, Please! ↗'
  $('solidCount').textContent=counts[park?'park':'festival'].toLocaleString('ro-RO')+' solide CAD'
}
function main(){
  const view=$('view')
  if(!view.getContext('webgl2',{powerPreference:'high-performance'})){
    $('loading').textContent='Acest dispozitiv nu oferă WebGL 2. Poți explora modelul în plan.'
    const link=document.createElement('a')
    link.href=$('atlas').href;link.textContent='Deschide atlasul 2D →'
    $('loading').append(link)
    return
  }
  start(factories,initial)
  const refresh=()=>atlasLinks($('edition').value==='park')
  new MutationObserver(refresh).observe($('currentEdition'),{childList:true})
  refresh()
  if(!publicSite){
    $('download').remove()
    for(const id of ['map','atlas','blueprint'])$(id).title='Se deschide online'
  }
  document.body.dataset.ready='cad'
}
atlasLinks(location.pathname==='/parc')
if(publicSite&&['#site','#bpmap','#nbmap','#zoning','#catalog','#garden','#plaza','#retail','#park'].includes(location.hash)){
  location.replace('/atlas'+location.search+location.hash)
}else main()
