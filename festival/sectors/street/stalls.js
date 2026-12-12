import { profile, upperRow, boxRow } from './etaje.js'
import { art, finish, ink, sign } from './atlas.js'
import { cafe, fashion, food, market } from './market.js'

const {wood,plaster,flute,linen,brick,window:glass,honey}=finish
const W=0xffffff, iron=0x203142, cream=0xffe6bf, oak=0xb46a44

// Rochii pe umerașe, cu talie și poale evazate în fața vitrinei.
function dresses({base:b,detail:d},w,trim) {
  const colors=[trim,cream,0xe07859,0x307578,0xefaf6f]
  b.panel(0,1.58,-1.34,w-.5,2.77,W,glass)
  b.box(0,2.54,-.54,w-.5,.06,.06,iron)
  for(let i=0;i<5;i++){
    const x=(i-2)*w*.16, y=.51+.23*(i%3)
    const p=(u,v)=>[x+u,v,-.54]
    const c=colors[i]
    b.face(p(-.23,1.65),p(.23,1.65),p(.36,2.14),p(-.36,2.14),c,linen)
    b.face(p(-.46,y),p(.46,y),p(.23,1.65),p(-.23,1.65),c,linen)
    b.face(p(-.36,2.14),p(.36,2.14),p(0,2.54),null,iron)
    d.panel(x,1.66,-.526,.49,.079,iron)
    for(const s of [-1,1]) d.face(p(.3*s,y),p(.09*s,1.61),[x+.36*s,y,-.485],null,cream)
  }
  d.box(0,.15,-.67,w-.51,.29,1.36,oak,wood)
}

function service({base:b,detail:d},{width:w,kind,trim,neon,number}) {
  const bar=kind===cafe
  b.box(0,.51,-.22,w-.59,1.02,.66,trim,bar?wood:flute)
  b.box(0,1.04,-.2,w-.31,.11,.87,cream)
  b.panel(0,.88,.13,w-.65,.055,W,neon)
  b.panel(0,1.98,-1.34,w-.66,1.72,W,bar?glass:art(number))
  for(let i=-1;i<=1;i++) {
    const x=i*w*.26
    if(bar){
      b.trunk(x,2.31,-.27,.33,x,2.72,-.27,.1,trim,6,false)
      b.panel(x,2.32,-.24,.49,.154,W,honey)
      d.box(x,2.87,-.27,.03,.35,.03,iron)
      d.box(x,.72,1.31,.69,.11,.62,trim,wood)
      d.post(x,0,1.31,.085,.67,iron,5)
    }else{
      d.box(x,1.16,-.16,1.4,.15,.57,oak,wood)
      for(let j=-1;j<=1;j++) {
        const u=x+j*.36
        d.trunk(u,1.24,-.17,.126,u,1.38,-.17,.083,[0xfecd6c,0xed7550,0x9eb954][i+1],5)
      }
    }
  }
  // La punctul 17 din legenda de vară, un pupitru mic sprijinit pe tejghea.
  // Păstrăm mobilierul și în decorul din iulie, fără spectacol separat.
  if(kind===food && number===17){
    b.box(0,1.35,.17,3.54,.54,.79,iron)
    for(const s of [-1,1]){
      b.post(s*.91,1.62,.16,.31,.06,iron,10)
      b.post(s*.91,1.69,.16,.18,.04,W,8)
      for(let j=0;j<2;j++){
        b.box(s*2.47,1.48+.76*j,.19,.81,.74,.72,iron)
        b.panel(s*2.47,1.48+.76*j,.56,.47,.33,W,neon)
      }
    }
    for(let i=-6;i<=6;i++)b.panel(.24*i,1.36,.573,.16,.16+.28*Math.sin(i*.77)**2,W,honey)
    return
  }
  if(bar) {
    d.box(0,1.17,-.37,1.61,.14,.53,iron)
    for(let i=-3;i<=3;i++) d.post(i*.21,1.25,-.36,.071,.18,cream,6)
  }
}

function stall(block,shop) {
  const {base:b,detail:d}=block
  const shape=profile(shop)
  const {width:w,depth:t,wall,trim,neon,id,kind,number}={...shop,...shape}
  const textile=kind===fashion, style=number%3
  const height=shape?upperRow(shape):textile?3.77+(number%4)*.26:4.29+style*.38
  const covering=textile?plaster:style===0?brick:flute
  b.box(0,height/2,-(t+1.4)/2,w,height,t-1.4,wall,covering)
  b.box(0,(height+3)/2,-.68,w,height-3,1.46,wall,covering)
  b.box(0,height,-t/2,w+.28,.17,t+.36,trim,wood)
  for(const side of [-1,1]) {
    const x=side*(w/2-.117)
    b.box(x,1.5,-.69,.234,3.01,1.56,trim,wood)
    b.panel(x,1.65,.102,.069,2.51,W,neon)
    b.at(side*(w*.5+.013),0,-t*.58,side*Math.PI/2,g=>
      g.panel(0,1.81,0,t*.61,2.41,W,art(id)))
    d.box(x,2.87,.73,.079,.081,1.62,iron)
  }
  if(textile) dresses(block,w,trim)
  else service(block,shop)
  // Siluete de module joase, cu atic plin sau cadru deschis.
  if(shape) boxRow(b,shop,shape)
  else if(style===0) {
    b.box(0,height+.34,-.67,w,.57,1.21,trim,flute)
    b.panel(0,height+.57,-.056,w-.15,.05,W,neon)
  } else if(style===1) {
    for(const s of [-1,1]) b.box(s*(w/2-.1),height+.41,-.43,.2,.8,.2,iron)
    b.box(0,height+.78,-.43,w,.16,.2,iron)
  } else {
    for(let i=-3;i<=3;i++) b.box(i*w*.133,height+.27,-t*.53,.23,.36,t*.81,cream,wood)
  }
  b.box(0,2.92,.8,w,.12,1.54,style===1?iron:trim)
  d.panel(0,2.91,1.576,w-.2,.052,W,honey)
  const span=Math.min(w*.82,6.1)
  b.box(0,3.51,.196,span+.18,span*.216+.12,.29,iron)
  b.panel(0,3.51,.352,span,span*.216,W,sign(id))
  block.pool(0,.61,w,6.2,ink[neon-9])
  block.contact(0,-t*.47,w*1.08,t+1.31)
}

export function stalls(block,zone) {
  for(const shop of market) if(shop.zone===zone) {
    block.at(shop.x,shop.z,shop.angle,()=>stall(block,shop))
  }
}
