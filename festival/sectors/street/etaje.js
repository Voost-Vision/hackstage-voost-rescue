import heights from '../../analiza/inaltimi.json' with {type:'json'}
import { finish } from './atlas.js'
import { level } from './pavement.js'

// Cotele reprezintă planul superior alb, măsurat față de grila globală.
// Panourile, profilul și lățimile rămân interpretări fără identități comerciale.
const top=name=>{
  const sample=heights[name]
  if(!sample.retained)throw Error('Acoperiș fără control în seria a doua')
  return sample.fit.q_m[1]-level
}
const aqua=0x65b3b6, steel=0x253139, white=0xf7f5ea
const {plaster,flute,slats,window:glass,ice}=finish

export function profile({zone,kind,x,z}) {
  if(zone==='Aleea modei'&&z< -70&&x>=101&&x<=125)
    return {name:'galben',wall:0xe1d639,trim:0xf9f5da}
  if(zone==='Curțile de nord'&&z> -134&&x>=100&&x<=127)
    return {name:'terasa_nord',wall:0x433349,trim:0x9cadb8}
  if(zone==='Aleea modei'&&kind==='Modă'&&z> -65&&x<100)
    return {name:x<73?'turcoaz_vest':'turcoaz_est',wall:aqua,trim:white}
}

// Volumele rămân legate de pivotul comerțului la editare.
function cabin(b,x,z,w,depth,bottom,name){
  const y=top(name),h=y-bottom-.11
  b.box(x,bottom+h/2,z,w,h,depth,aqua,plaster)
  b.box(x,y-.055,z,w+.096,.11,depth+.105,white)
  for(const s of [-1,1]) {
    const u=x+s*(w/2-.034)
    b.box(u,bottom+.5*h,z+depth*.5,.062,h,.062,0xa0d4d1)
    b.box(u,y-.29,z,.06,.105,depth+.04,0xa6c8c3)
  }
}

export function upperRow(shape) {
  const {name}=shape
  if(!name.startsWith('turcoaz'))return top(name)-.085
  return 4.12
}

export function boxRow(b,shop,shape){
  const {name}=shape, {x,width:w,depth:t}=shop
  if(!name.startsWith('turcoaz'))return
  // Reperul fiecărei tarabe este rotit cu 180°. Etajele sunt retrase
  // unul față de altul, cu porțiuni de terasă joasă între ele.
  if(x>60&&x<70)cabin(b,1.79,-3.22,5.43,5.7,4.2,name)
  if(x>70&&x<85)cabin(b,x<80?-1.07:1.04,-2.36,5.53,3.14,4.2,name)
  if(x>85&&x<94)cabin(b,-.72,-1.98,5.89,3.2,4.2,name)
  b.box(0,4.23,-t/2,w-.14,.065,t-.16,white,flute)
  b.panel(0,4.12,.195,w-.15,.052,0xe4ffff,ice)
}

export function frontCabins({base:b},shop) {
  const {id,width:w}=shop
  const y=id===4?top('lamela'):4.35
  b.box(0,(3.4+y-.165)/2,-4.23,w-.17,y-.165-3.4,8.48,id===4?0x233434:aqua,flute)
  b.box(0,y-.0825,-4.23,w-.07,.165,8.54,white,plaster)
  b.panel(0,y-.11,.082,w-.14,.076,0xffffff,ice)
  if(id===2) {
    cabin(b,-4.67,-4.74,4.94,5.83,y,'turcoaz_sud_vest')
    cabin(b,5,-6.11,4.7,3.52,y,'turcoaz_sud_vest')
  }
  if(id===3) {
    cabin(b,-6.96,-6.16,3.97,3.23,y,'turcoaz_sud')
    cabin(b,3.09,-6.37,11.31,3.5,y,'turcoaz_sud')
  }
  if(id===4){
    b.panel(0,5.22,.04,w-.39,1.46,0x80939a,glass)
    for(let i=-4;i<=4;i++)b.box(i*(w-.61)/9,5.22,.055,.077,1.5,.15,steel,slats)
  }
}
